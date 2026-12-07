import React, { useState } from 'react';
import PolaroidUploader from './components/PolaroidUploader';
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
} from './utils/faceAnalyzer';
import { downloadPaperReportCard } from './utils/exportCard';
import { toBnNumber } from './utils/bnFormat';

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

  const handleSelectA = (src) => {
    setPhotoA(src);
    setFaceA(null);
    setResult(null);
    setErrorMsg('');
  };

  const handleSelectB = (src) => {
    setPhotoB(src);
    setFaceB(null);
    setResult(null);
    setErrorMsg('');
  };

  const handleAnalyze = async () => {
    if (!photoA || !photoB) {
      setErrorMsg('অনুগ্রহ করে আগে দুটি ছবিই আপলোড করুন।');
      return;
    }

    setErrorMsg('');
    setResult(null);
    setIsAnalyzing(true);
    setProgress(10);

    try {
      await loadFaceModels((pct, msg) => {
        setProgress(Math.min(70, Math.round(pct * 0.7)));
        setStatusText(msg);
      });

      setProgress(78);
      setStatusText('১ম ছবির মুখ ও অভিব্যক্তি বিশ্লেষণ করা হচ্ছে...');
      const resA = await analyzeSinglePhoto(photoA);
      setFaceA(resA);

      setProgress(90);
      setStatusText('২য় ছবির মুখ ও অভিব্যক্তি বিশ্লেষণ করা হচ্ছে...');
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

      setProgress(100);
      setStatusText('কাগজের নোটে ফলাফল লেখা হচ্ছে...');
      const comparison = compareTwoFaces(resA, resB);

      // Brief smooth pause so paper unfold animation feels crisp
      setTimeout(() => {
        setResult(comparison);
        setIsAnalyzing(false);
      }, 320);
    } catch (err) {
      setErrorMsg(
        err?.message || 'বিশ্লেষণ করার সময় সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
      setIsAnalyzing(false);
      setProgress(0);
    }
  };

  const handleReset = () => {
    setPhotoA(null);
    setPhotoB(null);
    setFaceA(null);
    setFaceB(null);
    setResult(null);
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

        {/* Header Section */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5DFD3]">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F4E79] bg-[#EEF4FA] border border-[#C5D8EB] px-2.5 py-1 mb-3">
              <NotebookPenIcon className="w-3.5 h-3.5" />
              <span>কাগজের নোট • চেহারা যাচাই স্টুডিও</span>
            </div>
            <h1 className="font-serifBn text-3xl sm:text-4xl font-bold text-[#22211E] tracking-tight">
              মুখমিল — কে কতটা মিল?
            </h1>
            <HandUnderlineSvg className="w-44 h-3 mt-1" />
            <p className="mt-2.5 text-sm sm:text-base text-[#5C564D] max-w-xl leading-relaxed">
              দুটি আলাদা ছবি পিন করে দিন। একই মানুষের ছবি হলে চিনে নেবে, আলাদা হলে
              মিলের হার মাপবে — সাথে ছেলে না মেয়ে, আনুমানিক বয়স ও মুখের ভাবও লিখে
              দেবে কাগজের নোটে।
            </p>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <div className="inline-flex items-center gap-1.5 text-xs text-[#5B554C] bg-[#F7F3E9] border border-[#E2DACB] px-3 py-1.5">
              <ShieldPrivacyIcon className="w-3.5 h-3.5 text-[#236B48]" />
              <span>১০০% প্রাইভেট • ছবি ব্রাউজারেই থাকে</span>
            </div>
          </div>
        </header>

        {/* Two Polaroid Photo Uploaders */}
        <section className="mt-9 grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-6 items-start justify-items-center">
          <PolaroidUploader
            label="১ম ছবি"
            slotNumber={1}
            photoSrc={photoA}
            analysis={faceA}
            isScanning={isAnalyzing}
            tiltClass="-rotate-1"
            onSelectFile={handleSelectA}
            onClear={() => {
              setPhotoA(null);
              setFaceA(null);
              setResult(null);
            }}
          />

          <PolaroidUploader
            label="২য় ছবি"
            slotNumber={2}
            photoSrc={photoB}
            analysis={faceB}
            isScanning={isAnalyzing}
            tiltClass="rotate-1"
            onSelectFile={handleSelectB}
            onClear={() => {
              setPhotoB(null);
              setFaceB(null);
              setResult(null);
            }}
          />
        </section>

        {/* Action Button & Progress Paper Bar */}
        <section className="mt-10 flex flex-col items-center">
          <button
            type="button"
            disabled={!photoA || !photoB || isAnalyzing}
            onClick={handleAnalyze}
            className={`inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-base font-semibold transition-all border ${
              !photoA || !photoB || isAnalyzing
                ? 'bg-[#EAE4D7] text-[#8A8377] border-[#D6CEBE] cursor-not-allowed'
                : 'bg-[#22211E] hover:bg-[#1F4E79] text-[#FFFEFA] border-[#22211E] shadow-md hover:-translate-y-0.5'
            }`}
          >
            <ScanFaceIcon className="w-5 h-5" />
            <span>
              {isAnalyzing ? 'চেহারা যাচাই চলছে...' : 'মিল ও পরিচয় যাচাই করুন'}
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
                  className="h-full bg-[#1F4E79] transition-all duration-300"
                  style={{ width: `${progress}%` }}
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

        {/* Result Paper Note Card */}
        <ResultPaperNote
          result={result}
          faceA={faceA}
          faceB={faceB}
          onDownloadCard={handleDownload}
          onReset={handleReset}
        />

        {/* Footer */}
        <footer className="mt-12 pt-5 border-t border-[#E5DFD3] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#7B746A]">
          <p className="font-serifBn">
            মুখমিল — কাগজের নোট সংস্করণ • React + Client-Side Face AI
          </p>
          <p>কোনো ছবি সার্ভারে আপলোড হয় না; সব হিসাব আপনার ডিভাইসেই সম্পন্ন হয়।</p>
        </footer>
      </main>
    </div>
  );
}
