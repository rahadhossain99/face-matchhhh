const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnNumber(num) {
  return String(num).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export const EXPRESSION_BN = {
  happy: 'হাসিমুখ',
  neutral: 'শান্ত ও স্বাভাবিক',
  surprised: 'অবাক চাহনি',
  sad: 'গম্ভীর বা উদাস',
  angry: 'রাগী মেজাজ',
  fearful: 'চিন্তিত ভাব',
  disgusted: 'বিরক্ত ভাব',
};

export function getGenderLabel(gender) {
  if (gender === 'male') return 'ছেলে';
  if (gender === 'female') return 'মেয়ে';
  return 'অনির্ধারিত';
}

export function getDominantExpression(expressions) {
  if (!expressions) return { key: 'neutral', label: 'স্বাভাবিক', score: 0 };
  let bestKey = 'neutral';
  let bestVal = 0;
  for (const [key, val] of Object.entries(expressions)) {
    if (val > bestVal) {
      bestVal = val;
      bestKey = key;
    }
  }
  return {
    key: bestKey,
    label: EXPRESSION_BN[bestKey] || 'স্বাভাবিক',
    score: Math.round(bestVal * 100),
  };
}
