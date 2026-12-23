import React, { useRef, useState } from "react";
import { Loader2, RefreshCw, Sparkles, Upload } from "lucide-react";
import type {
  AsciiSettings,
  IdeaCreativity,
  IdeaStyle,
  InkThemeId,
  InteractTool,
  RampId,
  StudioMode,
} from "../types/ascii";
import { IDEA_PRESETS, INK_THEMES, RAMPS, SAMPLE_IMAGES } from "../lib/catalog";

interface StudioControlsProps {
  mode: StudioMode;
  settings: AsciiSettings;
  activeSampleId: string | null;
  uploadedFileName: string | null;
  isAnalyzingImage: boolean;
  canAnalyzeImage: boolean;
  onImageFile: (file: File) => void;
  onSelectSample: (sampleId: string) => void;
  onAnalyzeImage: () => void;
  onSettingsChange: (patch: Partial<AsciiSettings>) => void;
  // Idea mode
  ideaPrompt: string;
  ideaStyle: IdeaStyle;
  ideaCreativity: IdeaCreativity;
  ideaWidth: number;
  isGeneratingIdea: boolean;
  hasIdeaResult: boolean;
  onIdeaPromptChange: (val: string) => void;
  onIdeaStyleChange: (val: IdeaStyle) => void;
  onIdeaCreativityChange: (val: IdeaCreativity) => void;
  onIdeaWidthChange: (val: number) => void;
  onGenerateIdea: (isVariation?: boolean) => void;
  // Interaction tools
  interactTool: InteractTool;
  brushChar: string;
  brushSize: number;
  onInteractToolChange: (tool: InteractTool) => void;
  onBrushCharChange: (ch: string) => void;
  onBrushSizeChange: (size: number) => void;
}

const BRUSH_GLYPHS = ["@", "#", "*", "+", "=", "-", ".", "█", "░", " "];

const IDEA_STYLES: Array<{ id: IdeaStyle; label: string }> = [
  { id: "classic", label: "Klasik" },
  { id: "minimal", label: "Minimal" },
  { id: "blocks", label: "Blok" },
  { id: "editorial", label: "Etsa" },
  { id: "braille", label: "Braille" },
];

const IDEA_CREATIVITY_OPTIONS: Array<{ id: IdeaCreativity; label: string }> = [
  { id: "faithful", label: "Setia" },
  { id: "surreal", label: "Surealis" },
  { id: "abstract", label: "Abstrak" },
];

export const StudioControls: React.FC<StudioControlsProps> = ({
  mode,
  settings,
  activeSampleId,
  uploadedFileName,
  isAnalyzingImage,
  canAnalyzeImage,
  onImageFile,
  onSelectSample,
  onAnalyzeImage,
  onSettingsChange,
  ideaPrompt,
  ideaStyle,
  ideaCreativity,
  ideaWidth,
  isGeneratingIdea,
  hasIdeaResult,
  onIdeaPromptChange,
  onIdeaStyleChange,
  onIdeaCreativityChange,
  onIdeaWidthChange,
  onGenerateIdea,
  interactTool,
  brushChar,
  brushSize,
  onInteractToolChange,
  onBrushCharChange,
  onBrushSizeChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      onImageFile(file);
    }
  };

  return (
    <aside className="flex flex-col gap-6 lg:pr-6 lg:border-r lg:border-[#DDDDD6]">
      {mode === "image" ? (
        <>
          {/* Upload Zone */}
          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h3 className="text-xs font-semibold text-[#141413]">Sumber Gambar</h3>
              {uploadedFileName && (
                <span className="text-[11px] text-[#66665E] truncate max-w-[150px]">
                  {uploadedFileName}
                </span>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`border border-dashed px-4 py-5 text-center cursor-pointer transition-colors ${
                isDragging
                  ? "border-[#1D4ED8] bg-[#1D4ED8]/5"
                  : "border-[#C5C5BC] bg-white hover:border-[#141413]"
              }`}
            >
              <Upload className="w-4 h-4 mx-auto mb-2 text-[#575750]" />
              <p className="text-xs font-medium text-[#141413]">
                Tarik gambar atau klik untuk memilih
              </p>
              <p className="text-[11px] text-[#6E6E66] mt-1">
                JPG, PNG, WebP · atau tempel dengan Ctrl+V
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImageFile(file);
                  e.target.value = "";
                }}
              />
            </div>

            {/* Quick sample strip */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {SAMPLE_IMAGES.map((sample) => {
                const isActive = activeSampleId === sample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onSelectSample(sample.id)}
                    className={`group relative aspect-[4/3] overflow-hidden border transition-all ${
                      isActive
                        ? "border-[#1D4ED8] ring-1 ring-[#1D4ED8]"
                        : "border-[#D8D8D0] hover:border-[#141413]"
                    }`}
                    title={sample.title}
                  >
                    <img
                      src={sample.src}
                      alt={sample.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover grayscale contrast-110 group-hover:scale-105 transition-transform duration-200"
                    />
                  </button>
                );
              })}
            </div>

            {canAnalyzeImage && (
              <button
                type="button"
                disabled={isAnalyzingImage}
                onClick={onAnalyzeImage}
                className="inline-flex items-center justify-center gap-2 w-full px-3 py-2 text-xs font-medium border border-[#D4D4CC] bg-white text-[#141413] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors disabled:opacity-60"
              >
                {isAnalyzingImage ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Membaca cahaya foto...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Kurasi Judul &amp; Setelan</span>
                  </>
                )}
              </button>
            )}
          </div>

          <hr className="border-[#E2E2DC]" />

          {/* Character Ramp */}
          <div className="flex flex-col gap-2.5">
            <h3 className="text-xs font-semibold text-[#141413]">Tangga Karakter</h3>
            <div className="grid grid-cols-2 gap-1.5">
              {RAMPS.map((ramp) => {
                const active = settings.rampId === ramp.id;
                return (
                  <button
                    key={ramp.id}
                    type="button"
                    onClick={() => onSettingsChange({ rampId: ramp.id as RampId })}
                    className={`px-2.5 py-2 text-left text-xs border transition-colors whitespace-nowrap truncate ${
                      active
                        ? "bg-[#141413] text-[#F5F5F2] border-[#141413]"
                        : "bg-white text-[#3F3F3A] border-[#DCDCD4] hover:border-[#141413]"
                    }`}
                  >
                    {ramp.label}
                  </button>
                );
              })}
            </div>
            {settings.rampId === "custom" && (
              <div className="pt-1">
                <label className="block text-[11px] text-[#66665E] mb-1">
                  Urutan terang ke gelap
                </label>
                <input
                  type="text"
                  value={settings.customChars}
                  onChange={(e) => onSettingsChange({ customChars: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#CFCFC7] focus:border-[#1D4ED8] focus:outline-none"
                  placeholder=" .:-=+*#%@"
                />
              </div>
            )}
          </div>

          <hr className="border-[#E2E2DC]" />

          {/* Tonal Precision Sliders */}
          <div className="flex flex-col gap-3.5">
            <h3 className="text-xs font-semibold text-[#141413]">Optik &amp; Nada</h3>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#4A4A44]">Kerapatan Kolom</span>
                <span className="font-mono tabular-nums text-[#141413]">{settings.columns}</span>
              </div>
              <input
                type="range"
                min={32}
                max={160}
                step={2}
                value={settings.columns}
                onChange={(e) => onSettingsChange({ columns: Number(e.target.value) })}
                className="studio-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#4A4A44]">Kontras</span>
                <span className="font-mono tabular-nums text-[#141413]">
                  {settings.contrast > 0 ? `+${settings.contrast}` : settings.contrast}
                </span>
              </div>
              <input
                type="range"
                min={-60}
                max={80}
                value={settings.contrast}
                onChange={(e) => onSettingsChange({ contrast: Number(e.target.value) })}
                className="studio-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#4A4A44]">Kecerahan</span>
                <span className="font-mono tabular-nums text-[#141413]">
                  {settings.brightness > 0 ? `+${settings.brightness}` : settings.brightness}
                </span>
              </div>
              <input
                type="range"
                min={-60}
                max={60}
                value={settings.brightness}
                onChange={(e) => onSettingsChange({ brightness: Number(e.target.value) })}
                className="studio-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#4A4A44]">Kurva Gamma</span>
                <span className="font-mono tabular-nums text-[#141413]">
                  {settings.gamma.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.02}
                value={settings.gamma}
                onChange={(e) => onSettingsChange({ gamma: Number(e.target.value) })}
                className="studio-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#4A4A44]">Rasio Proporsi</span>
                <span className="font-mono tabular-nums text-[#141413]">
                  {settings.aspectRatio.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={0.7}
                step={0.01}
                value={settings.aspectRatio}
                onChange={(e) => onSettingsChange({ aspectRatio: Number(e.target.value) })}
                className="studio-slider"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onSettingsChange({ dither: !settings.dither })}
                className={`px-2 py-1.5 text-[11px] font-medium border transition-colors whitespace-nowrap ${
                  settings.dither
                    ? "bg-[#141413] text-[#F5F5F2] border-[#141413]"
                    : "bg-white text-[#4A4A44] border-[#DCDCD4] hover:border-[#141413]"
                }`}
              >
                Halftone
              </button>
              <button
                type="button"
                onClick={() => onSettingsChange({ invert: !settings.invert })}
                className={`px-2 py-1.5 text-[11px] font-medium border transition-colors whitespace-nowrap ${
                  settings.invert
                    ? "bg-[#141413] text-[#F5F5F2] border-[#141413]"
                    : "bg-white text-[#4A4A44] border-[#DCDCD4] hover:border-[#141413]"
                }`}
              >
                Invertasi
              </button>
              <button
                type="button"
                onClick={() => onSettingsChange({ colorMode: !settings.colorMode })}
                className={`px-2 py-1.5 text-[11px] font-medium border transition-colors whitespace-nowrap ${
                  settings.colorMode
                    ? "bg-[#141413] text-[#F5F5F2] border-[#141413]"
                    : "bg-white text-[#4A4A44] border-[#DCDCD4] hover:border-[#141413]"
                }`}
              >
                Warna
              </button>
            </div>
          </div>
        </>
      ) : (
        /* Wild Idea Mode */
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="wild-idea-input" className="text-xs font-semibold text-[#141413]">
              Tulis Ide Liar Anda
            </label>
            <textarea
              id="wild-idea-input"
              rows={4}
              maxLength={600}
              value={ideaPrompt}
              onChange={(e) => onIdeaPromptChange(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  onGenerateIdea(false);
                }
              }}
              placeholder="Contoh: seekor paus bungkuk raksasa berenang tenang di antara menara kota tua yang berkabut..."
              className="w-full px-3 py-2.5 text-sm leading-relaxed bg-white border border-[#CFCFC7] focus:border-[#1D4ED8] focus:outline-none resize-none placeholder:text-[#9A9A92]"
            />
            <div className="flex justify-between text-[11px] text-[#6E6E66]">
              <span>Ctrl+Enter untuk render</span>
              <span className="font-mono tabular-nums">{ideaPrompt.length}/600</span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[#141413]">Ide Pemantik</span>
            <div className="flex flex-wrap gap-1.5">
              {IDEA_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    onIdeaPromptChange(preset.prompt);
                    onIdeaStyleChange(preset.style);
                    onIdeaCreativityChange(preset.creativity);
                  }}
                  className="px-2.5 py-1 text-[11px] bg-white border border-[#DCDCD4] text-[#3F3F3A] hover:border-[#141413] hover:text-[#141413] transition-colors whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <hr className="border-[#E2E2DC]" />

          <div className="flex flex-col gap-2.5">
            <span className="text-xs font-semibold text-[#141413]">Gaya Karakter</span>
            <div className="flex flex-wrap gap-1.5">
              {IDEA_STYLES.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => onIdeaStyleChange(style.id)}
                  className={`px-2.5 py-1.5 text-xs border transition-colors whitespace-nowrap ${
                    ideaStyle === style.id
                      ? "bg-[#141413] text-[#F5F5F2] border-[#141413]"
                      : "bg-white text-[#3F3F3A] border-[#DCDCD4] hover:border-[#141413]"
                  }`}
                >
                  {style.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <span className="text-xs font-semibold text-[#141413]">Pendekatan Artistik</span>
            <div className="grid grid-cols-3 gap-1.5">
              {IDEA_CREATIVITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onIdeaCreativityChange(opt.id)}
                  className={`px-2 py-1.5 text-xs border transition-colors whitespace-nowrap ${
                    ideaCreativity === opt.id
                      ? "bg-[#141413] text-[#F5F5F2] border-[#141413]"
                      : "bg-white text-[#3F3F3A] border-[#DCDCD4] hover:border-[#141413]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#4A4A44]">Lebar Kanvas</span>
              <span className="font-mono tabular-nums text-[#141413]">{ideaWidth} kolom</span>
            </div>
            <input
              type="range"
              min={48}
              max={92}
              step={2}
              value={ideaWidth}
              onChange={(e) => onIdeaWidthChange(Number(e.target.value))}
              className="studio-slider"
            />
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={isGeneratingIdea || ideaPrompt.trim().length < 3}
              onClick={() => onGenerateIdea(false)}
              className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 text-xs font-medium bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors disabled:opacity-50"
            >
              {isGeneratingIdea ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Merangkai Ide...</span>
                </>
              ) : (
                <span>Render Ide</span>
              )}
            </button>

            {hasIdeaResult && (
              <button
                type="button"
                disabled={isGeneratingIdea}
                onClick={() => onGenerateIdea(true)}
                className="inline-flex items-center justify-center gap-2 w-full px-4 py-2 text-xs font-medium bg-white border border-[#D4D4CC] text-[#141413] hover:border-[#141413] transition-colors disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Variasi Baru</span>
              </button>
            )}
          </div>
        </div>
      )}

      <hr className="border-[#E2E2DC]" />

      {/* Paper & Ink Themes */}
      <div className="flex flex-col gap-2.5">
        <h3 className="text-xs font-semibold text-[#141413]">Kertas &amp; Tinta</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(INK_THEMES) as InkThemeId[]).map((id) => {
            const theme = INK_THEMES[id];
            const active = settings.inkTheme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSettingsChange({ inkTheme: id })}
                className={`flex items-center gap-2 px-2.5 py-2 text-xs border transition-colors text-left ${
                  active
                    ? "border-[#1D4ED8] bg-white text-[#141413] font-medium"
                    : "border-[#DCDCD4] bg-white/60 text-[#4A4A44] hover:border-[#141413]"
                }`}
              >
                <span
                  className="w-3.5 h-3.5 shrink-0 border"
                  style={{
                    backgroundColor: theme.bg,
                    borderColor: theme.fg,
                  }}
                />
                <span className="truncate">{theme.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-[#E2E2DC]" />

      {/* Interactive Stage Tool */}
      <div className="flex flex-col gap-2.5">
        <h3 className="text-xs font-semibold text-[#141413]">Interaksi Kanvas</h3>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: "none", label: "Diam" },
              { id: "ripple", label: "Sentuh" },
              { id: "brush", label: "Kuas" },
            ] as Array<{ id: InteractTool; label: string }>
          ).map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => onInteractToolChange(tool.id)}
              className={`px-2 py-1.5 text-xs border transition-colors whitespace-nowrap ${
                interactTool === tool.id
                  ? "bg-[#141413] text-[#F5F5F2] border-[#141413]"
                  : "bg-white text-[#4A4A44] border-[#DCDCD4] hover:border-[#141413]"
              }`}
            >
              {tool.label}
            </button>
          ))}
        </div>

        {interactTool === "brush" && (
          <div className="pt-1 flex flex-col gap-2.5">
            <div className="flex flex-wrap gap-1">
              {BRUSH_GLYPHS.map((ch) => (
                <button
                  key={ch === " " ? "space" : ch}
                  type="button"
                  onClick={() => onBrushCharChange(ch)}
                  className={`w-7 h-7 text-xs font-mono border flex items-center justify-center transition-colors ${
                    brushChar === ch
                      ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                      : "bg-white text-[#141413] border-[#D8D8D0] hover:border-[#141413]"
                  }`}
                  title={ch === " " ? "Penghapus (Spasi)" : `Karakter ${ch}`}
                >
                  {ch === " " ? "·" : ch}
                </button>
              ))}
            </div>
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-[#4A4A44]">Ukuran Kuas</span>
                <span className="font-mono tabular-nums text-[#141413]">{brushSize} sel</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                value={brushSize}
                onChange={(e) => onBrushSizeChange(Number(e.target.value))}
                className="studio-slider"
              />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
