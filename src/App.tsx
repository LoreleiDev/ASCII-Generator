import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Copy,
  Download,
  FileImage,
  Play,
} from "lucide-react";
import { AsciiStage } from "./components/AsciiStage";
import { ArchiveSection } from "./components/ArchiveSection";
import { DensitySpecimen } from "./components/DensitySpecimen";
import { StudioControls } from "./components/StudioControls";
import {
  buildExportText,
  downloadAsciiPosterPng,
  downloadTextFile,
  loadImageElement,
  renderImageToAscii,
} from "./lib/asciiEngine";
import {
  DEFAULT_SETTINGS,
  IDEA_PRESETS,
  INK_THEMES,
  PHILOSOPHY_PILLARS,
  RAMPS,
  SAMPLE_IMAGES,
} from "./lib/catalog";
import type {
  ArchiveItem,
  AsciiRenderResult,
  AsciiSettings,
  IdeaCreativity,
  IdeaStyle,
  InkThemeId,
  InteractTool,
  RampId,
  StudioMode,
} from "./types/ascii";

const ARCHIVE_STORAGE_KEY = "aksara_archive_v1";

function readInitialArchive(): ArchiveItem[] {
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const studioRef = useRef<HTMLElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const [mode, setMode] = useState<StudioMode>("image");
  const [settings, setSettings] = useState<AsciiSettings>({
    ...DEFAULT_SETTINGS,
    ...SAMPLE_IMAGES[0].recommendedSettings,
  });

  // Image source state
  const [activeSampleId, setActiveSampleId] = useState<string | null>(SAMPLE_IMAGES[0].id);
  const [sourceImageUrl, setSourceImageUrl] = useState<string | null>(SAMPLE_IMAGES[0].src);
  const [sourceImageMime, setSourceImageMime] = useState<string>("image/jpeg");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);

  // Idea mode state
  const [ideaPrompt, setIdeaPrompt] = useState<string>(IDEA_PRESETS[0].prompt);
  const [ideaStyle, setIdeaStyle] = useState<IdeaStyle>(IDEA_PRESETS[0].style);
  const [ideaCreativity, setIdeaCreativity] = useState<IdeaCreativity>(IDEA_PRESETS[0].creativity);
  const [ideaWidth, setIdeaWidth] = useState<number>(68);
  const [isGeneratingIdea, setIsGeneratingIdea] = useState(false);
  const [ideaResult, setIdeaResult] = useState<{
    ascii: string;
    title: string;
    caption: string;
    mood: string;
    styleLabel: string;
  } | null>(null);

  // Rendered output & brush overrides
  const [imageRender, setImageRender] = useState<AsciiRenderResult>({
    text: "",
    lines: [],
    width: 0,
    height: 0,
    charCount: 0,
  });
  const [editedLines, setEditedLines] = useState<string[] | null>(null);
  const [title, setTitle] = useState<string>(SAMPLE_IMAGES[0].title);
  const [caption, setCaption] = useState<string>(SAMPLE_IMAGES[0].caption);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Interaction tools
  const [interactTool, setInteractTool] = useState<InteractTool>("none");
  const [brushChar, setBrushChar] = useState<string>("@");
  const [brushSize, setBrushSize] = useState<number>(2);
  const [showCompare, setShowCompare] = useState<boolean>(false);
  const [revealTrigger, setRevealTrigger] = useState<number>(0);
  const [includeColophon, setIncludeColophon] = useState<boolean>(true);

  // UI feedback states
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [archive, setArchive] = useState<ArchiveItem[]>(() => readInitialArchive());
  const [archiveSnapshotMode, setArchiveSnapshotMode] = useState<boolean>(false);
  const [snapshotLines, setSnapshotLines] = useState<string[]>([]);
  const [snapshotMeta, setSnapshotMeta] = useState<{
    rampLabel: string;
    originMode: StudioMode;
  } | null>(null);

  // Persist archive to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(archive));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [archive]);

  // Load image element whenever sourceImageUrl changes
  useEffect(() => {
    if (!sourceImageUrl) {
      loadedImageRef.current = null;
      return;
    }
    let cancelled = false;
    loadImageElement(sourceImageUrl)
      .then((img) => {
        if (cancelled) return;
        loadedImageRef.current = img;
        const result = renderImageToAscii(img, settings);
        setImageRender(result);
        setEditedLines(null);
        setErrorMessage(null);
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMessage("Gambar tidak dapat dimuat. Pastikan berkas berupa JPG, PNG, atau WebP.");
      });
    return () => {
      cancelled = true;
    };
    // Intentionally re-run only when sourceImageUrl changes; settings re-render handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceImageUrl]);

  // Re-render ASCII instantly when tonal/ramp settings change
  useEffect(() => {
    const img = loadedImageRef.current;
    if (!img) return;
    const result = renderImageToAscii(img, settings);
    setImageRender(result);
    setEditedLines(null);
  }, [
    settings.columns,
    settings.contrast,
    settings.brightness,
    settings.gamma,
    settings.aspectRatio,
    settings.rampId,
    settings.customChars,
    settings.dither,
    settings.invert,
    settings.colorMode,
  ]);

  // Allow pasting an image directly from clipboard (Ctrl+V)
  const handleImageFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Format berkas tidak didukung. Gunakan gambar JPG, PNG, atau WebP.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (!dataUrl) return;
      setMode("image");
      setArchiveSnapshotMode(false);
      setActiveSampleId(null);
      setUploadedFileName(file.name);
      setSourceImageMime(file.type || "image/jpeg");
      setSourceImageUrl(dataUrl);
      const baseTitle = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
      setTitle(baseTitle ? baseTitle.charAt(0).toUpperCase() + baseTitle.slice(1) : "Foto Unggahan");
      setCaption("Diterjemahkan dari nada fotografis menjadi ritme karakter monospaced.");
      setShowCompare(false);
      setErrorMessage(null);
      setRevealTrigger((n) => n + 1);
    };
    reader.readAsDataURL(file);
  }, []);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            handleImageFile(blob);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleImageFile]);

  const handleSelectSample = useCallback((sampleId: string) => {
    const sample = SAMPLE_IMAGES.find((s) => s.id === sampleId);
    if (!sample) return;
    setMode("image");
    setArchiveSnapshotMode(false);
    setActiveSampleId(sample.id);
    setUploadedFileName(null);
    setSourceImageMime("image/jpeg");
    setSourceImageUrl(sample.src);
    setTitle(sample.title);
    setCaption(sample.caption);
    setShowCompare(false);
    setErrorMessage(null);
    setSettings((prev) => ({
      ...prev,
      ...sample.recommendedSettings,
    }));
    setEditedLines(null);
    setRevealTrigger((n) => n + 1);
    studioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const handleSettingsChange = useCallback((patch: Partial<AsciiSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleGenerateIdea = useCallback(
    async (isVariation = false) => {
      const cleanIdea = ideaPrompt.trim();
      if (cleanIdea.length < 3) {
        setErrorMessage("Tuliskan ide liar minimal 3 karakter sebelum merender.");
        return;
      }

      setMode("idea");
      setArchiveSnapshotMode(false);
      setShowCompare(false);
      setIsGeneratingIdea(true);
      setErrorMessage(null);

      try {
        const res = await fetch("/api/generate-ascii", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idea: cleanIdea,
            charsetStyle: ideaStyle,
            creativity: ideaCreativity,
            width: ideaWidth,
            seed: isVariation ? Math.floor(Math.random() * 99999) : undefined,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Gagal merender ide.");
        }

        const styleNames: Record<IdeaStyle, string> = {
          classic: "Ide · Klasik",
          minimal: "Ide · Minimal",
          blocks: "Ide · Blok",
          editorial: "Ide · Etsa",
          braille: "Ide · Braille",
        };

        setIdeaResult({
          ascii: data.ascii,
          title: data.title,
          caption: data.caption,
          mood: data.mood,
          styleLabel: styleNames[ideaStyle],
        });
        setTitle(data.title);
        setCaption(data.caption);
        setEditedLines(null);

        if (data.recommendedInk && data.recommendedInk in INK_THEMES) {
          setSettings((prev) => ({
            ...prev,
            inkTheme: data.recommendedInk as InkThemeId,
          }));
        }

        setRevealTrigger((n) => n + 1);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Terjadi kendala saat menghubungi layanan."
        );
      } finally {
        setIsGeneratingIdea(false);
      }
    },
    [ideaPrompt, ideaStyle, ideaCreativity, ideaWidth]
  );

  const handleAnalyzeImage = useCallback(async () => {
    if (!sourceImageUrl) return;
    setIsAnalyzingImage(true);
    setErrorMessage(null);

    try {
      let base64 = sourceImageUrl;
      let mime = sourceImageMime;

      if (!sourceImageUrl.startsWith("data:")) {
        // Convert bundled sample image to data URL for multimodal analysis
        const img = await loadImageElement(sourceImageUrl);
        const canvas = document.createElement("canvas");
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Gagal menyiapkan kanvas gambar.");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        base64 = canvas.toDataURL("image/jpeg", 0.85);
        mime = "image/jpeg";
      }

      const res = await fetch("/api/analyze-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType: mime }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Gagal membaca foto.");
      }

      setTitle(data.title);
      setCaption(data.caption);
      setSettings((prev) => ({
        ...prev,
        rampId: (data.recommendedRamp as RampId) || prev.rampId,
        contrast: Number.isFinite(data.recommendedContrast)
          ? data.recommendedContrast
          : prev.contrast,
        invert: Boolean(data.recommendedInvert),
        inkTheme: (data.recommendedInk as InkThemeId) || prev.inkTheme,
      }));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal menganalisis gambar."
      );
    } finally {
      setIsAnalyzingImage(false);
    }
  }, [sourceImageUrl, sourceImageMime]);

  // Determine active display lines & metadata
  const baseLines = useMemo(() => {
    if (archiveSnapshotMode) return snapshotLines;
    if (mode === "idea") return ideaResult ? ideaResult.ascii.split("\n") : [];
    return imageRender.lines;
  }, [archiveSnapshotMode, snapshotLines, mode, ideaResult, imageRender.lines]);

  const activeLines = editedLines ?? baseLines;
  const activeAsciiText = useMemo(() => activeLines.join("\n"), [activeLines]);
  const activeTheme = INK_THEMES[settings.inkTheme];

  const activeRampLabel = useMemo(() => {
    if (archiveSnapshotMode && snapshotMeta) return snapshotMeta.rampLabel;
    if (mode === "idea") return ideaResult?.styleLabel || "Ide Liar";
    return RAMPS.find((r) => r.id === settings.rampId)?.label || "Klasik";
  }, [archiveSnapshotMode, snapshotMeta, mode, ideaResult, settings.rampId]);

  // Interactive glyph brush painting
  const handlePaintCell = useCallback(
    (centerRow: number, centerCol: number) => {
      setEditedLines((prev) => {
        const source = prev ? [...prev] : [...baseLines];
        if (source.length === 0) return prev;
        const radius = Math.max(0, brushSize - 1);

        for (let r = centerRow - radius; r <= centerRow + radius; r += 1) {
          if (r < 0 || r >= source.length) continue;
          const rowChars = Array.from(source[r]);
          for (let c = centerCol - radius; c <= centerCol + radius; c += 1) {
            if (c < 0 || c >= rowChars.length) continue;
            const dist = Math.hypot(r - centerRow, c - centerCol);
            if (dist <= radius + 0.35) {
              rowChars[c] = brushChar;
            }
          }
          source[r] = rowChars.join("");
        }
        return source;
      });
    },
    [baseLines, brushChar, brushSize]
  );

  const handleCopyText = useCallback(async () => {
    if (!activeAsciiText) return;
    const payload = buildExportText(activeAsciiText, title, caption, includeColophon);
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement("textarea");
      ta.value = payload;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  }, [activeAsciiText, title, caption, includeColophon]);

  const handleDownloadTxt = useCallback(() => {
    if (!activeAsciiText) return;
    const payload = buildExportText(activeAsciiText, title, caption, includeColophon);
    downloadTextFile(payload, title);
  }, [activeAsciiText, title, caption, includeColophon]);

  const handleDownloadPng = useCallback(() => {
    if (!activeAsciiText) return;
    downloadAsciiPosterPng({
      ascii: activeAsciiText,
      colorLines:
        mode === "image" && !archiveSnapshotMode && settings.colorMode && !editedLines
          ? imageRender.colorLines
          : undefined,
      title,
      caption,
      theme: activeTheme,
    });
  }, [
    activeAsciiText,
    mode,
    archiveSnapshotMode,
    settings.colorMode,
    editedLines,
    imageRender.colorLines,
    title,
    caption,
    activeTheme,
  ]);

  const handleSaveToArchive = useCallback(() => {
    if (!activeAsciiText) return;
    const lines = activeAsciiText.split("\n");
    const width = Math.max(1, ...lines.map((l) => l.length));
    const item: ArchiveItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim() || "Komposisi Tanpa Judul",
      caption: caption.trim(),
      mode: archiveSnapshotMode && snapshotMeta ? snapshotMeta.originMode : mode,
      ascii: activeAsciiText,
      width,
      height: lines.length,
      inkTheme: settings.inkTheme,
      rampLabel: activeRampLabel,
      createdAt: new Date().toISOString(),
      sourcePrompt: mode === "idea" ? ideaPrompt : undefined,
    };
    setArchive((prev) => [item, ...prev].slice(0, 24));
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  }, [
    activeAsciiText,
    title,
    caption,
    archiveSnapshotMode,
    snapshotMeta,
    mode,
    settings.inkTheme,
    activeRampLabel,
    ideaPrompt,
  ]);

  const handleLoadArchiveItem = useCallback((item: ArchiveItem) => {
    setArchiveSnapshotMode(true);
    setSnapshotLines(item.ascii.split("\n"));
    setSnapshotMeta({ rampLabel: item.rampLabel, originMode: item.mode });
    setEditedLines(null);
    setMode(item.mode);
    setTitle(item.title);
    setCaption(item.caption);
    setShowCompare(false);
    setErrorMessage(null);
    if (item.sourcePrompt) setIdeaPrompt(item.sourcePrompt);
    setSettings((prev) => ({ ...prev, inkTheme: item.inkTheme }));
    setRevealTrigger((n) => n + 1);
    studioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const handleDownloadArchiveItem = useCallback((item: ArchiveItem) => {
    const payload = buildExportText(item.ascii, item.title, item.caption, includeColophon);
    downloadTextFile(payload, item.title);
  }, [includeColophon]);

  const handleDeleteArchiveItem = useCallback((id: string) => {
    setArchive((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const switchMode = (nextMode: StudioMode) => {
    setMode(nextMode);
    setArchiveSnapshotMode(false);
    setEditedLines(null);
    setErrorMessage(null);
    setShowCompare(false);
    if (nextMode === "image") {
      if (activeSampleId) {
        const s = SAMPLE_IMAGES.find((item) => item.id === activeSampleId);
        if (s) {
          setTitle(s.title);
          setCaption(s.caption);
        }
      }
    } else if (ideaResult) {
      setTitle(ideaResult.title);
      setCaption(ideaResult.caption);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F2] text-[#141413] flex flex-col">
      {/* Top Bar Contract: 3 exact zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#F5F5F2]/95 backdrop-blur-sm border-b border-[#DDDDD6]">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            className="font-editorial text-2xl font-normal tracking-tight text-[#141413] whitespace-nowrap shrink-0"
          >
            Aksara
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[#4F4F48]">
            <a
              href="#studio"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Studio
            </a>
            <a
              href="#filosofi"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Filosofi
            </a>
            <a
              href="#galeri"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Galeri
            </a>
            <a
              href="#arsip"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Arsip
            </a>
          </nav>

          <button
            type="button"
            onClick={handleDownloadTxt}
            disabled={!activeAsciiText}
            className="px-4 py-2 text-xs font-medium bg-[#141413] text-[#F5F5F2] hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
          >
            Unduh .txt
          </button>
        </div>
      </header>

      <main id="beranda" className="flex-1">
        {/* Compact Editorial Hero */}
        <section className="max-w-[1280px] mx-auto px-6 md:px-10 pt-10 pb-8 md:pt-14 md:pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7">
              <p className="text-xs text-[#66665E] mb-3 tracking-wide">
                Studio Tipografi Konkret · Gambar &amp; Ide Liar
              </p>
              <h1
                className="font-editorial font-normal tracking-tight text-[#141413] leading-[1.06] text-balance"
                style={{ fontSize: "clamp(2.25rem, 4.2vw, 3.6rem)" }}
              >
                Seni cahaya dari karakter tunggal.
              </h1>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-4 lg:pb-1">
              <p className="text-sm md:text-[15px] leading-relaxed text-[#4F4F48] max-w-md">
                Menerjemahkan foto favorit maupun gagasan liar Anda ke dalam kisi karakter monospaced—interaktif di kanvas, jujur pada kepadatan tinta, dan siap diunduh sebagai teks murni.
              </p>
              <div className="flex flex-wrap items-center gap-5 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    switchMode("image");
                    studioRef.current?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="font-medium text-[#1D4ED8] underline underline-offset-4 hover:text-[#141413] transition-colors whitespace-nowrap"
                >
                  Olah Gambar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    switchMode("idea");
                    studioRef.current?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="font-medium text-[#141413] underline underline-offset-4 decoration-[#C4C4BC] hover:decoration-[#141413] transition-colors whitespace-nowrap"
                >
                  Wujudkan Ide Liar
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Primary Interactive Studio */}
        <section
          id="studio"
          ref={studioRef}
          className="max-w-[1280px] mx-auto px-6 md:px-10 pb-20 scroll-mt-16"
        >
          {/* Studio Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 py-3.5 border-y border-[#DDDDD6] mb-6">
            {/* Functional Mode Switcher (Segmented Control) */}
            <div className="inline-flex items-center p-1 bg-[#E9E9E3]">
              <button
                type="button"
                onClick={() => switchMode("image")}
                className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === "image"
                    ? "bg-white text-[#141413] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[#575750] hover:text-[#141413]"
                }`}
              >
                Dari Gambar
              </button>
              <button
                type="button"
                onClick={() => switchMode("idea")}
                className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === "idea"
                    ? "bg-white text-[#141413] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[#575750] hover:text-[#141413]"
                }`}
              >
                Dari Ide Liar
              </button>
            </div>

            {/* Export & Playback Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <label className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#575750] mr-2 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={includeColophon}
                  onChange={(e) => setIncludeColophon(e.target.checked)}
                  className="accent-[#141413] w-3.5 h-3.5"
                />
                <span>Sertakan judul</span>
              </label>

              <button
                type="button"
                onClick={() => setRevealTrigger((n) => n + 1)}
                disabled={!activeAsciiText}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D4D4CC] bg-white text-[#141413] hover:border-[#141413] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
                title="Mainkan animasi cetak baris demi baris"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Cetak Ulang</span>
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                disabled={!activeAsciiText}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D4D4CC] bg-white text-[#141413] hover:border-[#141413] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#1D4ED8]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Tersalin" : "Salin"}</span>
              </button>

              <button
                type="button"
                onClick={handleSaveToArchive}
                disabled={!activeAsciiText}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D4D4CC] bg-white text-[#141413] hover:border-[#141413] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                {savedNotice ? (
                  <Check className="w-3.5 h-3.5 text-[#1D4ED8]" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5" />
                )}
                <span>{savedNotice ? "Tersimpan" : "Simpan"}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={!activeAsciiText}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D4D4CC] bg-white text-[#141413] hover:border-[#141413] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                <FileImage className="w-3.5 h-3.5" />
                <span>PNG</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadTxt}
                disabled={!activeAsciiText}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#141413] text-[#F5F5F2] hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh .txt</span>
              </button>
            </div>
          </div>

          {/* 2-Column Studio Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-8 items-start">
            <StudioControls
              mode={mode}
              settings={settings}
              activeSampleId={activeSampleId}
              uploadedFileName={uploadedFileName}
              isAnalyzingImage={isAnalyzingImage}
              canAnalyzeImage={Boolean(sourceImageUrl) && mode === "image" && !archiveSnapshotMode}
              onImageFile={handleImageFile}
              onSelectSample={handleSelectSample}
              onAnalyzeImage={handleAnalyzeImage}
              onSettingsChange={handleSettingsChange}
              ideaPrompt={ideaPrompt}
              ideaStyle={ideaStyle}
              ideaCreativity={ideaCreativity}
              ideaWidth={ideaWidth}
              isGeneratingIdea={isGeneratingIdea}
              hasIdeaResult={Boolean(ideaResult)}
              onIdeaPromptChange={setIdeaPrompt}
              onIdeaStyleChange={setIdeaStyle}
              onIdeaCreativityChange={setIdeaCreativity}
              onIdeaWidthChange={setIdeaWidth}
              onGenerateIdea={handleGenerateIdea}
              interactTool={interactTool}
              brushChar={brushChar}
              brushSize={brushSize}
              onInteractToolChange={setInteractTool}
              onBrushCharChange={setBrushChar}
              onBrushSizeChange={setBrushSize}
            />

            <AsciiStage
              lines={activeLines}
              colorLines={
                mode === "image" && !archiveSnapshotMode && !editedLines
                  ? imageRender.colorLines
                  : undefined
              }
              colorMode={settings.colorMode && mode === "image" && !archiveSnapshotMode}
              theme={activeTheme}
              title={title}
              caption={caption}
              rampLabel={activeRampLabel}
              fontSize={settings.fontSize}
              lineHeight={settings.lineHeight}
              interactTool={interactTool}
              brushChar={brushChar}
              brushSize={brushSize}
              sourceImageUrl={mode === "image" && !archiveSnapshotMode ? sourceImageUrl : null}
              showCompare={showCompare}
              isLoading={isGeneratingIdea}
              loadingLabel="Menerjemahkan ide menjadi karakter..."
              errorMessage={errorMessage}
              onRetry={mode === "idea" ? () => handleGenerateIdea(false) : undefined}
              revealTrigger={revealTrigger}
              hasBrushEdits={Boolean(editedLines)}
              onTitleChange={setTitle}
              onCaptionChange={setCaption}
              onPaintCell={handlePaintCell}
              onStrokeEnd={() => {}}
              onResetBrush={() => setEditedLines(null)}
              onFontSizeChange={(size) => handleSettingsChange({ fontSize: size })}
              onToggleCompare={() => setShowCompare((prev) => !prev)}
            />
          </div>
        </section>

        {/* Philosophy Section */}
        <section
          id="filosofi"
          className="max-w-[1280px] mx-auto px-6 md:px-10 py-20 border-t border-[#DDDDD6]"
        >
          <div className="max-w-2xl mb-12">
            <h2 className="font-editorial text-3xl md:text-4xl tracking-tight text-[#141413] text-balance">
              Filosofi pengurangan yang disengaja
            </h2>
            <p className="text-[15px] leading-relaxed text-[#4F4F48] mt-3">
              Sebelum piksel warna mendominasi layar, manusia bercerita melalui jarak antar huruf dan ketebalan pita tinta. Aksara merayakan kembali keheningan bentuk itu.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {PHILOSOPHY_PILLARS.map((pillar) => (
              <div key={pillar.num} className="flex flex-col gap-2.5 pt-4 border-t border-[#C8C8C0]">
                <h3 className="font-editorial text-xl text-[#141413]">
                  <span className="font-mono text-sm text-[#6B6B63] mr-2 tabular-nums">
                    {pillar.num}
                  </span>
                  {pillar.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#4F4F48]">{pillar.body}</p>
              </div>
            ))}
          </div>

          <DensitySpecimen />
        </section>

        {/* Curated Gallery Section */}
        <section
          id="galeri"
          className="max-w-[1280px] mx-auto px-6 md:px-10 py-20 border-t border-[#DDDDD6]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-editorial text-3xl md:text-4xl tracking-tight text-[#141413] text-balance">
                Spesimen Contoh
              </h2>
              <p className="text-sm text-[#575750] mt-2 max-w-xl">
                Pilih salah satu studi foto monokrom di bawah untuk langsung mengolahnya dengan tangga karakter berbeda di dalam studio.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {SAMPLE_IMAGES.map((sample) => (
              <article key={sample.id} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => handleSelectSample(sample.id)}
                  className="aspect-[4/3] w-full overflow-hidden border border-[#DCDCD4] bg-[#E8E8E2] mb-4"
                >
                  <img
                    src={sample.src}
                    alt={sample.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover grayscale contrast-110 transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </button>
                <div className="flex items-baseline justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleSelectSample(sample.id)}
                    className="font-editorial text-xl text-[#141413] hover:text-[#1D4ED8] transition-colors text-left"
                  >
                    {sample.title}
                  </button>
                </div>
                <p className="text-xs text-[#6B6B63] mt-1">{sample.category}</p>
                <p className="text-sm text-[#4F4F48] mt-2 leading-relaxed">{sample.caption}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Local Archive Section */}
        <ArchiveSection
          items={archive}
          onLoadItem={handleLoadArchiveItem}
          onDownloadItem={handleDownloadArchiveItem}
          onDeleteItem={handleDeleteArchiveItem}
        />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#DDDDD6] py-10 mt-10">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#66665E]">
          <div className="flex items-center gap-3">
            <span className="font-editorial text-base text-[#141413]">Aksara</span>
            <span aria-hidden="true">·</span>
            <span>Studio Seni ASCII &amp; Tipografi Konkret</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#studio" className="hover:text-[#141413] transition-colors">
              Studio
            </a>
            <a href="#filosofi" className="hover:text-[#141413] transition-colors">
              Filosofi
            </a>
            <a href="#galeri" className="hover:text-[#141413] transition-colors">
              Galeri
            </a>
            <a href="#arsip" className="hover:text-[#141413] transition-colors">
              Arsip
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
