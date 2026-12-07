import * as faceapi from '@vladmandic/face-api';
import { getDominantExpression, getGenderLabel, toBnNumber } from './bnFormat';

const MODEL_URLS = [
  'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model',
  'https://justadudewhohacks.github.io/face-api.js/models',
];

let modelsLoaded = false;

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

      onProgress?.(46, 'মুখের ৬৮টি রেখা বিশ্লেষণ মডেল লোড হচ্ছে...');
      await faceapi.nets.faceLandmark68Net.loadFromUri(baseUrl);

      onProgress?.(72, 'চেহারার মিল যাচাই মডেল লোড হচ্ছে...');
      await faceapi.nets.faceRecognitionNet.loadFromUri(baseUrl);

      onProgress?.(88, 'ছেলে-মেয়ে ও বয়স শনাক্তকরণ মডেল লোড হচ্ছে...');
      await faceapi.nets.ageGenderNet.loadFromUri(baseUrl);

      onProgress?.(96, 'মুখের ভাবভঙ্গি মডেল লোড হচ্ছে...');
      await faceapi.nets.faceExpressionNet.loadFromUri(baseUrl);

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
    img.onerror = () => reject(new Error('ছবিটি পড়া যায়নি। অনুগ্রহ করে JPG বা PNG ছবি দিন।'));
    img.src = src;
  });
}

export async function analyzeSinglePhoto(imageSrc) {
  const img = await loadImageElement(imageSrc);

  const detections = await faceapi
    .detectAllFaces(img, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.4 }))
    .withFaceLandmarks()
    .withFaceExpressions()
    .withAgeAndGender()
    .withFaceDescriptors();

  if (!detections || detections.length === 0) {
    return { found: false, faceCount: 0 };
  }

  // Pick the largest prominent face in the photo
  const mainFace = detections.reduce((largest, current) => {
    const areaA = largest.detection.box.width * largest.detection.box.height;
    const areaB = current.detection.box.width * current.detection.box.height;
    return areaB > areaA ? current : largest;
  });

  const expression = getDominantExpression(mainFace.expressions);

  return {
    found: true,
    faceCount: detections.length,
    gender: mainFace.gender,
    genderBn: getGenderLabel(mainFace.gender),
    genderConfidence: Math.round(mainFace.genderProbability * 100),
    age: Math.max(5, Math.round(mainFace.age)),
    expression,
    descriptor: mainFace.descriptor,
    box: mainFace.detection.box,
    imgWidth: img.naturalWidth,
    imgHeight: img.naturalHeight,
  };
}

/**
 * Converts Euclidean distance of 128D face descriptors into intuitive 0-100% match score
 * and determines whether both photos belong to the exact same person or different people.
 */
export function compareTwoFaces(faceA, faceB) {
  const distance = faceapi.euclideanDistance(faceA.descriptor, faceB.descriptor);

  // Calibrated piecewise mapping for human-friendly percentage:
  // distance <= 0.30 -> 96-99%
  // distance 0.30..0.46 -> 84-96% (Same person)
  // distance 0.46..0.58 -> 66-84% (Very likely same / strong twin resemblance)
  // distance 0.58..0.72 -> 40-66% (Different people with resemblance)
  // distance 0.72..0.95 -> 12-40% (Clearly different people)
  // distance > 0.95 -> 5-12%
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
  const isSameGender = faceA.gender === faceB.gender;

  let verdictType = 'different';
  let stampText = 'আলাদা মানুষ';
  let stampTone = 'accent'; // 'green' | 'red' | 'accent'
  let headline = '';
  let funNote = '';

  if (distance < 0.46) {
    verdictType = 'same_person';
    stampText = 'একই মানুষ!';
    stampTone = 'green';
    headline = 'একদম নিশ্চিত — দুটি ছবিই একই মানুষের!';
    funNote =
      faceA.gender === 'male'
        ? `দুটি ছবিতেই একই ছেলেকে দেখা যাচ্ছে! চুলের স্টাইল, আলো বা অ্যাঙ্গেল বদলালেও চোখ-নাকের গড়ন বলে দিচ্ছে মিল ${toBnNumber(percentage)}%। নিজেকেই নিজে টেক্কা দিচ্ছ নাকি?`
        : `দুটি ছবিতেই একই মেয়েকে দেখা যাচ্ছে! ভঙ্গিমা বা সাজগোজ আলাদা হলেও চেহারার আসল রেখায় মিল ${toBnNumber(percentage)}%। আয়নার সামনে দাঁড়িয়ে ছবি তোলার মতোই নিখুঁত মিল!`;
  } else if (distance < 0.56 && isSameGender) {
    verdictType = 'likely_same';
    stampText = 'প্রায় একই মুখ!';
    stampTone = 'green';
    headline = 'খুব সম্ভবত একই মানুষ, নয়তো হারিয়ে যাওয়া যমজ!';
    funNote = `চেহারার গড়নে দারুণ সাদৃশ্য (${toBnNumber(percentage)}%)। যদি আলাদা দুইজন মানুষ হয়ে থাকো, তবে তোমাদের ভেতর জমজ ভাই-বোনের মতো অদ্ভুত মিল রয়েছে। আর একই মানুষ হলে দুই ছবির আলো বা বয়সের পার্থক্য একটু বেশি ছিল।`;
  } else if (distance < 0.66) {
    verdictType = 'similar_different';
    stampText = 'আলাদা, তবু মিল!';
    stampTone = 'accent';
    headline = 'দুজন আলাদা মানুষ, তবে চেহারায় চমৎকার মিল আছে!';
    if (!isSameGender) {
      funNote = `একজন ${faceA.genderBn} এবং আরেকজন ${faceB.genderBn}। আলাদা মানুষ হয়েও মুখের আদলে ${toBnNumber(percentage)}% মিল পাওয়া গেছে — বেশ মানানসই জুটি বা ভাই-বোনের মতো চেহারায় একটা মজার সাদৃশ্য আছে!`;
    } else {
      funNote = `দুজনই ${faceA.genderBn} এবং দুজন আলাদা মানুষ, তবে হাসি বা মুখের গড়নে ${toBnNumber(percentage)}% মিল রয়েছে। পাশে দাঁড়িয়ে ছবি তুললে অনেকেই তোমাদের আত্মীয় ভেবে বসতে পারে!`;
    }
  } else {
    verdictType = 'different';
    stampText = 'সম্পূর্ণ আলাদা';
    stampTone = 'red';
    headline = 'দুজন সম্পূর্ণ আলাদা মানুষ!';
    if (!isSameGender) {
      funNote = `প্রথম ছবিতে একজন ${faceA.genderBn} আর দ্বিতীয় ছবিতে একজন ${faceB.genderBn}। চেহারার গড়ন পুরোপুরি ভিন্ন (মিল মাত্র ${toBnNumber(percentage)}%) — একেবারেই দুই মেরুর মানুষ, তবে বিপরীত বৈশিষ্ট্যের মানুষই তো গল্পে সবচেয়ে ভালো জমে!`;
    } else {
      funNote = `দুজনই ${faceA.genderBn}, কিন্তু চেহারার গড়নে তেমন কোনো মিল নেই (মিল ${toBnNumber(percentage)}%)। প্রত্যেকেরই নিজস্ব আলাদা লুক ও স্টাইল রয়েছে!`;
    }
  }

  // Gender summary line
  const genderSummary = isSameGender
    ? `উভয় ছবিতেই ${faceA.genderBn} শনাক্ত হয়েছে`
    : `১ম ছবি: ${faceA.genderBn} • ২য় ছবি: ${faceB.genderBn}`;

  return {
    distance: Number(distance.toFixed(3)),
    percentage,
    verdictType,
    stampText,
    stampTone,
    headline,
    funNote,
    genderSummary,
    isSameGender,
  };
}
