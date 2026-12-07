import React, { useState } from 'react';
import { toBnNumber } from '../utils/bnFormat';

const STEP_BADGES = {
  eyes: { tag: 'ধাপ ১ • দুইটা সাইড বাই সাইড', aspect: 'aspect-[2.2/1]' },
  nose: { tag: 'ধাপ ২ • নাকের জ্যামিতি', aspect: 'aspect-square max-w-[190px]' },
  hair: { tag: 'ধাপ ৩ • চুলের স্টাইল ও রঙ', aspect: 'aspect-[1.8/1]' },
  mouth: { tag: 'ধাপ ৪ • মুখ ও হাসি (আলাদা)', aspect: 'aspect-[2/1]' },
  faceShape: { tag: 'ধাপ ৫ • ফেস ও চোয়াল (আলাদা)', aspect: 'aspect-[11/12] max-w-[200px]' },
};

function ScorePill({ score }) {
  const tone =
    score >= 80
      ? 'bg-[#EAF5EE] text-[#236B48] border-[#BCE0CA]'
      : score >= 58
      ? 'bg-[#EEF4FA] text-[#1F4E79] border-[#C5D8EB]'
      : 'bg-[#FCF0F0] text-[#A33838] border-[#EBC6C6]';

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-xs font-bold border ${tone}`}>
      মিল {toBnNumber(score)}%
    </span>
  );
}

function SideBySideFeatureCard({ feature, isScanning = false }) {
  const meta = STEP_BADGES[feature.id] || { tag: '', aspect: 'aspect-[2/1]' };

  return (
    <div key={feature.id} className="animate-step-reveal bg-[#FFFEFA] border border-[#DDD4C2] p-4 sm:p-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dashed border-[#E5DFD3]">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#1F4E79]">
            {meta.tag}
          </span>
          <h3 className="font-serifBn text-lg sm:text-xl font-bold text-[#22211E] leading-snug">
            {feature.title}
          </h3>
        </div>
        <ScorePill score={feature.score} />
      </div>

      {/* Side-by-side real cropped regions */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-5 items-center justify-items-center">
        {/* Photo 1 Crop */}
        <div className="w-full flex flex-col items-center">
          <div
            className={`relative w-full ${meta.aspect} bg-[#F5F1E6] border border-[#D8CEBC] overflow-hidden shadow-sm`}
          >
            <img
              src={feature.cropA}
              alt={`১ম ছবির ${feature.shortTitle}`}
              className="w-full h-full object-cover"
              decoding="async"
            />
            {isScanning && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="animate-feature-beam absolute inset-x-0 bg-gradient-to-b from-transparent via-[#1F4E79]/65 to-transparent" />
              </div>
            )}
            <span className="absolute top-1.5 left-1.5 bg-[#FFFEFA]/92 border border-[#DDD4C2] px-1.5 py-0.5 text-[10px] font-bold text-[#22211E]">
              ১ম ছবি
            </span>
          </div>
          <span className="mt-1.5 text-xs text-[#645F57] font-medium text-center">
            {feature.metaA}
          </span>
        </div>

        {/* Photo 2 Crop */}
        <div className="w-full flex flex-col items-center">
          <div
            className={`relative w-full ${meta.aspect} bg-[#F5F1E6] border border-[#D8CEBC] overflow-hidden shadow-sm`}
          >
            <img
              src={feature.cropB}
              alt={`২য় ছবির ${feature.shortTitle}`}
              className="w-full h-full object-cover"
              decoding="async"
            />
            {isScanning && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div
                  className="animate-feature-beam absolute inset-x-0 bg-gradient-to-b from-transparent via-[#236B48]/65 to-transparent"
                  style={{ animationDelay: '0.18s' }}
                />
              </div>
            )}
            <span className="absolute top-1.5 left-1.5 bg-[#FFFEFA]/92 border border-[#DDD4C2] px-1.5 py-0.5 text-[10px] font-bold text-[#22211E]">
              ২য় ছবি
            </span>
          </div>
          <span className="mt-1.5 text-xs text-[#645F57] font-medium text-center">
            {feature.metaB}
          </span>
        </div>
      </div>

      {/* Micro Score Bar & Note */}
      <div className="mt-4">
        <div className="w-full h-1.5 bg-[#EAE3D5] overflow-hidden">
          <div
            className="h-full transition-transform duration-500 origin-left"
            style={{
              backgroundColor:
                feature.score >= 80
                  ? '#236B48'
                  : feature.score >= 58
                  ? '#1F4E79'
                  : '#A33838',
              transform: `scaleX(${feature.score / 100})`,
            }}
          />
        </div>
        <p className="mt-2.5 text-xs sm:text-sm text-[#4A463F] leading-relaxed">
          {feature.note}
        </p>
      </div>
    </div>
  );
}

/**
 * Multi-step visual scanner for both live scanning and interactive post-scan review.
 * Steps: 1. চোখ (দুইটা সাইড বাই সাইড), 2. নাক, 3. চুল, 4. মুখ (আলাদা), 5. ফেস (আলাদা)
 */
export default function FeatureScanStudio({
  features,
  featureOrder = ['eyes', 'nose', 'hair', 'mouth', 'faceShape'],
  mode = 'live', // 'live' | 'review'
  activeStepIndex = 0,
  onSkipLive,
}) {
  const [selectedKey, setSelectedKey] = useState('eyes');
  const [showAllGrid, setShowAllGrid] = useState(false);

  if (!features) return null;

  if (mode === 'live') {
    const safeIdx = Math.min(featureOrder.length - 1, Math.max(0, activeStepIndex));
    const currentKey = featureOrder[safeIdx];
    const currentFeature = features[currentKey];

    return (
      <section className="animate-paper-unfold w-full mt-8 bg-[#FCF9F0] border border-[#D8CEBC] shadow-sticky p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <p className="text-xs font-semibold text-[#1F4E79]">
              ধাপে ধাপে মুখ-বিশ্লেষণ চলছে ({toBnNumber(safeIdx + 1)}/{toBnNumber(featureOrder.length)})
            </p>
            <h2 className="font-serifBn text-lg sm:text-xl font-bold text-[#22211E]">
              অঙ্গভিত্তিক লাইভ স্ক্যান স্টুডিও
            </h2>
          </div>

          {onSkipLive && (
            <button
              type="button"
              onClick={onSkipLive}
              className="text-xs font-semibold text-[#5B554C] hover:text-[#1F4E79] bg-[#FFFEFA] border border-[#DDD4C2] px-3 py-1.5 transition-colors"
            >
              সরাসরি ফলাফল দেখুন →
            </button>
          )}
        </div>

        {/* 5-step indicator strip */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2 mb-4">
          {featureOrder.map((key, idx) => {
            const item = features[key];
            const isDone = idx < safeIdx;
            const isActive = idx === safeIdx;
            return (
              <div
                key={key}
                className={`px-2 py-1.5 text-center border text-[11px] sm:text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#1F4E79] text-[#FFFEFA] border-[#1F4E79]'
                    : isDone
                    ? 'bg-[#EAF5EE] text-[#236B48] border-[#BCE0CA]'
                    : 'bg-[#F5F1E6] text-[#8A8377] border-[#E2DACB]'
                }`}
              >
                <span className="block truncate">
                  {toBnNumber(idx + 1)}. {item.shortTitle}
                </span>
              </div>
            );
          })}
        </div>

        <SideBySideFeatureCard feature={currentFeature} isScanning />
      </section>
    );
  }

  // Review mode inside ResultPaperNote
  const activeFeature = features[selectedKey] || features.eyes;

  return (
    <div className="mt-7">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="font-serifBn text-lg sm:text-xl font-bold text-[#22211E]">
            অঙ্গভিত্তিক স্ক্যান রিপোর্ট (চোখ • নাক • চুল • মুখ • ফেস)
          </h3>
          <p className="text-xs text-[#645F57]">
            যেকোনো অংশে ক্লিক করে দুটি ছবির আসল অংশ পাশাপাশি মিলিয়ে দেখুন
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAllGrid((prev) => !prev)}
          className="text-xs font-semibold px-3 py-1.5 bg-[#FFFEFA] hover:bg-[#F3EFE4] text-[#1F4E79] border border-[#D6CEBE] transition-colors"
        >
          {showAllGrid ? 'একটি করে দেখুন' : 'সব ৫টি ধাপ একসাথে দেখুন'}
        </button>
      </div>

      {!showAllGrid ? (
        <>
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2 mb-3">
            {featureOrder.map((key, idx) => {
              const item = features[key];
              const isSelected = key === selectedKey;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedKey(key)}
                  className={`px-1.5 py-2 text-center border transition-colors ${
                    isSelected
                      ? 'bg-[#22211E] text-[#FFFEFA] border-[#22211E]'
                      : 'bg-[#FFFEFA] hover:bg-[#F5F1E6] text-[#3A3731] border-[#DDD4C2]'
                  }`}
                >
                  <div className="text-[11px] sm:text-xs font-semibold truncate">
                    {toBnNumber(idx + 1)}. {item.shortTitle}
                  </div>
                  <div
                    className={`text-[10px] font-bold mt-0.5 ${
                      isSelected ? 'text-[#EFE6CC]' : 'text-[#1F4E79]'
                    }`}
                  >
                    {toBnNumber(item.score)}%
                  </div>
                </button>
              );
            })}
          </div>

          <SideBySideFeatureCard feature={activeFeature} isScanning={false} />
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {featureOrder.map((key) => (
            <SideBySideFeatureCard key={key} feature={features[key]} isScanning={false} />
          ))}
        </div>
      )}
    </div>
  );
}
