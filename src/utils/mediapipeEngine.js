import {
  FaceLandmarker,
  FilesetResolver,
  ImageSegmenter,
} from '@mediapipe/tasks-vision';

const WASM_URLS = [
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm',
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm',
];

const FACE_LANDMARKER_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const HAIR_SEGMENTER_MODEL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/hair_segmenter/float32/1/hair_segmenter.tflite';

let faceLandmarker = null;
let hairSegmenter = null;
let initPromise = null;
let mpAvailable = false;

// MediaPipe 478-landmark semantic index groups
export const MP_INDICES = {
  leftEye: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246],
  rightEye: [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398],
  leftBrow: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
  rightBrow: [336, 296, 334, 293, 300, 285, 295, 282, 283, 276],
  leftIris: [468, 469, 470, 471, 472],
  rightIris: [473, 474, 475, 476, 477],
  nose: [168, 6, 197, 195, 5, 4, 1, 19, 94, 2, 98, 327, 48, 278, 129, 358, 115, 344, 220, 440],
  mouth: [
    61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291,
    375, 321, 405, 314, 17, 84, 181, 91, 146, 13, 14,
  ],
  faceOval: [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
    378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
    162, 21, 54, 103, 67, 109,
  ],
};

/**
 * Loads Google MediaPipe FaceLandmarker (478 3D points + 52 Blendshapes)
 * and Hair ImageSegmenter with automatic CPU fallback if WebGPU/GPU is unavailable.
 */
export async function loadMediaPipeModels(onStatus) {
  if (mpAvailable && faceLandmarker) {
    return { ready: true, hasHairSegmenter: Boolean(hairSegmenter) };
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    let vision = null;
    for (const wasmUrl of WASM_URLS) {
      try {
        onStatus?.('Google MediaPipe ৪৭৮-পয়েন্ট 3D ইঞ্জিন চালু হচ্ছে...');
        vision = await FilesetResolver.forVisionTasks(wasmUrl);
        break;
      } catch {
        // Try next CDN mirror
      }
    }

    if (!vision) {
      mpAvailable = false;
      return { ready: false, hasHairSegmenter: false };
    }

    // Try GPU first for 60fps speed, gracefully fall back to CPU
    for (const delegate of ['GPU', 'CPU']) {
      try {
        faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: FACE_LANDMARKER_MODEL,
            delegate,
          },
          runningMode: 'IMAGE',
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: false,
        });
        break;
      } catch {
        faceLandmarker = null;
      }
    }

    if (!faceLandmarker) {
      mpAvailable = false;
      return { ready: false, hasHairSegmenter: false };
    }

    onStatus?.('MediaPipe হেয়ার সেগমেন্টার লোড হচ্ছে...');
    for (const delegate of ['GPU', 'CPU']) {
      try {
        hairSegmenter = await ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAIR_SEGMENTER_MODEL,
            delegate,
          },
          runningMode: 'IMAGE',
          outputCategoryMask: true,
          outputConfidenceMasks: false,
        });
        break;
      } catch {
        hairSegmenter = null;
      }
    }

    mpAvailable = true;
    return { ready: true, hasHairSegmenter: Boolean(hairSegmenter) };
  })();

  return initPromise;
}

/**
 * Runs 478-point 3D FaceLandmarker on a canvas and converts coordinates to natural image space.
 */
export function detectMediaPipeFace(canvas, imgWidth, imgHeight) {
  if (!faceLandmarker) return null;
  try {
    const res = faceLandmarker.detect(canvas);
    if (!res?.faceLandmarks || res.faceLandmarks.length === 0) return null;

    const rawPts = res.faceLandmarks[0];
    const pts = rawPts.map((p) => ({
      x: p.x * imgWidth,
      y: p.y * imgHeight,
      z: p.z * imgWidth,
    }));

    const blendshapes = {};
    const cats = res.faceBlendshapes?.[0]?.categories || [];
    for (const c of cats) {
      blendshapes[c.categoryName] = c.score;
    }

    // Compute exact roll angle using iris centers (468 & 473) or outer eye corners (33 & 263)
    const leftAnchor = pts[468] || pts[33];
    const rightAnchor = pts[473] || pts[263];
    const rollRad = Math.atan2(rightAnchor.y - leftAnchor.y, rightAnchor.x - leftAnchor.x);

    return {
      pts,
      blendshapes,
      rollRad,
      landmarkCount: pts.length,
    };
  } catch {
    return null;
  }
}

/**
 * Runs real pixel-by-pixel MediaPipe Hair Segmentation on the working canvas.
 * Extracts true hair RGB/luminance/silver ratio while completely ignoring background walls!
 */
export function segmentHairWithMediaPipe(workingCanvas) {
  if (!hairSegmenter) return null;
  try {
    const segResult = hairSegmenter.segment(workingCanvas);
    const mask = segResult?.categoryMask;
    if (!mask) return null;

    const mw = mask.width;
    const mh = mask.height;
    const maskData = mask.getAsUint8Array();

    // Draw working canvas at mask dimensions to sample exact hair pixels
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = mw;
    sampleCanvas.height = mh;
    const sctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(workingCanvas, 0, 0, mw, mh);
    const imgData = sctx.getImageData(0, 0, mw, mh).data;

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let lumSqSum = 0;
    let silverCount = 0;
    let hairPixels = 0;
    let minX = mw;
    let minY = mh;
    let maxX = 0;
    let maxY = 0;

    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        const pIdx = y * mw + x;
        if (maskData[pIdx] === 1) {
          hairPixels++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;

          const i4 = pIdx * 4;
          const r = imgData[i4];
          const g = imgData[i4 + 1];
          const b = imgData[i4 + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);

          rSum += r;
          gSum += g;
          bSum += b;
          lumSqSum += lum * lum;

          // Silver / gray / white hair pixel heuristic
          if (lum > 142 && chroma < 26) {
            silverCount++;
          }
        }
      }
    }

    // Free WASM mask memory cleanly
    if (typeof mask.close === 'function') mask.close();
    if (typeof segResult.close === 'function') segResult.close();

    const totalPixels = mw * mh;
    const coverageRatio = hairPixels / Math.max(1, totalPixels);

    if (hairPixels < 60) {
      return null;
    }

    const rAvg = rSum / hairPixels;
    const gAvg = gSum / hairPixels;
    const bAvg = bSum / hairPixels;
    const lumAvg = 0.299 * rAvg + 0.587 * gAvg + 0.114 * bAvg;
    const variance = Math.max(0, lumSqSum / hairPixels - lumAvg * lumAvg);
    const texture = Math.sqrt(variance);
    const silverRatio = silverCount / hairPixels;

    let toneLabel = 'গাঢ় কালো চুল';
    if (silverRatio >= 0.34) {
      toneLabel = 'রূপালি / পাকা চুল';
    } else if (silverRatio >= 0.16 && lumAvg > 85) {
      toneLabel = 'আধাপাকা / সল্ট-পেপার';
    } else if (lumAvg < 56) {
      toneLabel = 'গাঢ় কালো চুল';
    } else if (lumAvg < 105 && rAvg > bAvg + 11) {
      toneLabel = 'বাদামি আভা';
    } else if (lumAvg < 126) {
      toneLabel = 'হালকা কালচে / ছাই';
    } else {
      toneLabel = 'সোনালি / উজ্জ্বল শেড';
    }

    return {
      rAvg,
      gAvg,
      bAvg,
      lumAvg,
      texture,
      silverRatio,
      coverageRatio,
      toneLabel,
      // Normalized bounding box of actual segmented hair
      bboxNorm: {
        x: minX / mw,
        y: minY / mh,
        w: (maxX - minX) / mw,
        h: (maxY - minY) / mh,
      },
      segmented: true,
    };
  } catch {
    return null;
  }
}
