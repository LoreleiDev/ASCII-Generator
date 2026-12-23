import React, { useEffect, useState } from "react";
import { measureGlyphDensities, type GlyphDensityMetric } from "../lib/asciiEngine";

const PRESET_SCALES = [
  { id: "classic", label: "Klasik", value: " .:-=+*#%@" },
  { id: "blocks", label: "Blok", value: " ░▒▓█" },
  { id: "typography", label: "Tipografi", value: " .,:;i1tfLCG08@" },
  { id: "editorial", label: "Aksara", value: " .,-~raksR#" },
];

export const DensitySpecimen: React.FC = () => {
  const [glyphInput, setGlyphInput] = useState(" .:-=+*#%@");
  const [metrics, setMetrics] = useState<GlyphDensityMetric[]>([]);

  useEffect(() => {
    const trimmed = glyphInput.slice(0, 18);
    if (!trimmed.length) {
      setMetrics([]);
      return;
    }
    setMetrics(measureGlyphDensities(trimmed));
  }, [glyphInput]);

  return (
    <div className="pt-8 mt-8 border-t border-[#DDDDD6]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h3 className="font-editorial text-xl text-[#141413]">
            Uji Kepadatan Optik Glif
          </h3>
          <p className="text-sm text-[#575750] mt-1 max-w-xl">
            Setiap karakter dihitung langsung luas tintanya pada kisi monospaced untuk menentukan nada gelap dan terang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_SCALES.map((scale) => (
            <button
              key={scale.id}
              type="button"
              onClick={() => setGlyphInput(scale.value)}
              className={`px-2.5 py-1 text-xs border transition-colors whitespace-nowrap ${
                glyphInput === scale.value
                  ? "bg-[#141413] text-[#F5F5F2] border-[#141413]"
                  : "bg-white text-[#4A4A44] border-[#DCDCD4] hover:border-[#141413]"
              }`}
            >
              {scale.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-5">
        <label htmlFor="density-input" className="sr-only">
          Masukkan urutan karakter untuk diukur kepadatannya
        </label>
        <input
          id="density-input"
          type="text"
          maxLength={18}
          value={glyphInput}
          onChange={(e) => setGlyphInput(e.target.value)}
          className="w-full max-w-sm px-3 py-2 text-sm font-mono bg-white border border-[#CFCFC7] focus:border-[#1D4ED8] focus:outline-none"
          placeholder="Ketik karakter apa pun..."
        />
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-x-3 gap-y-5">
        {metrics.map((item, idx) => (
          <div key={`${item.char}-${idx}`} className="flex flex-col gap-1.5">
            <div className="h-20 bg-white border border-[#E2E2DC] flex flex-col justify-end p-2">
              <div
                className="w-full bg-[#141413] transition-all duration-200"
                style={{ height: `${Math.max(item.densityPercent, 2)}%` }}
              />
            </div>
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-mono font-medium text-[#141413]">
                {item.char === " " ? "␣" : item.char}
              </span>
              <span className="font-mono tabular-nums text-[#6B6B63]">
                {item.densityPercent}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
