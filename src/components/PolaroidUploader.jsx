import React, { useRef } from 'react';
import { FemaleBadgeIcon, MaleBadgeIcon, UploadPhotoIcon } from './Icons';
import { toBnNumber } from '../utils/bnFormat';

export default function PolaroidUploader({
  label,
  slotNumber,
  photoSrc,
  analysis,
  isScanning,
  tiltClass,
  onSelectFile,
  onClear,
}) {
  const inputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onSelectFile(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="relative flex flex-col items-center w-full">
      {/* Craft masking tape on top */}
      <div className="paper-tape w-24 h-6 -mb-3 z-20 rotate-[-2deg]" />

      {/* Polaroid paper card */}
      <div
        className={`polaroid-card relative w-full max-w-[300px] bg-white p-3.5 pb-5 border border-[#E5DFD3] shadow-polaroid ${tiltClass}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Photo Frame */}
        <div
          onClick={() => inputRef.current?.click()}
          className="relative aspect-square w-full bg-[#F7F4EC] border border-dashed border-[#CFC7B8] overflow-hidden cursor-pointer group flex items-center justify-center"
        >
          {photoSrc ? (
            <>
              <img
                src={photoSrc}
                alt={label}
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              {/* Zero-lag GPU scanning ink beam */}
              {isScanning && (
                <div className="absolute inset-0 bg-[#FFFEFA]/15 pointer-events-none overflow-hidden">
                  <div className="animate-gpu-scan absolute inset-x-0 bg-gradient-to-b from-transparent via-[#1F4E79]/75 to-transparent" />
                </div>
              )}
              {/* Hover change prompt */}
              {!isScanning && (
                <div className="absolute inset-0 bg-[#22211E]/45 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
                  <span className="px-3 py-1.5 bg-[#FFFEFA] text-[#22211E] text-xs font-semibold border border-[#E5DFD3] shadow-sm">
                    অন্য ছবি দিন
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-center px-5 py-6 text-[#645F57] group-hover:text-[#1F4E79] transition-colors">
              <UploadPhotoIcon className="w-10 h-10 mb-2.5 opacity-80" />
              <p className="font-serifBn text-base font-semibold text-[#22211E]">
                {label} যুক্ত করুন
              </p>
              <p className="text-xs mt-1 text-[#7B746A]">
                ক্লিক করে স্পষ্ট মুখের ছবি বেছে নিন
              </p>
            </div>
          )}
        </div>

        {/* Polaroid Bottom Handwritten Caption Area */}
        <div className="mt-3.5 min-h-[74px] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="font-serifBn text-sm font-semibold text-[#22211E]">
              ছবি {toBnNumber(slotNumber)}
            </span>

            {photoSrc && !isScanning && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (inputRef.current) inputRef.current.value = '';
                  onClear();
                }}
                className="text-xs text-[#8A8377] hover:text-[#B23A3A] underline underline-offset-2 transition-colors"
              >
                মুছুন
              </button>
            )}
          </div>

          {/* Detected Age-Aware Identity, Calibrated Age Range & Expression Chips */}
          {analysis?.found ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold border ${
                  analysis.gender === 'male'
                    ? 'bg-[#EEF4FA] text-[#1F4E79] border-[#C5D8EB]'
                    : 'bg-[#FBF0F0] text-[#9E3548] border-[#EBCACA]'
                }`}
              >
                {analysis.gender === 'male' ? (
                  <MaleBadgeIcon className="w-3.5 h-3.5" />
                ) : (
                  <FemaleBadgeIcon className="w-3.5 h-3.5" />
                )}
                {analysis.ageAwareLabel}
              </span>

              <span
                title={`বয়স সীমা: ${toBnNumber(analysis.ageMin)}–${toBnNumber(analysis.ageMax)} বছর (${analysis.agePrecisionLabel})`}
                className="px-2 py-0.5 text-xs font-semibold bg-[#F5F1E6] text-[#22211E] border border-[#DDD4C2]"
              >
                {toBnNumber(analysis.age)} বছর ({toBnNumber(analysis.ageMin)}–{toBnNumber(analysis.ageMax)})
              </span>

              <span className="px-2 py-0.5 text-xs bg-[#F5F1E6] text-[#4E4941] border border-[#E2DACB]">
                {analysis.expression.label}
              </span>
            </div>
          ) : analysis && !analysis.found ? (
            <p className="mt-1.5 text-xs text-[#B23A3A] font-medium">
              স্পষ্ট মুখ পাওয়া যায়নি — কাছের ছবি দিন
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-[#8A8377] italic">
              {photoSrc ? 'বিশ্লেষণের জন্য প্রস্তুত...' : 'ছবি দেওয়ার অপেক্ষায়...'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
