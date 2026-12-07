import React, { useEffect, useRef, useState } from 'react';
import PolaroidUploader from './components/PolaroidUploader';
import FeatureScanStudio from './components/FeatureScanStudio';
import ResultPaperNote from './components/ResultPaperNote';
import {
  HandUnderlineSvg,
  NotebookPenIcon,
  ScanFaceIcon,
  ShieldPrivacyIcon,
} from './components/Icons';
import {
  analyzeSinglePhoto,
  compareTwoFaces,
  loadFaceModels,
  nextFrame,
} from './utils/faceAnalyzer';
import { downloadPaperReportCard } from './utils/exportCard';
import { toBnNumber } from './utils/bnFormat';

const RANK_PREVIEW_TIERS = [
  {
    range: '৮৬%–৯৯%',
    title: 'আয়না-যমজ কিংবদন্তি',
    badge: 'S+ টিয়ার',
    art: './art/rank-legend.png',
    desc: 'হুবহু একই মানুষ বা অবিশ্বাস্য যমজ!',
  },
  {
    range: '৬৮%–৮৫%',
    title: 'গোপন ভাই-বোন ক্লাব',
    badge: 'A+ টিয়ার',
    art: './art/rank-sibling.png',
    desc: 'রক্তের টান বা প্রজন্মের দারুণ ছাপ!',
  },
  {
    range: '৪৬%–৬৭%',
    title: 'প্যারালাল ইউনিভার্স',
    badge: 'B+ টিয়ার',
    art: './art/rank-multiverse.png',
    desc: 'আলাদা মানুষ, তবু মুখের আদলে মজার মিল!',
  },
  {
    range: '৫%–৪৫%',
    title: 'দুই মেরুর তারকা',
    badge: 'U-টিয়ার',
    art: './art/rank-unique.png',
    desc: 'সূর্য আর চাঁদের মতোই একদম ইউনিক!',
  },
];

export default function App() {
  const [photoA, setPhotoA] = useState(null);
  const [photoB, setPhotoB] = useState(null);
  const [faceA, setFaceA] = useState(null);
  const [faceB, setFaceB] = useState(null);
  const [result, setResult] = useState(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  // 5-step live visual scan state (Eyes -> Nose -> Hair -> Mouth -> Face Shape)
  const [pendingComparison, setPendingComparison] = useState(null);
  const [liveStepIndex, setLiveStepIndex] = useState(-1);
  const scanTimerRef = useRef(null);
  const scanSectionRef = useRef(null);

  const clearScanTimer = () => {
    if (scanTimerRef.current) {
      clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearScanTimer();
  }, []);

  // Smooth step-by-step live feature scanner progression
  useEffect(() => {
    if (!pendingComparison || liveStepIndex < 0) return;

    const totalSteps = pendingComparison.featureOrder.length;
    if (liveStepIndex >= totalSteps) {
      setResult(pendingComparison);
      setPendingComparison(null);
      setLiveStepIndex(-1);
      setIsAnalyzing(false);
      return;
    }

    const stepNames = [
      'ধাপ ১/৫: দুটি চোখের সাইড-বাই-সাইড বিশ্লেষণ...',
      'ধাপ ২/৫: নাকের জ্যামিতি ও গড়ন মাপা হচ্ছে...',
      'ধাপ ৩/৫: চুলের রঙ ও ধরন যাচাই চলছে...',
      'ধাপ ৪/৫: মুখ ও ঠোঁটের হাসি আলাদা করে দেখা হচ্ছে...',
      'ধাপ ৫/৫: ফেস ও চোয়ালের মূল গড়ন মিলিয়ে দেখা হচ্ছে...',
    ];
    setStatusText(stepNames[liveStepIndex] || 'চূড়ান্ত রিপোর্ট তৈরি হচ্ছে...');
    setProgress(Math.min(99, 80 + (liveStepIndex + 1) * 4));

    clearScanTimer();
    scanTimerRef.current = setTimeout(() => {
      setLiveStepIndex((prev) => prev + 1);
    }, 1050);

    return () => clearScanTimer();
  }, [pendingComparison, liveStepIndex]);

  const handleSkipLiveScan = () => {
    clearScanTimer();
    if (pendingComparison) {
      setResult(pendingComparison);
      setPendingComparison(null);
      setLiveStepIndex(-1);
      setIsAnalyzing(false);
      setProgress(100);
    }
  };

  const handleSelectA = (src) => {
    clearScanTimer();
    setPhotoA(src);
    setFaceA(null);
    setResult(null);
    setPendingComparison(null);
    setLiveStepIndex(-1);
    setErrorMsg('');
  };

  const handleSelectB = (src) => {
    clearScanTimer();
    setPhotoB(src);
    setFaceB(null);
    setResult(null);
    setPendingComparison(null);
    setLiveStepIndex(-1);
    setErrorMsg('');
  };

  const handleAnalyze = async () => {
    if (!photoA || !photoB) {
      setErrorMsg('অনুগ্রহ করে আগে দুটি ছবিই আপলোড করুন।');
      return;
    }

    clearScanTimer();
    setErrorMsg('');
    setResult(null);
    setPendingComparison(null);
    setLiveStepIndex(-1);
    setIsAnalyzing(true);
    setProgress(8);

    try {
      await loadFaceModels((pct, msg) => {
        setProgress(Math.min(52, Math.round(pct * 0.52)));
        setStatusText(msg);
      });

      setProgress(62);
      setStatusText('১ম ছবির মুখ, বয়স ও ৫টি অংশ আলাদা করা হচ্ছে...');
      await nextFrame();
      const resA = await analyzeSinglePhoto(photoA);
      setFaceA(resA);

      setProgress(74);
      setStatusText('২য় ছবির মুখ, বয়স ও ৫টি অংশ আলাদা করা হচ্ছে...');
      await nextFrame();
      const resB = await analyzeSinglePhoto(photoB);
      setFaceB(resB);

      if (!resA.found || !resB.found) {
        const missing =
          !resA.found && !resB.found
            ? 'কোনো ছবিতেই স্পষ্ট মুখ খুঁজে পাওয়া যায়নি।'
            : !resA.found
            ? '১ম ছবিতে স্পষ্ট মুখ খুঁজে পাওয়া যায়নি।'
            : '২য় ছবিতে স্পষ্ট মুখ খুঁজে পাওয়া যায়নি।';
        setErrorMsg(`${missing} দয়া করে পরিষ্কার ও সামনাসামনি তোলা ছবি দিন।`);
        setIsAnalyzing(false);
        setProgress(0);
        return;
      }

      const comparison = compareTwoFaces(resA, resB);
      setPendingComparison(comparison);
      setLiveStepIndex(0);

      // Smoothly scroll live 5-step scanner into view
      requestAnimationFrame(() => {
        scanSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    } catch (err) {
      setErrorMsg(
        err?.message || 'বিশ্লেষণ করার সময় সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
      setIsAnalyzing(false);
      setProgress(0);
    }
  };

  const handleReset = () => {
    clearScanTimer();
    setPhotoA(null);
    setPhotoB(null);
    setFaceA(null);
    setFaceB(null);
    setResult(null);
    setPendingComparison(null);
    setLiveStepIndex(-1);
    setIsAnalyzing(false);
    setErrorMsg('');
    setProgress(0);
    setStatusText('');
  };

  const handleDownload = async () => {
    if (!photoA || !photoB || !faceA || !faceB || !result) return;
    await downloadPaperReportCard({ photoA, photoB, faceA, faceB, result });
  };

  return (
    <div className="min-h-screen py-6 px-3 sm:py-10 sm:px-6 flex flex-col items-center">
      {/* Main Notebook Paper Sheet */}
      <main className="animate-paper-unfold notebook-sheet relative w-full max-w-4xl border border-[#DDD5C7] shadow-paper pl-5 pr-5 sm:pl-20 sm:pr-10 py-8 sm:py-11">
        {/* Notebook Spiral Binder Holes (Desktop) */}
        <div className="hidden sm:flex flex-col justify-between absolute left-4 top-12 bottom-12 pointer-events-none">
          {Array.from({ length: 12 }).map((_, idx) => (
            <span
              key={idx}
              className="w-4 h-4 rounded-full bg-[#EAE5DA] border border-[#CFC7B7] shadow-inner"
            />
          ))}
        </div>

        {/* Header Section with Seamlessly Blended Nano Banana Studio Illustration */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-6 border-b border-[#E5DFD3]">
          <div className="flex-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F4E79] bg-[#EEF4FA] border border-[#C5D8EB] px-2.5 py-1 mb-3">
              <NotebookPenIcon className="w-3.5 h-3.5" />
              <span>কাগজের নোট ২.০ • ৫-ধাপ মুখ-বিশ্লেষণ স্টুডিও</span>
            </div>
            <h1 className="font-serifBn text-3xl sm:text-4xl font-bold text-[#22211E] tracking-tight">
              মুখমিল — কে কতটা মিল?
            </h1>
            <HandUnderlineSvg className="w-44 h-3 mt-1" />
            <p className="mt-2.5 text-sm sm:text-base text-[#5C564D] max-w-xl leading-relaxed">
              দুটি ছবি পিন করে দিন। চোখ (দুইটা সাইড-বাই-সাইড), নাক, চুল, মুখ ও ফেসের গড়ন আলাদা
              করে স্ক্যান করে — সঠিক বয়স অনুযায়ী মজার র‍্যাংক ও গোয়েন্দা রিপোর্ট লিখে দেবে কাগজের
              নোটে।
            </p>

            <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#5B554C] bg-[#F7F3E9] border border-[#E2DACB] px-3 py-1.5">
              <ShieldPrivacyIcon className="w-3.5 h-3.5 text-[#236B48]" />
              <span>১০০% প্রাইভেট • সব হিসাব আপনার ব্রাউজারেই হয়</span>
            </div>
          </div>

          {/* Blended Fountain Pen & Polaroids Art */}
          <div className="hidden sm:flex shrink-0 w-32 h-32 md:w-36 md:h-36 items-center justify-center">
            <img
              src="./art/hero-studio.png"
              alt="মুখমিল স্টুডিও ইলাস্ট্রেশন"
              className="paper-art-blend animate-gentle-float w-full h-full object-contain"
              decoding="async"
            />
          </div>
        </header>

        {/* Two Polaroid Photo Uploaders */}
        <section className="mt-9 grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-6 items-start justify-items-center">
          <PolaroidUploader
            label="১ম ছবি"
            slotNumber={1}
            photoSrc={photoA}
            analysis={faceA}
            isScanning={isAnalyzing && liveStepIndex < 0}
            tiltClass="-rotate-1"
            onSelectFile={handleSelectA}
            onClear={() => {
              handleSelectA(null);
            }}
          />

          <PolaroidUploader
            label="২য় ছবি"
            slotNumber={2}
            photoSrc={photoB}
            analysis={faceB}
            isScanning={isAnalyzing && liveStepIndex < 0}
            tiltClass="rotate-1"
            onSelectFile={handleSelectB}
            onClear={() => {
              handleSelectB(null);
            }}
          />
        </section>

        {/* Action Button & Progress Paper Bar */}
        <section className="mt-10 flex flex-col items-center">
          <button
            type="button"
            disabled={!photoA || !photoB || isAnalyzing}
            onClick={handleAnalyze}
            className={`inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-base font-semibold transition-colors border ${
              !photoA || !photoB || isAnalyzing
                ? 'bg-[#EAE4D7] text-[#8A8377] border-[#D6CEBE] cursor-not-allowed'
                : 'bg-[#22211E] hover:bg-[#1F4E79] text-[#FFFEFA] border-[#22211E] shadow-md'
            }`}
          >
            <ScanFaceIcon className="w-5 h-5" />
            <span>
              {isAnalyzing ? '৫-ধাপ চেহারা স্ক্যান চলছে...' : 'মিল ও পরিচয় যাচাই করুন'}
            </span>
          </button>

          {/* Model loading / scanning progress */}
          {isAnalyzing && (
            <div className="w-full max-w-md mt-5 bg-[#F8F4EA] border border-[#DDD4C2] p-3.5">
              <div className="flex items-center justify-between text-xs font-medium text-[#4A463F] mb-2">
                <span>{statusText}</span>
                <span>{toBnNumber(progress)}%</span>
              </div>
              <div className="w-full h-2 bg-[#E6DEC9] overflow-hidden">
                <div
                  className="h-full bg-[#1F4E79] transition-transform duration-300 origin-left"
                  style={{ transform: `scaleX(${progress / 100})` }}
                />
              </div>
            </div>
          )}

          {/* Error Notice Paper */}
          {errorMsg && (
            <div className="w-full max-w-lg mt-5 bg-[#FDF2F2] border border-[#E8BABA] text-[#9E2A2A] px-4 py-3 text-sm font-medium text-center">
              {errorMsg}
            </div>
          )}
        </section>

        {/* Live 5-Step Feature Scanner Stage */}
        <div ref={scanSectionRef}>
          {pendingComparison && liveStepIndex >= 0 && (
            <FeatureScanStudio
              features={pendingComparison.features}
              featureOrder={pendingComparison.featureOrder}
              mode="live"
              activeStepIndex={liveStepIndex}
              onSkipLive={handleSkipLiveScan}
            />
          )}
        </div>

        {/* Result Paper Note Card */}
        <ResultPaperNote
          result={result}
          faceA={faceA}
          faceB={faceB}
          onDownloadCard={handleDownload}
          onReset={handleReset}
        />

        {/* Rank Showcase Strip (Visible before result so users see the blended Nano Banana Rank Art) */}
        {!result && !pendingComparison && (
          <section className="mt-11 pt-6 border-t border-dashed border-[#DDD4C2]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
              <div>
                <h2 className="font-serifBn text-lg sm:text-xl font-bold text-[#22211E]">
                  মজার র‍্যাংক তালিকা — কোন স্কোরে কী খেতাব?
                </h2>
                <p className="text-xs sm:text-sm text-[#645F57]">
                  বিশ্লেষণের পর চোখ, নাক, চুল, মুখ ও ফেসের স্কোর মিলিয়ে নিচের যেকোনো একটি র‍্যাংক পাবেন
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {RANK_PREVIEW_TIERS.map((tier) => (
                <div
                  key={tier.title}
                  className="bg-[#FCF9F0]/90 border border-[#E4DCCB] p-3.5 flex flex-col items-center text-center"
                >
                  <div className="w-20 h-20 flex items-center justify-center mb-1.5">
                    <img
                      src={tier.art}
                      alt={tier.title}
                      className="paper-art-blend w-full h-full object-contain"
                      decoding="async"
                    />
                  </div>
                  <span className="text-[10px] font-bold text-[#1F4E79] bg-[#EEF4FA] border border-[#C5D8EB] px-2 py-0.5">
                    {tier.range} • {tier.badge}
                  </span>
                  <h3 className="font-serifBn text-sm font-bold text-[#22211E] mt-1.5">
                    {tier.title}
                  </h3>
                  <p className="text-[11px] text-[#645F57] mt-1 leading-snug">
                    {tier.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Footer */}
        <footer className="mt-12 pt-5 border-t border-[#E5DFD3] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#7B746A]">
          <p className="font-serifBn">
            মুখমিল ২.০ — কাগজের নোট সংস্করণ • React + 68-Landmark Client AI
          </p>
          <p>কোনো ছবি সার্ভারে আপলোড হয় না; সব বিশ্লেষণ আপনার ডিভাইসেই সম্পন্ন হয়।</p>
        </footer>
      </main>
    </div>
  );
}
