import React from 'react';
import { DownloadNoteIcon, PaperclipIcon, RefreshIcon } from './Icons';
import { toBnNumber } from '../utils/bnFormat';

export default function ResultPaperNote({
  result,
  faceA,
  faceB,
  onDownloadCard,
  onReset,
}) {
  if (!result) return null;

  const stampStyles = {
    green: 'text-[#236B48] border-[#236B48] bg-[#236B48]/[0.04]',
    red: 'text-[#B23A3A] border-[#B23A3A] bg-[#B23A3A]/[0.04]',
    accent: 'text-[#1F4E79] border-[#1F4E79] bg-[#1F4E79]/[0.04]',
  };

  // Circle stroke calculation
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (result.percentage / 100) * circumference;

  return (
    <section className="animate-paper-unfold relative mt-10 bg-[#FCF9F0] border border-[#DDD4C2] shadow-sticky p-6 sm:p-8">
      {/* Top paperclip ornament */}
      <div className="absolute -top-3.5 left-8 bg-[#FFFEFA] border border-[#DDD4C2] px-2.5 py-1 flex items-center gap-1.5 text-xs font-semibold text-[#5B554C] shadow-sm">
        <PaperclipIcon className="w-3.5 h-3.5 text-[#1F4E79]" />
        <span>চূড়ান্ত পর্যবেক্ষণ নোট</span>
      </div>

      {/* Rubber Stamp */}
      <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6 pt-3">
        {/* Left: Hand-drawn Match Ring */}
        <div className="flex items-center gap-5">
          <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
            <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="#E7DFCF"
                strokeWidth="8"
              />
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={
                  result.stampTone === 'green'
                    ? '#236B48'
                    : result.stampTone === 'red'
                    ? '#B23A3A'
                    : '#1F4E79'
                }
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-serifBn text-3xl font-bold text-[#22211E]">
                {toBnNumber(result.percentage)}%
              </span>
              <span className="text-[11px] text-[#645F57] font-medium">মিলের হার</span>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold tracking-wide text-[#645F57] uppercase">
              {result.genderSummary}
            </p>
            <h2 className="font-serifBn text-xl sm:text-2xl font-bold text-[#22211E] mt-1 leading-snug">
              {result.headline}
            </h2>
          </div>
        </div>

        {/* Right: Animated Ink Stamp */}
        <div
          className={`animate-stamp shrink-0 px-4 py-2 border-[3px] border-double font-serifBn text-lg sm:text-xl font-bold tracking-wide select-none ${
            stampStyles[result.stampTone]
          }`}
        >
          {result.stampText}
        </div>
      </div>

      {/* Ruled Divider */}
      <div className="my-5 border-t border-dashed border-[#D6CEBE]" />

      {/* Literary Fun Note */}
      <p className="font-serifBn text-base sm:text-lg leading-relaxed text-[#33302B]">
        “{result.funNote}”
      </p>

      {/* Detailed Comparison Paper Grid */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <div className="bg-[#FFFEFA] border border-[#E5DFD3] p-3.5">
          <div className="text-xs text-[#7B746A]">১ম ছবির পরিচয়</div>
          <div className="font-semibold text-[#22211E] mt-1">
            {faceA.genderBn} • আনুমানিক {toBnNumber(faceA.age)} বছর
          </div>
          <div className="text-xs text-[#645F57] mt-0.5">
            অভিব্যক্তি: {faceA.expression.label}
          </div>
        </div>

        <div className="bg-[#FFFEFA] border border-[#E5DFD3] p-3.5">
          <div className="text-xs text-[#7B746A]">২য় ছবির পরিচয়</div>
          <div className="font-semibold text-[#22211E] mt-1">
            {faceB.genderBn} • আনুমানিক {toBnNumber(faceB.age)} বছর
          </div>
          <div className="text-xs text-[#645F57] mt-0.5">
            অভিব্যক্তি: {faceB.expression.label}
          </div>
        </div>

        <div className="bg-[#FFFEFA] border border-[#E5DFD3] p-3.5">
          <div className="text-xs text-[#7B746A]">জ্যামিতিক দূরত্ব স্কোর</div>
          <div className="font-semibold text-[#22211E] mt-1">
            {toBnNumber(result.distance)} (কম মানে বেশি মিল)
          </div>
          <div className="text-xs text-[#645F57] mt-0.5">
            {result.verdictType === 'same_person'
              ? 'উচ্চ নিশ্চয়তায় একই ব্যক্তি'
              : result.verdictType === 'likely_same'
              ? 'প্রায় একই বা যমজ সাদৃশ্য'
              : 'ভিন্ন ব্যক্তি হিসেবে শনাক্ত'}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onDownloadCard}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1F4E79] hover:bg-[#173B5C] text-white text-sm font-semibold transition-colors shadow-sm"
        >
          <DownloadNoteIcon className="w-4 h-4" />
          <span>নোট কার্ড ডাউনলোড (PNG)</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FFFEFA] hover:bg-[#F3EFE4] text-[#22211E] text-sm font-semibold border border-[#D6CEBE] transition-colors"
        >
          <RefreshIcon className="w-4 h-4" />
          <span>নতুন দুটি ছবি পরীক্ষা করুন</span>
        </button>
      </div>
    </section>
  );
}
