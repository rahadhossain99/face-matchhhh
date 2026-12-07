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
  if (gender === 'male') return 'পুরুষ';
  if (gender === 'female') return 'নারী';
  return 'অনির্ধারিত';
}

/**
 * Age-appropriate Bengali person label so a 60-year-old isn't called "ছেলে"
 * and a 6-year-old is warmly called "ছোট্ট বাবু / বাচ্চা ছেলে বা মেয়ে".
 */
export function getAgeAwareGenderLabel(gender, age) {
  const isMale = gender === 'male';
  const isFemale = gender === 'female';
  if (age <= 11) {
    if (isMale) return 'ছোট্ট ছেলে';
    if (isFemale) return 'ছোট্ট মেয়ে';
    return 'ছোট্ট সোনামণি';
  }
  if (age <= 17) {
    if (isMale) return 'কিশোর';
    if (isFemale) return 'কিশোরী';
    return 'কিশোর-কিশোরী';
  }
  if (age <= 25) {
    if (isMale) return 'তরুণ';
    if (isFemale) return 'তরুণী';
    return 'তরুণ-তরুণী';
  }
  if (age <= 36) {
    if (isMale) return 'যুবক';
    if (isFemale) return 'যুবতী';
    return 'যুব বয়সী';
  }
  if (age <= 52) {
    if (isMale) return 'পরিণত বয়সী পুরুষ';
    if (isFemale) return 'পরিণত বয়সী নারী';
    return 'পরিণত বয়সী';
  }
  if (age <= 66) {
    if (isMale) return 'প্রবীণ পুরুষ';
    if (isFemale) return 'প্রবীণ নারী';
    return 'প্রবীণ ব্যক্তি';
  }
  if (isMale) return 'শ্রদ্ধেয় বয়োজ্যেষ্ঠ পুরুষ';
  if (isFemale) return 'শ্রদ্ধেয় বয়োজ্যেষ্ঠ নারী';
  return 'শ্রদ্ধেয় বয়োজ্যেষ্ঠ';
}

export function getAgeStage(age) {
  if (age <= 11) return { key: 'child', label: 'শৈশবকাল', polite: false };
  if (age <= 17) return { key: 'teen', label: 'কৈশোর', polite: false };
  if (age <= 25) return { key: 'youngAdult', label: 'তারুণ্য', polite: false };
  if (age <= 36) return { key: 'adult', label: 'পরিণত তারুণ্য', polite: false };
  if (age <= 52) return { key: 'midAdult', label: 'অভিজ্ঞ মধ্যবয়স', polite: true };
  if (age <= 66) return { key: 'senior', label: 'প্রবীণ বয়স', polite: true };
  return { key: 'elder', label: 'বয়োজ্যেষ্ঠ প্রজন্ম', polite: true };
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
