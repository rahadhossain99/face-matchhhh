import { getAgeAwareGenderLabel, getAgeStage, toBnNumber } from './bnFormat';

/**
 * Generates age-appropriate, culturally natural, funny & respectful Bengali commentary,
 * dynamic Rank cards (linked to Nano Banana illustrations), and fun facts.
 */
export function buildAgeAwareCommentary({
  faceA,
  faceB,
  percentage,
  distance,
  features,
}) {
  const ageA = faceA.age;
  const ageB = faceB.age;
  const avgAge = Math.round((ageA + ageB) / 2);
  const ageDiff = Math.abs(ageA - ageB);
  const isSameGender = faceA.gender === faceB.gender;

  const stageA = getAgeStage(ageA);
  const stageB = getAgeStage(ageB);
  const usePolite = stageA.polite || stageB.polite || avgAge >= 38;
  const hasChild = stageA.key === 'child' || stageB.key === 'child';

  const labelA = getAgeAwareGenderLabel(faceA.gender, ageA);
  const labelB = getAgeAwareGenderLabel(faceB.gender, ageB);

  // Determine strongest and weakest feature among the 5 scanned steps
  const featureList = [
    { key: 'eyes', name: 'চোখ', score: features.eyes.score },
    { key: 'nose', name: 'নাক', score: features.nose.score },
    { key: 'hair', name: 'চুল', score: features.hair.score },
    { key: 'mouth', name: 'মুখ ও হাসি', score: features.mouth.score },
    { key: 'faceShape', name: 'ফেসের গড়ন', score: features.faceShape.score },
  ];
  const sortedFeatures = [...featureList].sort((a, b) => b.score - a.score);
  const topFeature = sortedFeatures[0];
  const lowFeature = sortedFeatures[sortedFeatures.length - 1];

  // 1. Dynamic Rank System with seamlessly blended Nano Banana art
  let rank;
  if (percentage >= 86) {
    rank = {
      tier: 'র‍্যাংক #১ • কিংবদন্তি স্তর',
      title: distance < 0.44 ? 'আয়না-যমজ কিংবদন্তি' : 'যমজ রহস্যের চ্যাম্পিয়ন',
      badge: 'S+ টিয়ার',
      art: './art/rank-legend.png',
      accent: '#236B48',
      bgTint: '#F2F8F4',
      borderTint: '#C2DFCE',
      tagline:
        ageDiff >= 8
          ? 'সময় বদলেছে, কিন্তু চেহারার আসল জাদু এক চুলও নড়েনি!'
          : 'আয়নার এপাশ আর ওপাশ—পার্থক্য ধরতে গোয়েন্দাও হিমশিম খাবে!',
    };
  } else if (percentage >= 68) {
    rank = {
      tier: 'র‍্যাংক #২ • রক্তের টান স্তর',
      title: ageDiff >= 18 ? 'প্রজন্মের কার্বন কপি' : 'গোপন ভাই-বোন ক্লাব',
      badge: 'A+ টিয়ার',
      art: './art/rank-sibling.png',
      accent: '#1F4E79',
      bgTint: '#F0F5FA',
      borderTint: '#C5D8EB',
      tagline:
        ageDiff >= 18
          ? 'বয়সের ব্যবধান থাকলেও চেহারার ছাপে বংশের সিলমোহর স্পষ্ট!'
          : 'একই চায়ের টেবিলে বসলে সবাই ধরেই নেবে—এরা নির্ঘাত আপন ভাই-বোন!',
    };
  } else if (percentage >= 46) {
    rank = {
      tier: 'র‍্যাংক #৩ • মহাজাগতিক স্তর',
      title: 'প্যারালাল ইউনিভার্স জুটি',
      badge: 'B+ টিয়ার',
      art: './art/rank-multiverse.png',
      accent: '#8B5E1A',
      bgTint: '#FBF6EC',
      borderTint: '#E5D3B3',
      tagline:
        'ভিন্ন মানুষ, কিন্তু কোনো এক সমান্তরাল জগতে নির্ঘাত একই স্টাইলের পার্টনার!',
    };
  } else {
    rank = {
      tier: 'র‍্যাংক #৪ • একক তারকা স্তর',
      title: 'দুই মেরুর ইউনিক তারকা',
      badge: 'U-টিয়ার',
      art: './art/rank-unique.png',
      accent: '#A33838',
      bgTint: '#FCF2F2',
      borderTint: '#EBC7C7',
      tagline:
        'সূর্য আর চাঁদের মতোই আলাদা—প্রত্যেকের নিজের নিজস্ব চমৎকার স্বকীয়তা আছে!',
    };
  }

  // 2. Verdict Type, Stamp, Headline, and Age-Matched Fun Note
  let verdictType = 'different';
  let stampText = 'সম্পূর্ণ আলাদা';
  let stampTone = 'red';
  let headline = '';
  let funNote = '';

  if (distance < 0.46) {
    verdictType = 'same_person';
    stampText = 'একই মানুষ!';
    stampTone = 'green';

    if (ageDiff >= 8) {
      headline = 'সময়ের ব্যবধানেও একদম নিশ্চিত—একই মানুষ!';
      funNote = usePolite
        ? `দুটি ছবিতেই একই ${labelA}কে শনাক্ত করা গেছে। আনুমানিক ${toBnNumber(ageDiff)} বছরের সময়ের ব্যবধান থাকা সত্ত্বেও ${topFeature.name}-এর গড়নে (${toBnNumber(topFeature.score)}%) ও সামগ্রিক চেহারায় (${toBnNumber(percentage)}%) অসাধারণ মিল অটুট রয়েছে—সময়ের সাথে ব্যক্তিত্ব আরও উজ্জ্বল হয়েছে!`
        : `দারুণ টাইম-মেশিন মোমেন্ট! দুটি ছবিতেই একই মানুষ, মাঝখানে প্রায় ${toBnNumber(ageDiff)} বছরের ব্যবধান! চুল-লুক বদলালেও ${topFeature.name} (${toBnNumber(topFeature.score)}%) আর মুখের আসল ছাঁচ একদম ধরিয়ে দিয়েছে—মিল ${toBnNumber(percentage)}%!`;
    } else if (hasChild) {
      headline = 'একদম মিষ্টি মিল—দুটি ছবিই একই ছোট্ট সোনামণির!';
      funNote = `দুটি ছবিতেই একই ${labelA} (আনুমানিক ${toBnNumber(avgAge)} বছর)! হাসি বা পোজ আলাদা হলেও ${topFeature.name}-এর গড়নে ${toBnNumber(topFeature.score)}% এবং পুরো চেহারায় ${toBnNumber(percentage)}% নিখুঁত মিল ধরা পড়েছে। একদম আদুরে দুটি ছবি!`;
    } else if (usePolite) {
      headline = 'নিশ্চিতভাবেই দুটি ছবি একই ব্যক্তির!';
      funNote = `উভয় ছবিতেই একই ${labelA} (আনুমানিক ${toBnNumber(avgAge)} বছর) শনাক্ত হয়েছেন। আলো বা অ্যাঙ্গেলের পার্থক্য থাকলেও ${topFeature.name} (${toBnNumber(topFeature.score)}%) এবং মুখের জ্যামিতিক রেখায় ${toBnNumber(percentage)}% চমৎকার মিল রয়েছে—খুবই পরিচ্ছন্ন ও ব্যক্তিত্বপূর্ণ উপস্থিতি!`;
    } else {
      headline = 'একদম নিশ্চিত—দুটি ছবিই একই মানুষের!';
      funNote =
        faceA.gender === 'male'
          ? `দুটি ছবিতেই একই ${labelA} (~${toBnNumber(avgAge)} বছর)! চুলের স্টাইল বা ক্যামেরার অ্যাঙ্গেল যতই বদলাও, ${topFeature.name} (${toBnNumber(topFeature.score)}%) আর মুখের গড়ন বলে দিচ্ছে মিল ${toBnNumber(percentage)}%। নিজেকেই নিজে আয়নায় চ্যালেঞ্জ করছ নাকি?`
          : `দুটি ছবিতেই একই ${labelA} (~${toBnNumber(avgAge)} বছর)! সাজগোজ বা আলো আলাদা হলেও ${topFeature.name} (${toBnNumber(topFeature.score)}%) আর আসল গড়নে মিল ${toBnNumber(percentage)}%। একদম আয়নার সামনে দাঁড়িয়ে তোলা ছবির মতোই নিখুঁত!`;
    }
  } else if (distance < 0.57 && isSameGender) {
    verdictType = 'likely_same';
    stampText = 'প্রায় একই মুখ!';
    stampTone = 'green';

    if (ageDiff >= 18) {
      headline = 'বয়সের ব্যবধান বড়, তবু চেহারায় অবিশ্বাস্য বংশগত মিল!';
      funNote = `একজনের আনুমানিক বয়স ${toBnNumber(ageA)} বছর (${labelA}) আর আরেকজনের ${toBnNumber(ageB)} বছর (${labelB})। প্রায় ${toBnNumber(ageDiff)} বছরের প্রজন্ম-ব্যবধান থাকলেও ${topFeature.name}-এ ${toBnNumber(topFeature.score)}% আর সামগ্রিকভাবে ${toBnNumber(percentage)}% দারুণ মিল—একদম পরিবারের আপনজন বা প্রজন্মের প্রতিচ্ছবি!`;
    } else if (usePolite) {
      headline = 'অসাধারণ সাদৃশ্য—হয় একই ব্যক্তি, নয়তো খুব কাছের আপনজন!';
      funNote = `উভয় ছবিতেই ${labelA} (~${toBnNumber(ageA)} ও ~${toBnNumber(ageB)} বছর) শনাক্ত হয়েছেন এবং চেহারায় ${toBnNumber(percentage)}% শক্তিশালী মিল রয়েছে। বিশেষ করে ${topFeature.name}-এর গড়নে (${toBnNumber(topFeature.score)}%) অদ্ভুত সাদৃশ্য—আলো-বয়সের তফাতে একই মানুষ, অথবা খুব ঘনিষ্ঠ আত্মীয়!`;
    } else {
      headline = 'খুব সম্ভবত একই মানুষ, নয়তো হারিয়ে যাওয়া যমজ!';
      funNote = `বয়স (~${toBnNumber(ageA)} আর ~${toBnNumber(ageB)} বছর) আর চেহারার গড়ন দুটোই দারুণ কাছাকাছি (${toBnNumber(percentage)}%)! বিশেষ করে ${topFeature.name}-এ ${toBnNumber(topFeature.score)}% মিল দেখে মনে হচ্ছে—আলাদা মানুষ হলে তোমরা নির্ঘাত ছোটবেলায় মেলায় হারিয়ে যাওয়া যমজ!`;
    }
  } else if (distance < 0.67) {
    verdictType = 'similar_different';
    stampText = 'আলাদা, তবু মিল!';
    stampTone = 'accent';

    if (ageDiff >= 18) {
      headline = 'দুই প্রজন্মের মানুষ, তবু মুখের আদলে মিষ্টি মিল!';
      funNote = `১ম ছবিতে ${labelA} (~${toBnNumber(ageA)} বছর) এবং ২য় ছবিতে ${labelB} (~${toBnNumber(ageB)} বছর)। বয়সের পার্থক্য প্রায় ${toBnNumber(ageDiff)} বছর হলেও ${topFeature.name}-এর গড়নে (${toBnNumber(topFeature.score)}%) সুন্দর পারিবারিক বা বংশগত সাদৃশ্য (${toBnNumber(percentage)}%) চোখে পড়ে।`;
    } else if (hasChild) {
      headline = 'আলাদা দুজন, তবে মিষ্টি একটা চেহারার মিল আছে!';
      funNote = `১ম ছবিতে ${labelA} (~${toBnNumber(ageA)} বছর) আর ২য় ছবিতে ${labelB} (~${toBnNumber(ageB)} বছর)। দুজন আলাদা হলেও ${topFeature.name}-এ ${toBnNumber(topFeature.score)}% এবং মোট ${toBnNumber(percentage)}% চমৎকার মিল পাওয়া গেছে!`;
    } else if (!isSameGender) {
      headline = 'দুজন আলাদা মানুষ, তবে মুখের আদলে চমৎকার মিল!';
      funNote = usePolite
        ? `১ম ছবিতে ${labelA} (~${toBnNumber(ageA)} বছর) এবং ২য় ছবিতে ${labelB} (~${toBnNumber(ageB)} বছর)। আলাদা মানুষ হয়েও ${topFeature.name} (${toBnNumber(topFeature.score)}%) ও সামগ্রিক গড়নে ${toBnNumber(percentage)}% সুন্দর সাদৃশ্য রয়েছে—বেশ মানানসই পারিবারিক বা যুগল মিল!`
        : `একজন ${labelA} (~${toBnNumber(ageA)} বছর) আর একজন ${labelB} (~${toBnNumber(ageB)} বছর)। আলাদা মানুষ হয়েও ${topFeature.name}-এ ${toBnNumber(topFeature.score)}% আর মোট ${toBnNumber(percentage)}% মিল—ভাই-বোন হোক বা মানানসই জুটি, ফ্রেমে একসাথে দারুণ মানাবে!`;
    } else {
      headline = 'দুজন আলাদা মানুষ, তবে চেহারায় মজার সাদৃশ্য আছে!';
      funNote = usePolite
        ? `উভয়েই আলাদা ব্যক্তি (~${toBnNumber(ageA)} ও ~${toBnNumber(ageB)} বছর), তবে ${topFeature.name}-এর গড়নে (${toBnNumber(topFeature.score)}%) ও সামগ্রিক চেহারায় ${toBnNumber(percentage)}% সুন্দর মিল রয়েছে। একসাথে ছবি তুললে অনেকেই আপনজন ভাবতে পারেন।`
        : `দুজন আলাদা মানুষ (~${toBnNumber(ageA)} আর ~${toBnNumber(ageB)} বছর), কিন্তু ${topFeature.name}-এ ${toBnNumber(topFeature.score)}% আর মোট ${toBnNumber(percentage)}% মিল আছে! পাশাপাশি দাঁড়ালে বন্ধুরা নির্ঘাত কাজিন বলে ভুল করবে!`;
    }
  } else {
    verdictType = 'different';
    stampText = 'সম্পূর্ণ আলাদা';
    stampTone = 'red';
    headline = 'দুজন সম্পূর্ণ আলাদা মানুষ—নিজস্ব স্টাইলে অনন্য!';

    if (usePolite) {
      funNote = `১ম ছবিতে ${labelA} (~${toBnNumber(ageA)} বছর) এবং ২য় ছবিতে ${labelB} (~${toBnNumber(ageB)} বছর)। দুজনের চেহারার গড়ন সম্পূর্ণ ভিন্ন (মিল ${toBnNumber(percentage)}%), শুধু ${topFeature.name}-এ কিছুটা (${toBnNumber(topFeature.score)}%) হালকা মিল রয়েছে। দুজনেরই নিজস্ব স্বতন্ত্র ব্যক্তিত্ব স্পষ্ট।`;
    } else if (hasChild) {
      funNote = `১ম ছবিতে ${labelA} (~${toBnNumber(ageA)} বছর) আর ২য় ছবিতে ${labelB} (~${toBnNumber(ageB)} বছর)। দুজনের চেহারা একদমই আলাদা (মিল ${toBnNumber(percentage)}%), তবে ${topFeature.name}-এ ${toBnNumber(topFeature.score)}% একটুখানি মিষ্টি সাদৃশ্য ধরা পড়েছে!`;
    } else {
      funNote = `১ম ছবিতে ${labelA} (~${toBnNumber(ageA)} বছর) আর ২য় ছবিতে ${labelB} (~${toBnNumber(ageB)} বছর)। চেহারার গড়ন একদম দুই মেরুর (মিল ${toBnNumber(percentage)}%), যদিও ${topFeature.name}-এ ${toBnNumber(topFeature.score)}% হালকা মিল আছে। ভিন্ন স্টাইলের মানুষেই তো আড্ডা সবচেয়ে জমে!`;
    }
  }

  // 3. Three Fun-Fact Cards (each paired with a Nano Banana watercolor illustration)
  const ageInsightText =
    ageDiff <= 2
      ? `দুই ছবির বয়স প্রায় সমান (~${toBnNumber(ageA)} ও ~${toBnNumber(ageB)} বছর)—একই প্রজন্মের (${stageA.label}) দারুণ জুটি!`
      : ageDiff <= 9
      ? `বয়সের ব্যবধান মাত্র ~${toBnNumber(ageDiff)} বছর (~${toBnNumber(ageA)} বনাম ~${toBnNumber(ageB)} বছর)। ${verdictType === 'same_person' ? 'সময়ের সাথে চমৎকার গ্লো-আপ হয়েছে!' : 'বড়-ছোট ভাই-বোন বা সিনিয়র-জুনিয়র ভাইব!'}`
      : `বয়সের ব্যবধান ~${toBnNumber(ageDiff)} বছর (${stageA.label} বনাম ${stageB.label})। ${verdictType === 'same_person' ? 'পুরোনো আর নতুন সময়ের অসাধারণ টাইম-ক্যাপসুল!' : 'দুই আলাদা প্রজন্মের দারুণ মুখোমুখি তুলনা!'}`;

  const sameMood = faceA.expression.key === faceB.expression.key;
  const vibeScore = Math.min(
    99,
    Math.max(
      42,
      Math.round(percentage * 0.65 + (sameMood ? 26 : 12) + (features.mouth.score * 0.15))
    )
  );
  const vibeText = sameMood
    ? `দুজনই একই মেজাজে (${faceA.expression.label})! ফেস শেপ: ${faceA.faceShape.label} ও ${faceB.faceShape.label}। একসাথে ফটো-ভাইব স্কোর ${toBnNumber(vibeScore)}%।`
    : `১ম ছবিতে "${faceA.expression.label}" আর ২য় ছবিতে "${faceB.expression.label}"—দুই মেজাজের দারুণ কনট্রাস্ট! একসাথে আড্ডা-ভাইব ${toBnNumber(vibeScore)}%।`;

  const doubleRoleScore = Math.min(99, Math.max(12, Math.round(percentage * 0.92 + topFeature.score * 0.1)));
  const detectiveText = `সবচেয়ে বেশি মিলেছে ${topFeature.name} (${toBnNumber(topFeature.score)}%), আর সবচেয়ে আলাদা ${lowFeature.name} (${toBnNumber(lowFeature.score)}%)। সিনেমায় ডাবল-রোল পাস করার সম্ভাবনা ${toBnNumber(doubleRoleScore)}%!`;

  const funFacts = [
    {
      id: 'detective',
      title: 'মুখ-গোয়েন্দা রিপোর্ট',
      highlight: `সেরা মিল: ${topFeature.name} (${toBnNumber(topFeature.score)}%)`,
      text: detectiveText,
      art: './art/fact-detective.png',
    },
    {
      id: 'hourglass',
      title: 'বয়স ও সময়ের বালুঘড়ি',
      highlight: `বয়সের ব্যবধান: ~${toBnNumber(ageDiff)} বছর`,
      text: ageInsightText,
      art: './art/fact-hourglass.png',
    },
    {
      id: 'vibe',
      title: 'অভিব্যক্তি ও ভাইব মিটার',
      highlight: `ভাইব স্কোর: ${toBnNumber(vibeScore)}%`,
      text: vibeText,
      art: './art/fact-vibe.png',
    },
  ];

  const genderSummary = isSameGender
    ? `১ম ছবি: ${labelA} (~${toBnNumber(ageA)} ব.) • ২য় ছবি: ${labelB} (~${toBnNumber(ageB)} ব.)`
    : `১ম ছবি: ${labelA} (~${toBnNumber(ageA)} ব.) • ২য় ছবি: ${labelB} (~${toBnNumber(ageB)} ব.)`;

  return {
    verdictType,
    stampText,
    stampTone,
    headline,
    funNote,
    genderSummary,
    isSameGender,
    ageDiff,
    labelA,
    labelB,
    stageA,
    stageB,
    rank,
    funFacts,
    topFeature,
    lowFeature,
    vibeScore,
  };
}
