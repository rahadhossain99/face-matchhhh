import * as faceapi from '@vladmandic/face-api';
import {
  getAgeAwareGenderLabel,
  getAgeStage,
  getDominantExpression,
  getGenderLabel,
} from './bnFormat';
import { buildAgeAwareCommentary } from './ageCommentary';
import {
  detectMediaPipeFace,
  loadMediaPipeModels,
  MP_INDICES,
  segmentHairWithMediaPipe,
} from './mediapipeEngine';

const MODEL_URLS = [
  'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model',
  'https://justadudewhohacks.github.io/face-api.js/models',
];

let modelsLoaded = false;

/** Yield to browser paint loop so CSS animations stay 60fps smooth */
export function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

export async function loadFaceModels(onProgress) {
  if (modelsLoaded) {
    onProgress?.(100, 'সব এআই মডেল প্রস্তুত');
    return true;
  }

  // Load MediaPipe 478 3D Landmarker + Hair Segmenter in parallel with face-api
  const mpPromise = loadMediaPipeModels((msg) => {
    onProgress?.(12, msg);
  }).catch(() => ({ ready: false, hasHairSegmenter: false }));

  let lastError = null;
  let faceApiOk = false;

  for (const baseUrl of MODEL_URLS) {
    try {
      onProgress?.(22, 'মুখ শনাক্তকরণ মডেল লোড হচ্ছে...');
      await faceapi.nets.ssdMobilenetv1.loadFromUri(baseUrl);
      await nextFrame();

      onProgress?.(42, 'জ্যামিতিক ল্যান্ডমার্ক মডেল লোড হচ্ছে...');
      await faceapi.nets.faceLandmark68Net.loadFromUri(baseUrl);
      await nextFrame();

      onProgress?.(64, 'চেহারার মিল যাচাই মডেল লোড হচ্ছে...');
      await faceapi.nets.faceRecognitionNet.loadFromUri(baseUrl);
      await nextFrame();

      onProgress?.(80, 'নিখুঁত বয়স ও পরিচয় মডেল লোড হচ্ছে...');
      await faceapi.nets.ageGenderNet.loadFromUri(baseUrl);
      await nextFrame();

      onProgress?.(90, 'মুখের ভাবভঙ্গি মডেল লোড হচ্ছে...');
      await faceapi.nets.faceExpressionNet.loadFromUri(baseUrl);
      await nextFrame();

      faceApiOk = true;
      break;
    } catch (err) {
      lastError = err;
    }
  }

  if (!faceApiOk) {
    throw new Error(
      lastError?.message ||
        'এআই মডেল লোড করা যায়নি। অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
    );
  }

  onProgress?.(96, 'Google MediaPipe 3D ইঞ্জিন চূড়ান্ত হচ্ছে...');
  await mpPromise;

  modelsLoaded = true;
  onProgress?.(100, 'সব এআই ইঞ্জিন সফলভাবে প্রস্তুত!');
  return true;
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('ছবিটি পড়া যায়নি। অনুগ্রহ করে JPG বা PNG ছবি দিন।'));
    img.src = src;
  });
}

/**
 * Downscale huge camera photos to max 640px for fast, lag-free AI detection
 */
function prepareWorkingCanvas(img, maxSide = 640) {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  return { canvas, scale, w, h };
}

function distPt(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function getBounds(points) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

function cropRegionToDataUrl(img, rect, outW, outH, overlayFn = null) {
  const sx = Math.max(0, Math.min(img.naturalWidth - 2, rect.x));
  const sy = Math.max(0, Math.min(img.naturalHeight - 2, rect.y));
  const sw = Math.max(2, Math.min(img.naturalWidth - sx, rect.w));
  const sh = Math.max(2, Math.min(img.naturalHeight - sy, rect.h));

  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#F7F4EC';
  ctx.fillRect(0, 0, outW, outH);

  const srcAspect = sw / sh;
  const dstAspect = outW / outH;
  let csx = sx;
  let csy = sy;
  let csw = sw;
  let csh = sh;
  if (srcAspect > dstAspect) {
    csw = sh * dstAspect;
    csx = sx + (sw - csw) / 2;
  } else {
    csh = sw / dstAspect;
    csy = sy + (sh - csh) / 2;
  }
  csx = Math.max(0, Math.min(img.naturalWidth - csw, csx));
  csy = Math.max(0, Math.min(img.naturalHeight - csh, csy));

  ctx.drawImage(img, csx, csy, csw, csh, 0, 0, outW, outH);

  if (overlayFn) {
    overlayFn(ctx, { csx, csy, csw, csh, outW, outH });
  }

  return c.toDataURL('image/jpeg', 0.88);
}

/**
 * Renders an eye-level upright aligned face crop for Multi-Pass TTA Age & Gender inference.
 */
function createAlignedFaceCrop(img, centerX, centerY, cropSize, rollRad, flipX = false, outSize = 224) {
  const c = document.createElement('canvas');
  c.width = outSize;
  c.height = outSize;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1E1D1B';
  ctx.fillRect(0, 0, outSize, outSize);

  const scale = outSize / Math.max(1, cropSize);
  ctx.save();
  ctx.translate(outSize / 2, outSize / 2);
  if (flipX) ctx.scale(-1, 1);
  // Clamp roll correction to reasonable range (-35°..+35°)
  const clampedRoll = Math.max(-0.6, Math.min(0.6, rollRad || 0));
  ctx.rotate(-clampedRoll);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -centerX, -centerY);
  ctx.restore();
  return c;
}

/**
 * Estimates subtle periorbital (outer eye corner + forehead) skin micro-texture energy
 * to help calibrate age when neural age estimation is ambiguous.
 */
function measureSkinMicroTexture(alignedFaceCanvas) {
  const ctx = alignedFaceCanvas.getContext('2d', { willReadFrequently: true });
  const w = alignedFaceCanvas.width;
  const h = alignedFaceCanvas.height;
  const data = ctx.getImageData(0, 0, w, h).data;

  // Sample forehead + under-eye cheek zones (normalized inside aligned 224x224 face)
  const zones = [
    { x0: Math.round(w * 0.32), y0: Math.round(h * 0.22), x1: Math.round(w * 0.68), y1: Math.round(h * 0.34) },
    { x0: Math.round(w * 0.22), y0: Math.round(h * 0.46), x1: Math.round(w * 0.36), y1: Math.round(h * 0.56) },
    { x0: Math.round(w * 0.64), y0: Math.round(h * 0.46), x1: Math.round(w * 0.78), y1: Math.round(h * 0.56) },
  ];

  let gradSum = 0;
  let count = 0;

  for (const z of zones) {
    for (let y = z.y0; y < z.y1 - 1; y++) {
      for (let x = z.x0; x < z.x1 - 1; x++) {
        const i = (y * w + x) * 4;
        const ir = (y * w + (x + 1)) * 4;
        const id = ((y + 1) * w + x) * 4;
        const l0 = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const lx = 0.299 * data[ir] + 0.587 * data[ir + 1] + 0.114 * data[ir + 2];
        const ly = 0.299 * data[id] + 0.587 * data[id + 1] + 0.114 * data[id + 2];
        gradSum += Math.abs(lx - l0) + Math.abs(ly - l0);
        count++;
      }
    }
  }

  return gradSum / Math.max(1, count);
}

/**
 * Precision 3-Pass Eye-Aligned TTA Age & Gender Estimator + Biometric Calibration.
 * Dramatically reduces raw single-pass ageGenderNet variance and bias!
 */
async function estimateCalibratedAgeAndGender({
  img,
  box,
  baseAge,
  baseGender,
  baseGenderProb,
  rollRad,
  mpFace,
  hairMetrics,
}) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * 0.48;
  const baseSize = Math.max(box.w, box.h) * 1.28;

  // 3 complementary eye-aligned views
  const cropStandard = createAlignedFaceCrop(img, cx, cy, baseSize, rollRad, false, 224);
  const cropMirrored = createAlignedFaceCrop(img, cx, cy, baseSize, rollRad, true, 224);
  const cropWide = createAlignedFaceCrop(img, cx, cy, baseSize * 1.18, rollRad, false, 224);

  const skinTexture = measureSkinMicroTexture(cropStandard);

  const ageSamples = [baseAge];
  let maleVotes = baseGender === 'male' ? baseGenderProb : 1 - baseGenderProb;
  let voteCount = 1;

  for (const crop of [cropStandard, cropMirrored, cropWide]) {
    try {
      const pred = await faceapi.nets.ageGenderNet.predictAgeAndGender(crop);
      if (pred && Number.isFinite(pred.age)) {
        ageSamples.push(pred.age);
        maleVotes += pred.gender === 'male' ? pred.genderProbability : 1 - pred.genderProbability;
        voteCount++;
      }
    } catch {
      // Ignore single pass failure
    }
    await nextFrame();
  }

  // Trimmed mean (drop extreme min/max when we have 4 passes) for outlier resistance
  const sorted = [...ageSamples].sort((a, b) => a - b);
  let ensembleAge;
  if (sorted.length >= 4) {
    ensembleAge = (sorted[1] + sorted[2]) / 2;
  } else if (sorted.length === 3) {
    ensembleAge = sorted[1];
  } else {
    ensembleAge = sorted.reduce((a, b) => a + b, 0) / sorted.length;
  }

  const spread = sorted.length > 1 ? sorted[sorted.length - 1] - sorted[0] : 4;

  // Gentle, bounded biometric calibration using MediaPipe 478 3D ratios + Hair Segmentation
  let adjustment = 0;

  if (mpFace?.pts?.length >= 474) {
    const pts = mpFace.pts;
    const faceTop = pts[10];
    const chin = pts[152];
    const faceH = Math.max(1, distPt(faceTop, chin));
    const eyeW = (distPt(pts[33], pts[133]) + distPt(pts[362], pts[263])) / 2;
    const eyeToFaceRatio = eyeW / faceH;
    const noseBridge = pts[168];
    const noseTip = pts[2];
    const noseRatio = distPt(noseBridge, noseTip) / faceH;

    // Youth craniofacial calibration: children/teens have proportionally larger eyes,
    // shorter mid-face/nose, and smoother skin; ageGenderNet tends to over-age them slightly.
    if (ensembleAge < 24 && eyeToFaceRatio > 0.215 && noseRatio < 0.255 && skinTexture < 9.5) {
      adjustment -= Math.min(3.5, (eyeToFaceRatio - 0.21) * 90);
    }

    // Subtle smoothing for smooth-skinned young adults over-aged by harsh lighting
    if (ensembleAge >= 24 && ensembleAge <= 34 && skinTexture < 6.8 && (hairMetrics?.silverRatio || 0) < 0.05) {
      adjustment -= 1.5;
    }
  }

  // Elder silver-hair & skin-texture calibration (using real MediaPipe Hair Segmentation!)
  const silverRatio = hairMetrics?.silverRatio || 0;
  if (silverRatio >= 0.32 && ensembleAge < 56) {
    adjustment += Math.min(7, (silverRatio - 0.25) * 18);
  } else if (silverRatio >= 0.16 && ensembleAge >= 36 && ensembleAge < 52) {
    adjustment += 2.5;
  }
  if (skinTexture > 16.5 && ensembleAge >= 38) {
    adjustment += Math.min(3.5, (skinTexture - 16.0) * 0.45);
  }

  const calibratedAge = Math.max(4, Math.min(88, Math.round(ensembleAge + adjustment)));
  const halfBand = spread <= 2.8 ? 2 : spread <= 5.5 ? 3 : 4;
  const ageMin = Math.max(3, calibratedAge - halfBand);
  const ageMax = Math.min(92, calibratedAge + halfBand);

  const avgMaleProb = maleVotes / Math.max(1, voteCount);
  const finalGender = avgMaleProb >= 0.5 ? 'male' : 'female';
  const finalGenderConf = Math.round(Math.max(avgMaleProb, 1 - avgMaleProb) * 100);

  return {
    age: calibratedAge,
    ageMin,
    ageMax,
    agePrecisionLabel: spread <= 3.5 ? 'উচ্চ নির্ভুলতা' : 'মাঝারি নির্ভুলতা',
    ttaPassCount: ageSamples.length,
    gender: finalGender,
    genderConfidence: finalGenderConf,
  };
}

function analyzeHairFallback(img, hairRect) {
  const sampleW = 48;
  const sampleH = 28;
  const c = document.createElement('canvas');
  c.width = sampleW;
  c.height = sampleH;
  const ctx = c.getContext('2d', { willReadFrequently: true });

  const sx = Math.max(0, Math.min(img.naturalWidth - 2, hairRect.x));
  const sy = Math.max(0, Math.min(img.naturalHeight - 2, hairRect.y));
  const sw = Math.max(2, Math.min(img.naturalWidth - sx, hairRect.w));
  const sh = Math.max(2, Math.min(img.naturalHeight - sy, hairRect.h));

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sampleW, sampleH);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

  let rSum = 0,
    gSum = 0,
    bSum = 0,
    lumSqSum = 0,
    silverCount = 0,
    count = 0;

  for (let y = 4; y < sampleH - 2; y++) {
    for (let x = 8; x < sampleW - 8; x++) {
      const idx = (y * sampleW + x) * 4;
      const r = data[idx],
        g = data[idx + 1],
        b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      rSum += r;
      gSum += g;
      bSum += b;
      lumSqSum += lum * lum;
      if (lum > 142 && chroma < 26) silverCount++;
      count++;
    }
  }

  const rAvg = rSum / Math.max(1, count);
  const gAvg = gSum / Math.max(1, count);
  const bAvg = bSum / Math.max(1, count);
  const lumAvg = 0.299 * rAvg + 0.587 * gAvg + 0.114 * bAvg;
  const texture = Math.sqrt(Math.max(0, lumSqSum / Math.max(1, count) - lumAvg * lumAvg));
  const silverRatio = silverCount / Math.max(1, count);

  let toneLabel = 'গাঢ় কালো চুল';
  if (silverRatio >= 0.34) toneLabel = 'রূপালি / পাকা চুল';
  else if (lumAvg < 58) toneLabel = 'গাঢ় কালো চুল';
  else if (lumAvg < 105 && rAvg > bAvg + 12) toneLabel = 'বাদামি আভা';
  else if (lumAvg < 125) toneLabel = 'হালকা কালচে/ছাই';
  else toneLabel = 'সোনালি/উজ্জ্বল শেড';

  return { rAvg, gAvg, bAvg, lumAvg, texture, silverRatio, toneLabel, segmented: false };
}

function classifyFaceShapeFromPoints(pts, isMediaPipe) {
  let faceWidth, cheekWidth, jawWidth, estFaceHeight;

  if (isMediaPipe && pts.length >= 468) {
    faceWidth = distPt(pts[234], pts[454]);
    cheekWidth = distPt(pts[93], pts[323]);
    jawWidth = distPt(pts[172], pts[397]);
    estFaceHeight = distPt(pts[10], pts[152]);
  } else {
    faceWidth = distPt(pts[0], pts[16]);
    cheekWidth = distPt(pts[2], pts[14]);
    jawWidth = distPt(pts[4], pts[12]);
    const browMid = { x: (pts[21].x + pts[22].x) / 2, y: (pts[21].y + pts[22].y) / 2 };
    estFaceHeight = distPt(browMid, pts[8]) * 1.32;
  }

  const heightToWidth = estFaceHeight / Math.max(1, faceWidth);
  const jawToCheek = jawWidth / Math.max(1, cheekWidth);

  let key = 'oval';
  let label = 'ডিম্বাকৃতি (Oval)';
  if (heightToWidth >= 1.42) {
    key = 'oblong';
    label = 'লম্বাটে গড়ন';
  } else if (heightToWidth <= 1.18 && jawToCheek >= 0.78) {
    key = 'round';
    label = 'গোলাকার গড়ন';
  } else if (jawToCheek >= 0.83) {
    key = 'square';
    label = 'চৌকো ও দৃঢ় চোয়াল';
  } else if (jawToCheek <= 0.72) {
    key = 'heart';
    label = 'হৃৎপিণ্ডাকার (Heart)';
  }

  return { key, label, heightToWidth, jawToCheek };
}

/**
 * Extracts all 5 requested visual regions using MediaPipe 478 3D Landmarks
 * + MediaPipe Hair Segmentation (with automatic 68-point fallback).
 */
function extractFacialRegions(img, detection, scale, mpFace, mpHair) {
  const inv = 1 / scale;
  const rawBox = detection.detection.box;
  const box = {
    x: rawBox.x * inv,
    y: rawBox.y * inv,
    w: rawBox.width * inv,
    h: rawBox.height * inv,
  };

  const useMP = Boolean(mpFace?.pts?.length >= 468);
  const pts = useMP
    ? mpFace.pts
    : detection.landmarks.positions.map((p) => ({ x: p.x * inv, y: p.y * inv }));

  const pick = (indices) => indices.map((i) => pts[i]).filter(Boolean);

  const faceW = useMP ? Math.max(1, distPt(pts[234], pts[454])) : Math.max(1, distPt(pts[0], pts[16]));
  const faceH = useMP ? Math.max(1, distPt(pts[10], pts[152])) : Math.max(1, box.h);

  // 1. EYES (two eyes side-by-side)
  const eyePts = useMP
    ? [
        ...pick(MP_INDICES.leftEye),
        ...pick(MP_INDICES.rightEye),
        ...pick(MP_INDICES.leftBrow),
        ...pick(MP_INDICES.rightBrow),
      ]
    : [...pts.slice(17, 27), ...pts.slice(36, 48)];
  const eyeB = getBounds(eyePts);
  const eyesRect = {
    x: eyeB.minX - eyeB.w * 0.15,
    y: eyeB.minY - eyeB.h * 0.34,
    w: eyeB.w * 1.3,
    h: eyeB.h * 1.72,
  };
  const eyesCrop = cropRegionToDataUrl(img, eyesRect, 320, 140);

  let eyeMetrics;
  if (useMP) {
    const leftW = distPt(pts[33], pts[133]);
    const leftH = distPt(pts[159], pts[145]);
    const rightW = distPt(pts[362], pts[263]);
    const rightH = distPt(pts[386], pts[374]);
    const interEye = distPt(pts[133], pts[362]);
    eyeMetrics = {
      aspect: ((leftH / Math.max(1, leftW)) + (rightH / Math.max(1, rightW))) / 2,
      spacingRatio: interEye / faceW,
      widthRatio: ((leftW + rightW) / 2) / faceW,
    };
  } else {
    const leftW = distPt(pts[36], pts[39]);
    const leftH = (distPt(pts[37], pts[41]) + distPt(pts[38], pts[40])) / 2;
    const rightW = distPt(pts[42], pts[45]);
    const rightH = (distPt(pts[43], pts[47]) + distPt(pts[44], pts[46])) / 2;
    const interEye = distPt(pts[39], pts[42]);
    eyeMetrics = {
      aspect: ((leftH / Math.max(1, leftW)) + (rightH / Math.max(1, rightW))) / 2,
      spacingRatio: interEye / faceW,
      widthRatio: ((leftW + rightW) / 2) / faceW,
    };
  }

  // 2. NOSE
  const nosePts = useMP ? pick(MP_INDICES.nose) : pts.slice(27, 36);
  const noseB = getBounds(nosePts);
  const noseRect = {
    x: noseB.minX - noseB.w * 0.52,
    y: noseB.minY - noseB.h * 0.22,
    w: noseB.w * 2.04,
    h: noseB.h * 1.44,
  };
  const noseCrop = cropRegionToDataUrl(img, noseRect, 220, 220);

  const noseLen = useMP ? distPt(pts[168], pts[2]) : distPt(pts[27], pts[33]);
  const noseW = useMP ? distPt(pts[129], pts[358]) : distPt(pts[31], pts[35]);
  const noseMetrics = {
    lenToWidth: noseLen / Math.max(1, noseW),
    widthRatio: noseW / faceW,
    lenRatio: noseLen / faceH,
  };

  // 3. HAIR (real MediaPipe Hair Segmenter bbox when available!)
  const browTopY = useMP
    ? Math.min(...pick([...MP_INDICES.leftBrow, ...MP_INDICES.rightBrow]).map((p) => p.y))
    : Math.min(...pts.slice(17, 27).map((p) => p.y));

  let hairRect = {
    x: box.x - box.w * 0.16,
    y: Math.max(0, box.y - box.h * 0.48),
    w: box.w * 1.32,
    h: Math.max(box.h * 0.38, browTopY - Math.max(0, box.y - box.h * 0.48) + box.h * 0.05),
  };

  if (mpHair?.bboxNorm) {
    const segX = mpHair.bboxNorm.x * img.naturalWidth;
    const segY = mpHair.bboxNorm.y * img.naturalHeight;
    const segW = mpHair.bboxNorm.w * img.naturalWidth;
    const segH = mpHair.bboxNorm.h * img.naturalHeight;
    // Focus on crown/upper hair band around head width
    const topY = Math.max(0, Math.min(segY, box.y - box.h * 0.35));
    const botY = Math.min(img.naturalHeight, Math.max(browTopY + box.h * 0.06, segY + Math.min(segH, box.h * 0.72)));
    hairRect = {
      x: Math.max(0, Math.min(segX, box.x - box.w * 0.14)),
      y: topY,
      w: Math.max(box.w * 1.25, Math.min(segW, box.w * 1.65)),
      h: Math.max(box.h * 0.35, botY - topY),
    };
  }

  const hairCrop = cropRegionToDataUrl(img, hairRect, 300, 170);
  const hairMetrics = mpHair || analyzeHairFallback(img, hairRect);

  // 4. MOUTH (separated)
  const mouthPts = useMP ? pick(MP_INDICES.mouth) : pts.slice(48, 68);
  const mouthB = getBounds(mouthPts);
  const mouthRect = {
    x: mouthB.minX - mouthB.w * 0.32,
    y: mouthB.minY - mouthB.h * 0.55,
    w: mouthB.w * 1.64,
    h: mouthB.h * 2.15,
  };
  const mouthCrop = cropRegionToDataUrl(img, mouthRect, 300, 150);

  const mouthW = useMP ? distPt(pts[61], pts[291]) : distPt(pts[48], pts[54]);
  const mouthH = useMP ? distPt(pts[0], pts[17]) : distPt(pts[51], pts[57]);
  const mouthMetrics = {
    widthRatio: mouthW / faceW,
    fullnessRatio: mouthH / Math.max(1, mouthW),
  };

  // 5. FACE SHAPE / CONTOUR (separated, with 36-point MediaPipe oval blueprint overlay!)
  const faceShape = classifyFaceShapeFromPoints(pts, useMP);
  const faceRect = {
    x: box.x - box.w * 0.2,
    y: box.y - box.h * 0.24,
    w: box.w * 1.4,
    h: box.h * 1.46,
  };
  const contourPts = useMP ? pick(MP_INDICES.faceOval) : pts.slice(0, 17);

  const faceCrop = cropRegionToDataUrl(img, faceRect, 240, 260, (ctx, { csx, csy, csw, csh, outW, outH }) => {
    const mapPt = (p) => ({
      x: ((p.x - csx) / csw) * outW,
      y: ((p.y - csy) / csh) * outH,
    });
    ctx.save();
    ctx.strokeStyle = 'rgba(31, 78, 121, 0.8)';
    ctx.lineWidth = 2.1;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    contourPts.forEach((p, i) => {
      const mp = mapPt(p);
      if (i === 0) ctx.moveTo(mp.x, mp.y);
      else ctx.lineTo(mp.x, mp.y);
    });
    if (useMP) ctx.closePath();
    ctx.stroke();

    // Anchor key landmarks
    ctx.setLineDash([]);
    ctx.fillStyle = '#1F4E79';
    const keyAnchorIndices = useMP ? [10, 234, 152, 454, 172, 397] : [0, 4, 8, 12, 16];
    keyAnchorIndices.forEach((idx) => {
      const p = pts[idx];
      if (!p) return;
      const mp = mapPt(p);
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, 3.0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  });

  return {
    box,
    useMP,
    crops: {
      eyes: eyesCrop,
      nose: noseCrop,
      hair: hairCrop,
      mouth: mouthCrop,
      faceShape: faceCrop,
    },
    metrics: {
      eyes: eyeMetrics,
      nose: noseMetrics,
      hair: hairMetrics,
      mouth: mouthMetrics,
      faceShape,
    },
  };
}

export async function analyzeSinglePhoto(imageSrc) {
  const img = await loadImageElement(imageSrc);
  const { canvas, scale } = prepareWorkingCanvas(img, 640);
  await nextFrame();

  // Run face-api detection + MediaPipe 478 3D Landmarker + MediaPipe Hair Segmenter
  const detections = await faceapi
    .detectAllFaces(canvas, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.36 }))
    .withFaceLandmarks()
    .withFaceExpressions()
    .withAgeAndGender()
    .withFaceDescriptors();

  await nextFrame();

  if (!detections || detections.length === 0) {
    return { found: false, faceCount: 0 };
  }

  const mainFace = detections.reduce((largest, current) => {
    const areaA = largest.detection.box.width * largest.detection.box.height;
    const areaB = current.detection.box.width * current.detection.box.height;
    return areaB > areaA ? current : largest;
  });

  // MediaPipe 478 3D landmarks & real pixel-level Hair Segmentation
  const mpFace = detectMediaPipeFace(canvas, img.naturalWidth, img.naturalHeight);
  await nextFrame();
  const mpHair = segmentHairWithMediaPipe(canvas);
  await nextFrame();

  const regions = extractFacialRegions(img, mainFace, scale, mpFace, mpHair);

  // Compute roll angle for upright eye alignment (MediaPipe iris or 68-pt eye fallback)
  let rollRad = mpFace?.rollRad || 0;
  if (!mpFace) {
    const pts68 = mainFace.landmarks.positions;
    rollRad = Math.atan2(pts68[45].y - pts68[36].y, pts68[45].x - pts68[36].x);
  }

  // Multi-Pass Eye-Aligned TTA Age & Gender Calibration
  const calibrated = await estimateCalibratedAgeAndGender({
    img,
    box: regions.box,
    baseAge: mainFace.age,
    baseGender: mainFace.gender,
    baseGenderProb: mainFace.genderProbability,
    rollRad,
    mpFace,
    hairMetrics: regions.metrics.hair,
  });

  // Expression (enhanced with MediaPipe smile blendshape when available)
  const expression = getDominantExpression(mainFace.expressions);
  if (mpFace?.blendshapes) {
    const smileScore =
      ((mpFace.blendshapes.mouthSmileLeft || 0) + (mpFace.blendshapes.mouthSmileRight || 0)) / 2;
    if (smileScore > 0.42 && expression.key === 'neutral') {
      expression.key = 'happy';
      expression.label = 'মৃদু হাসিমুখ';
      expression.score = Math.round(smileScore * 100);
    }
  }

  return {
    found: true,
    faceCount: detections.length,
    gender: calibrated.gender,
    genderBn: getGenderLabel(calibrated.gender),
    ageAwareLabel: getAgeAwareGenderLabel(calibrated.gender, calibrated.age),
    ageStage: getAgeStage(calibrated.age),
    genderConfidence: calibrated.genderConfidence,
    age: calibrated.age,
    ageMin: calibrated.ageMin,
    ageMax: calibrated.ageMax,
    agePrecisionLabel: calibrated.agePrecisionLabel,
    ttaPassCount: calibrated.ttaPassCount,
    landmarkMode: regions.useMP ? 'MediaPipe ৪৭৮ 3D' : '৬৮-পয়েন্ট',
    hairSegmented: Boolean(regions.metrics.hair.segmented),
    expression,
    descriptor: mainFace.descriptor,
    faceShape: regions.metrics.faceShape,
    hairTone: regions.metrics.hair.toneLabel,
    crops: regions.crops,
    metrics: regions.metrics,
    imgWidth: img.naturalWidth,
    imgHeight: img.naturalHeight,
  };
}

function clampScore(v) {
  return Math.min(99, Math.max(14, Math.round(v)));
}

function compareFeatureScores(faceA, faceB, overallPct) {
  const mA = faceA.metrics;
  const mB = faceB.metrics;

  // 1. Eyes similarity
  const eyeDiff =
    Math.abs(mA.eyes.aspect - mB.eyes.aspect) * 1.9 +
    Math.abs(mA.eyes.spacingRatio - mB.eyes.spacingRatio) * 2.4 +
    Math.abs(mA.eyes.widthRatio - mB.eyes.widthRatio) * 2.1;
  const eyeGeomScore = Math.max(15, 98 - eyeDiff * 165);
  const eyesScore = clampScore(eyeGeomScore * 0.55 + overallPct * 0.45);

  // 2. Nose similarity
  const noseDiff =
    Math.abs(mA.nose.lenToWidth - mB.nose.lenToWidth) * 0.45 +
    Math.abs(mA.nose.widthRatio - mB.nose.widthRatio) * 2.5 +
    Math.abs(mA.nose.lenRatio - mB.nose.lenRatio) * 1.8;
  const noseGeomScore = Math.max(15, 97 - noseDiff * 150);
  const noseScore = clampScore(noseGeomScore * 0.55 + overallPct * 0.45);

  // 3. Hair similarity (using MediaPipe Hair Segmenter pixel stats!)
  const colorDist = Math.hypot(
    mA.hair.rAvg - mB.hair.rAvg,
    mA.hair.gAvg - mB.hair.gAvg,
    mA.hair.bAvg - mB.hair.bAvg
  );
  const texDiff = Math.abs(mA.hair.texture - mB.hair.texture);
  const hairRaw = Math.max(18, 96 - colorDist * 0.46 - texDiff * 0.42);
  const hairScore = clampScore(hairRaw * 0.75 + overallPct * 0.25);

  // 4. Mouth similarity (separated)
  const mouthDiff =
    Math.abs(mA.mouth.widthRatio - mB.mouth.widthRatio) * 2.2 +
    Math.abs(mA.mouth.fullnessRatio - mB.mouth.fullnessRatio) * 1.3;
  const mouthGeomScore = Math.max(15, 97 - mouthDiff * 145);
  const mouthScore = clampScore(mouthGeomScore * 0.55 + overallPct * 0.45);

  // 5. Face shape similarity (separated)
  const faceDiff =
    Math.abs(mA.faceShape.heightToWidth - mB.faceShape.heightToWidth) * 1.4 +
    Math.abs(mA.faceShape.jawToCheek - mB.faceShape.jawToCheek) * 2.6;
  const shapeBonus = mA.faceShape.key === mB.faceShape.key ? 6 : 0;
  const faceGeomScore = Math.max(18, 95 - faceDiff * 140 + shapeBonus);
  const faceShapeScore = clampScore(faceGeomScore * 0.52 + overallPct * 0.48);

  return {
    eyes: {
      id: 'eyes',
      stepNumber: 1,
      title: 'চোখ (দুইটা সাইড বাই সাইড)',
      shortTitle: 'চোখ',
      score: eyesScore,
      cropA: faceA.crops.eyes,
      cropB: faceB.crops.eyes,
      note:
        eyesScore >= 82
          ? 'চোখের চাহনি, মণি ও ভ্রুর ভাঁজে অসাধারণ মিল—দেখলেই চেনা যায়!'
          : eyesScore >= 60
          ? 'চোখের দূরত্ব ও গড়নে চমৎকার সাদৃশ্য পাওয়া গেছে।'
          : 'চোখের গড়ন ও চাহনির ধরন বেশ আলাদা ও নিজস্ব।',
      metaA: '১ম ছবির চোখ',
      metaB: '২য় ছবির চোখ',
    },
    nose: {
      id: 'nose',
      stepNumber: 2,
      title: 'নাকের গড়ন',
      shortTitle: 'নাক',
      score: noseScore,
      cropA: faceA.crops.nose,
      cropB: faceB.crops.nose,
      note:
        noseScore >= 82
          ? 'নাকের ব্রিজ ও দৈর্ঘ্যের অনুপাত প্রায় হুবহু মিলে গেছে!'
          : noseScore >= 60
          ? 'নাকের গড়নে বেশ সুন্দর জ্যামিতিক মিল রয়েছে।'
          : 'দুজনের নাকের গড়ন ও প্রস্থ স্পষ্টতই ভিন্ন।',
      metaA: '১ম ছবির নাক',
      metaB: '২য় ছবির নাক',
    },
    hair: {
      id: 'hair',
      stepNumber: 3,
      title: 'চুলের ধরন ও রঙ',
      shortTitle: 'চুল',
      score: hairScore,
      cropA: faceA.crops.hair,
      cropB: faceB.crops.hair,
      note:
        hairScore >= 80
          ? `চুলের শেড (${faceA.hairTone} ও ${faceB.hairTone}) ও ঘনত্বে দারুণ মিল!`
          : hairScore >= 58
          ? `চুলের স্টাইলে কিছুটা তফাত থাকলেও (${faceA.hairTone} বনাম ${faceB.hairTone}) ভালো সাদৃশ্য আছে।`
          : `চুলের স্টাইল ও রঙে একদম ভিন্ন লুক (${faceA.hairTone} বনাম ${faceB.hairTone})!`,
      metaA: faceA.hairTone,
      metaB: faceB.hairTone,
    },
    mouth: {
      id: 'mouth',
      stepNumber: 4,
      title: 'মুখ ও হাসি (আলাদা)',
      shortTitle: 'মুখ ও হাসি',
      score: mouthScore,
      cropA: faceA.crops.mouth,
      cropB: faceB.crops.mouth,
      note:
        mouthScore >= 82
          ? 'ঠোঁটের গড়ন আর হাসির রেখায় চমৎকার মিল ধরা পড়েছে!'
          : mouthScore >= 60
          ? `মুখের ভঙ্গিতে (${faceA.expression.label} ও ${faceB.expression.label}) সুন্দর সাদৃশ্য আছে।`
          : `দুজনের হাসি ও ঠোঁটের গড়নে নিজস্ব আলাদা বৈশিষ্ট্য (${faceA.expression.label} বনাম ${faceB.expression.label})।`,
      metaA: faceA.expression.label,
      metaB: faceB.expression.label,
    },
    faceShape: {
      id: 'faceShape',
      stepNumber: 5,
      title: 'ফেস ও চোয়ালের গড়ন (আলাদা)',
      shortTitle: 'ফেসের গড়ন',
      score: faceShapeScore,
      cropA: faceA.crops.faceShape,
      cropB: faceB.crops.faceShape,
      note:
        faceA.faceShape.key === faceB.faceShape.key
          ? `উভয়েরই ${faceA.faceShape.label}—মুখের মূল ফ্রেম ও চোয়ালে দারুণ মিল!`
          : `১ম ছবি ${faceA.faceShape.label} এবং ২য় ছবি ${faceB.faceShape.label}—চোয়ালের গড়নে সুন্দর বৈচিত্র্য।`,
      metaA: faceA.faceShape.label,
      metaB: faceB.faceShape.label,
    },
  };
}

export function compareTwoFaces(faceA, faceB) {
  const distance = faceapi.euclideanDistance(faceA.descriptor, faceB.descriptor);

  let score;
  if (distance <= 0.30) {
    score = 96 + (1 - distance / 0.30) * 3;
  } else if (distance <= 0.46) {
    score = 84 + ((0.46 - distance) / 0.16) * 12;
  } else if (distance <= 0.58) {
    score = 66 + ((0.58 - distance) / 0.12) * 18;
  } else if (distance <= 0.72) {
    score = 40 + ((0.72 - distance) / 0.14) * 26;
  } else if (distance <= 0.95) {
    score = 12 + ((0.95 - distance) / 0.23) * 28;
  } else {
    score = Math.max(5, 12 - (distance - 0.95) * 20);
  }

  const percentage = Math.min(99, Math.max(5, Math.round(score)));
  const features = compareFeatureScores(faceA, faceB, percentage);
  const commentary = buildAgeAwareCommentary({
    faceA,
    faceB,
    percentage,
    distance,
    features,
  });

  return {
    distance: Number(distance.toFixed(3)),
    percentage,
    features,
    featureOrder: ['eyes', 'nose', 'hair', 'mouth', 'faceShape'],
    engineSummary:
      faceA.landmarkMode === 'MediaPipe ৪৭৮ 3D'
        ? 'MediaPipe ৪৭৮ 3D + ৩-পাস বয়স ক্যালিব্রেশন'
        : '৬৮-পয়েন্ট + ৩-পাস বয়স ক্যালিব্রেশন',
    ...commentary,
  };
}
