import * as faceapi from '@vladmandic/face-api';
import {
  getAgeAwareGenderLabel,
  getAgeStage,
  getDominantExpression,
  getGenderLabel,
  toBnNumber,
} from './bnFormat';
import { buildAgeAwareCommentary } from './ageCommentary';

const MODEL_URLS = [
  'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model',
  'https://justadudewhohacks.github.io/face-api.js/models',
];

let modelsLoaded = false;

/** Yield to browser paint loop so CSS animations never stutter */
export function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

export async function loadFaceModels(onProgress) {
  if (modelsLoaded) {
    onProgress?.(100, 'এআই মডেল প্রস্তুত');
    return true;
  }

  let lastError = null;
  for (const baseUrl of MODEL_URLS) {
    try {
      onProgress?.(18, 'মুখ শনাক্তকরণ মডেল লোড হচ্ছে...');
      await faceapi.nets.ssdMobilenetv1.loadFromUri(baseUrl);
      await nextFrame();

      onProgress?.(44, 'মুখের ৬৮টি রেখা বিশ্লেষণ মডেল লোড হচ্ছে...');
      await faceapi.nets.faceLandmark68Net.loadFromUri(baseUrl);
      await nextFrame();

      onProgress?.(70, 'চেহারার মিল যাচাই মডেল লোড হচ্ছে...');
      await faceapi.nets.faceRecognitionNet.loadFromUri(baseUrl);
      await nextFrame();

      onProgress?.(86, 'বয়স ও পরিচয় শনাক্তকরণ মডেল লোড হচ্ছে...');
      await faceapi.nets.ageGenderNet.loadFromUri(baseUrl);
      await nextFrame();

      onProgress?.(96, 'মুখের ভাবভঙ্গি মডেল লোড হচ্ছে...');
      await faceapi.nets.faceExpressionNet.loadFromUri(baseUrl);
      await nextFrame();

      modelsLoaded = true;
      onProgress?.(100, 'সব এআই মডেল সফলভাবে প্রস্তুত!');
      return true;
    } catch (err) {
      lastError = err;
    }
  }

  throw new Error(
    lastError?.message ||
      'এআই মডেল লোড করা যায়নি। অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
  );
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
 * Downscale huge camera images to max 640px for fast, lag-free AI detection
 * while keeping crisp quality for feature crops.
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

/**
 * Cleanly crops a region from the source image (in original high-res coordinates)
 * into a neat target rectangle canvas and returns a JPEG data URL.
 */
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

  // Aspect-safe cover crop inside outW x outH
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
 * Analyzes hair color/luminance stats on the cropped hair strip for real hair comparison.
 */
function analyzeHairRegion(img, hairRect) {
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

  // Focus on central 65% of the hair strip to avoid background walls
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let lumSqSum = 0;
  let count = 0;

  for (let y = 4; y < sampleH - 2; y++) {
    for (let x = 8; x < sampleW - 8; x++) {
      const idx = (y * sampleW + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      rSum += r;
      gSum += g;
      bSum += b;
      lumSqSum += lum * lum;
      count++;
    }
  }

  const rAvg = rSum / Math.max(1, count);
  const gAvg = gSum / Math.max(1, count);
  const bAvg = bSum / Math.max(1, count);
  const lumAvg = 0.299 * rAvg + 0.587 * gAvg + 0.114 * bAvg;
  const variance = Math.max(0, lumSqSum / Math.max(1, count) - lumAvg * lumAvg);
  const texture = Math.sqrt(variance);

  let toneLabel = 'গাঢ় কালো চুল';
  if (lumAvg < 58) {
    toneLabel = 'গাঢ় কালো';
  } else if (lumAvg < 105 && rAvg > bAvg + 12) {
    toneLabel = 'বাদামি আভা';
  } else if (lumAvg < 125) {
    toneLabel = 'হালকা কালচে/ছাই';
  } else if (Math.abs(rAvg - bAvg) < 16 && lumAvg >= 125) {
    toneLabel = 'রূপালি/হালকা টোন';
  } else {
    toneLabel = 'সোনালি/উজ্জ্বল শেড';
  }

  return { rAvg, gAvg, bAvg, lumAvg, texture, toneLabel };
}

/**
 * Classifies face shape from 68 landmarks in Bengali.
 */
function classifyFaceShape(pts) {
  const jawLeft = pts[0];
  const jawRight = pts[16];
  const chin = pts[8];
  const browMid = {
    x: (pts[21].x + pts[22].x) / 2,
    y: (pts[21].y + pts[22].y) / 2,
  };
  const cheekLeft = pts[2];
  const cheekRight = pts[14];
  const jawMidLeft = pts[4];
  const jawMidRight = pts[12];

  const faceWidth = distPt(jawLeft, jawRight);
  const cheekWidth = distPt(cheekLeft, cheekRight);
  const jawWidth = distPt(jawMidLeft, jawMidRight);
  const lowerHeight = distPt(browMid, chin);
  // Approximate full face height (forehead adds ~32% above brows)
  const estFaceHeight = lowerHeight * 1.32;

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

  return {
    key,
    label,
    heightToWidth,
    jawToCheek,
  };
}

/**
 * Extracts all 5 requested visual regions + geometric descriptors:
 * 1. Eyes (pair side-by-side)
 * 2. Nose
 * 3. Hair
 * 4. Mouth (separated)
 * 5. Face shape / Jawline (separated)
 */
function extractFacialRegions(img, detection, scale) {
  const inv = 1 / scale;
  const pts = detection.landmarks.positions.map((p) => ({
    x: p.x * inv,
    y: p.y * inv,
  }));
  const rawBox = detection.detection.box;
  const box = {
    x: rawBox.x * inv,
    y: rawBox.y * inv,
    w: rawBox.width * inv,
    h: rawBox.height * inv,
  };

  const faceW = Math.max(1, distPt(pts[0], pts[16]));
  const faceH = Math.max(1, box.h);

  // 1. EYES (brows 17..26 + eyes 36..47)
  const eyePts = [...pts.slice(17, 27), ...pts.slice(36, 48)];
  const eyeB = getBounds(eyePts);
  const eyesRect = {
    x: eyeB.minX - eyeB.w * 0.16,
    y: eyeB.minY - eyeB.h * 0.35,
    w: eyeB.w * 1.32,
    h: eyeB.h * 1.75,
  };
  const eyesCrop = cropRegionToDataUrl(img, eyesRect, 320, 140);

  const leftEyeW = distPt(pts[36], pts[39]);
  const leftEyeH = (distPt(pts[37], pts[41]) + distPt(pts[38], pts[40])) / 2;
  const rightEyeW = distPt(pts[42], pts[45]);
  const rightEyeH = (distPt(pts[43], pts[47]) + distPt(pts[44], pts[46])) / 2;
  const interEye = distPt(pts[39], pts[42]);
  const eyeMetrics = {
    aspect: ((leftEyeH / Math.max(1, leftEyeW)) + (rightEyeH / Math.max(1, rightEyeW))) / 2,
    spacingRatio: interEye / faceW,
    widthRatio: ((leftEyeW + rightEyeW) / 2) / faceW,
  };

  // 2. NOSE (landmarks 27..35)
  const nosePts = pts.slice(27, 36);
  const noseB = getBounds(nosePts);
  const noseRect = {
    x: noseB.minX - noseB.w * 0.55,
    y: noseB.minY - noseB.h * 0.24,
    w: noseB.w * 2.1,
    h: noseB.h * 1.48,
  };
  const noseCrop = cropRegionToDataUrl(img, noseRect, 220, 220);

  const noseLen = distPt(pts[27], pts[33]);
  const noseW = distPt(pts[31], pts[35]);
  const noseMetrics = {
    lenToWidth: noseLen / Math.max(1, noseW),
    widthRatio: noseW / faceW,
    lenRatio: noseLen / faceH,
  };

  // 3. HAIR (crown region above eyebrows)
  const browTopY = Math.min(...pts.slice(17, 27).map((p) => p.y));
  const hairTopY = Math.max(0, box.y - box.h * 0.48);
  const hairH = Math.max(box.h * 0.36, browTopY - hairTopY + box.h * 0.06);
  const hairRect = {
    x: box.x - box.w * 0.16,
    y: hairTopY,
    w: box.w * 1.32,
    h: hairH,
  };
  const hairCrop = cropRegionToDataUrl(img, hairRect, 300, 170);
  const hairMetrics = analyzeHairRegion(img, hairRect);

  // 4. MOUTH (landmarks 48..67 — separated from face contour)
  const mouthPts = pts.slice(48, 68);
  const mouthB = getBounds(mouthPts);
  const mouthRect = {
    x: mouthB.minX - mouthB.w * 0.32,
    y: mouthB.minY - mouthB.h * 0.55,
    w: mouthB.w * 1.64,
    h: mouthB.h * 2.15,
  };
  const mouthCrop = cropRegionToDataUrl(img, mouthRect, 300, 150);

  const mouthW = distPt(pts[48], pts[54]);
  const mouthH = distPt(pts[51], pts[57]);
  const mouthMetrics = {
    widthRatio: mouthW / faceW,
    fullnessRatio: mouthH / Math.max(1, mouthW),
  };

  // 5. FACE SHAPE / CONTOUR (landmarks 0..16 — separated with subtle blueprint jawline overlay)
  const faceRect = {
    x: box.x - box.w * 0.2,
    y: box.y - box.h * 0.22,
    w: box.w * 1.4,
    h: box.h * 1.42,
  };
  const faceShape = classifyFaceShape(pts);
  const faceCrop = cropRegionToDataUrl(img, faceRect, 240, 260, (ctx, { csx, csy, csw, csh, outW, outH }) => {
    const mapPt = (p) => ({
      x: ((p.x - csx) / csw) * outW,
      y: ((p.y - csy) / csh) * outH,
    });
    // Subtle hand-drawn blueprint jawline guide
    ctx.save();
    ctx.strokeStyle = 'rgba(31, 78, 121, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    pts.slice(0, 17).forEach((p, i) => {
      const mp = mapPt(p);
      if (i === 0) ctx.moveTo(mp.x, mp.y);
      else ctx.lineTo(mp.x, mp.y);
    });
    ctx.stroke();

    // Key anchor dots (left cheek, chin, right cheek)
    ctx.setLineDash([]);
    ctx.fillStyle = '#1F4E79';
    [0, 4, 8, 12, 16].forEach((idx) => {
      const mp = mapPt(pts[idx]);
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  });

  return {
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

  const detections = await faceapi
    .detectAllFaces(canvas, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.38 }))
    .withFaceLandmarks()
    .withFaceExpressions()
    .withAgeAndGender()
    .withFaceDescriptors();

  await nextFrame();

  if (!detections || detections.length === 0) {
    return { found: false, faceCount: 0 };
  }

  // Pick the largest prominent face
  const mainFace = detections.reduce((largest, current) => {
    const areaA = largest.detection.box.width * largest.detection.box.height;
    const areaB = current.detection.box.width * current.detection.box.height;
    return areaB > areaA ? current : largest;
  });

  const expression = getDominantExpression(mainFace.expressions);
  const calibratedAge = Math.max(4, Math.min(88, Math.round(mainFace.age)));
  const regions = extractFacialRegions(img, mainFace, scale);

  return {
    found: true,
    faceCount: detections.length,
    gender: mainFace.gender,
    genderBn: getGenderLabel(mainFace.gender),
    ageAwareLabel: getAgeAwareGenderLabel(mainFace.gender, calibratedAge),
    ageStage: getAgeStage(calibratedAge),
    genderConfidence: Math.round(mainFace.genderProbability * 100),
    age: calibratedAge,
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

  // 3. Hair similarity (color + luminance + texture)
  const colorDist = Math.hypot(
    mA.hair.rAvg - mB.hair.rAvg,
    mA.hair.gAvg - mB.hair.gAvg,
    mA.hair.bAvg - mB.hair.bAvg
  );
  const texDiff = Math.abs(mA.hair.texture - mB.hair.texture);
  const hairRaw = Math.max(18, 96 - colorDist * 0.48 - texDiff * 0.45);
  const hairScore = clampScore(hairRaw * 0.72 + overallPct * 0.28);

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
          ? 'চোখের চাহনি আর ভ্রুর ভাঁজে অসাধারণ মিল—দেখলেই চেনা যায়!'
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

/**
 * Converts Euclidean distance of 128D face descriptors into intuitive 0-100% match score,
 * computes 5-step feature breakdown, and builds age-aware Bengali commentary + Rank + Fun Facts.
 */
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
    ...commentary,
  };
}
