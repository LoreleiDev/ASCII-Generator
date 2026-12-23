import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, SplitSquareHorizontal, ZoomIn, ZoomOut } from "lucide-react";
import type { InkTheme, InteractTool } from "../types/ascii";

interface AsciiStageProps {
  lines: string[];
  colorLines?: string[][];
  colorMode: boolean;
  theme: InkTheme;
  title: string;
  caption: string;
  rampLabel: string;
  fontSize: number;
  lineHeight: number;
  interactTool: InteractTool;
  brushChar: string;
  brushSize: number;
  sourceImageUrl?: string | null;
  showCompare: boolean;
  isLoading: boolean;
  loadingLabel: string;
  errorMessage: string | null;
  onRetry?: () => void;
  revealTrigger: number;
  hasBrushEdits: boolean;
  onTitleChange: (nextTitle: string) => void;
  onCaptionChange: (nextCaption: string) => void;
  onPaintCell: (row: number, col: number) => void;
  onStrokeEnd: () => void;
  onResetBrush: () => void;
  onFontSizeChange: (size: number) => void;
  onToggleCompare: () => void;
  onSaveArchive?: () => void;
}

const RIPPLE_GLYPHS = " .:-=+*#%@";

export const AsciiStage: React.FC<AsciiStageProps> = ({
  lines,
  colorLines,
  colorMode,
  theme,
  title,
  caption,
  rampLabel,
  fontSize,
  lineHeight,
  interactTool,
  brushChar,
  brushSize,
  sourceImageUrl,
  showCompare,
  isLoading,
  loadingLabel,
  errorMessage,
  onRetry,
  revealTrigger,
  hasBrushEdits,
  onTitleChange,
  onCaptionChange,
  onPaintCell,
  onStrokeEnd,
  onResetBrush,
  onFontSizeChange,
  onToggleCompare,
}) => {
  const plateRef = useRef<HTMLDivElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const isPaintingRef = useRef(false);

  const [revealedRows, setRevealedRows] = useState<number>(lines.length);
  const [splitPos, setSplitPos] = useState<number>(48);
  const [pointerCell, setPointerCell] = useState<{ row: number; col: number } | null>(null);
  const [pulseWave, setPulseWave] = useState<{ row: number; col: number; step: number } | null>(null);
  const [charRatio, setCharRatio] = useState<{ w: number; h: number }>({ w: 5.4, h: 9.4 });
  const [fitMode, setFitMode] = useState<boolean>(true);
  const [containerWidth, setContainerWidth] = useState<number>(760);

  const maxCols = useMemo(
    () => Math.max(1, ...lines.map((line) => line.length)),
    [lines]
  );
  const totalRows = lines.length;
  const charCount = useMemo(
    () => lines.reduce((sum, line) => sum + line.length, 0),
    [lines]
  );

  // Track plate container width for intelligent auto-fit font sizing
  useEffect(() => {
    const el = plateRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextW = entry.contentRect.width;
        if (nextW > 120) setContainerWidth(nextW);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const effectiveFontSize = useMemo(() => {
    if (!fitMode) return fontSize;
    const availableW = Math.max(240, containerWidth - 56);
    // IBM Plex Mono glyph advance width is ~0.60em
    const computed = availableW / (Math.max(1, maxCols) * 0.605);
    return Math.max(5.5, Math.min(13.5, Math.floor(computed * 2) / 2));
  }, [fitMode, fontSize, containerWidth, maxCols]);

  // Measure actual rendered character dimensions for precise brush & ripple coordinates
  useEffect(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.font = `400 ${effectiveFontSize}px "IBM Plex Mono", monospace`;
    const w = ctx.measureText("M").width || effectiveFontSize * 0.6;
    const h = effectiveFontSize * lineHeight;
    setCharRatio({ w, h });
  }, [effectiveFontSize, lineHeight]);

  // Typewriter print reveal effect
  useEffect(() => {
    if (revealTrigger === 0 || totalRows === 0) {
      setRevealedRows(totalRows);
      return;
    }
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setRevealedRows(totalRows);
      return;
    }

    setRevealedRows(0);
    let current = 0;
    const step = Math.max(1, Math.ceil(totalRows / 26));
    const timer = window.setInterval(() => {
      current += step;
      if (current >= totalRows) {
        setRevealedRows(totalRows);
        window.clearInterval(timer);
      } else {
        setRevealedRows(current);
      }
    }, 26);

    return () => window.clearInterval(timer);
  }, [revealTrigger, totalRows]);

  // Ensure new content is visible when revealTrigger hasn't changed
  useEffect(() => {
    if (revealTrigger === 0) {
      setRevealedRows(totalRows);
    } else if (revealedRows > totalRows) {
      setRevealedRows(totalRows);
    }
  }, [totalRows, revealTrigger, revealedRows]);

  // Optional click pulse wave in ripple mode
  useEffect(() => {
    if (!pulseWave) return;
    if (pulseWave.step > 18) {
      setPulseWave(null);
      return;
    }
    const id = window.setTimeout(() => {
      setPulseWave((prev) => (prev ? { ...prev, step: prev.step + 1 } : null));
    }, 40);
    return () => window.clearTimeout(id);
  }, [pulseWave]);

  // Stop brush painting if pointer released outside canvas
  useEffect(() => {
    const handleUp = () => {
      if (isPaintingRef.current) {
        isPaintingRef.current = false;
        onStrokeEnd();
      }
    };
    window.addEventListener("pointerup", handleUp);
    return () => window.removeEventListener("pointerup", handleUp);
  }, [onStrokeEnd]);

  const getCellFromPointer = (e: React.PointerEvent<HTMLPreElement>) => {
    const rect = preRef.current?.getBoundingClientRect();
    if (!rect || charRatio.w <= 0 || charRatio.h <= 0) return null;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const col = Math.floor(x / charRatio.w);
    const row = Math.floor(y / charRatio.h);
    if (row < 0 || col < 0 || row >= totalRows || col >= maxCols) return null;
    return { row, col };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLPreElement>) => {
    if (showCompare) return;
    const cell = getCellFromPointer(e);
    if (!cell) return;

    if (interactTool === "brush") {
      e.preventDefault();
      isPaintingRef.current = true;
      onPaintCell(cell.row, cell.col);
    } else if (interactTool === "ripple") {
      setPulseWave({ row: cell.row, col: cell.col, step: 1 });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLPreElement>) => {
    if (showCompare) return;
    const cell = getCellFromPointer(e);
    setPointerCell(cell);
    if (cell && isPaintingRef.current && interactTool === "brush") {
      onPaintCell(cell.row, cell.col);
    }
  };

  const handlePointerLeave = () => {
    setPointerCell(null);
  };

  const displayLines = useMemo(() => {
    const visibleSlice = lines.slice(0, Math.min(totalRows, revealedRows));
    if (interactTool !== "ripple" || (!pointerCell && !pulseWave)) {
      return visibleSlice;
    }

    return visibleSlice.map((line, r) => {
      let out = "";
      for (let c = 0; c < line.length; c += 1) {
        let ch = line[c];
        if (pointerCell) {
          const dr = (r - pointerCell.row) * 1.9;
          const dc = c - pointerCell.col;
          const dist = Math.sqrt(dr * dr + dc * dc);
          if (dist < 6.5) {
            const wave = Math.sin(dist * 1.15);
            if (wave > 0.35 && ch !== " ") {
              const idx = Math.min(
                RIPPLE_GLYPHS.length - 1,
                Math.max(1, Math.floor(((6.5 - dist) / 6.5) * RIPPLE_GLYPHS.length))
              );
              ch = RIPPLE_GLYPHS[idx];
            } else if (dist < 2.2) {
              ch = ch === " " ? "." : " ";
            }
          }
        }
        if (pulseWave) {
          const dr = (r - pulseWave.row) * 1.9;
          const dc = c - pulseWave.col;
          const dist = Math.sqrt(dr * dr + dc * dc);
          const ringDist = Math.abs(dist - pulseWave.step * 2.1);
          if (ringDist < 1.6) {
            ch = ringDist < 0.7 ? "@" : "+";
          }
        }
        out += ch;
      }
      return out;
    });
  }, [lines, totalRows, revealedRows, interactTool, pointerCell, pulseWave]);

  const useColorSpanRender =
    colorMode &&
    Boolean(colorLines) &&
    colorLines!.length === totalRows &&
    !showCompare &&
    interactTool !== "ripple";

  return (
    <div className="flex flex-col">
      {/* Archival Specimen Plate */}
      <div
        ref={plateRef}
        className="relative w-full min-h-[440px] md:min-h-[540px] flex flex-col justify-between transition-colors duration-200 border"
        style={{
          backgroundColor: theme.bg,
          color: theme.fg,
          borderColor: theme.border,
        }}
      >
        {/* Minimal corner toolbar directly on the plate */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b text-xs"
          style={{ borderColor: theme.border, color: theme.muted }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="whitespace-nowrap shrink-0 font-medium" style={{ color: theme.fg }}>
              {theme.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap shrink-0 tabular-nums font-mono">
              {maxCols} × {totalRows}
            </span>
            {interactTool === "brush" && (
              <>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap shrink-0" style={{ color: theme.accent }}>
                  Kuas aktif: &ldquo;{brushChar === " " ? "Spasi" : brushChar}&rdquo; ({brushSize}px)
                </span>
              </>
            )}
            {interactTool === "ripple" && (
              <>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap shrink-0" style={{ color: theme.accent }}>
                  Arahkan &amp; klik kanvas
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {hasBrushEdits && (
              <button
                type="button"
                onClick={onResetBrush}
                className="inline-flex items-center gap-1 px-2 py-1 rounded hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
                style={{ color: theme.fg }}
                title="Hapus coretan kuas"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Pulihkan</span>
              </button>
            )}
            {sourceImageUrl && (
              <button
                type="button"
                onClick={onToggleCompare}
                className="inline-flex items-center gap-1 px-2 py-1 rounded transition-colors whitespace-nowrap shrink-0"
                style={{
                  color: showCompare ? theme.bg : theme.fg,
                  backgroundColor: showCompare ? theme.fg : "transparent",
                }}
              >
                <SplitSquareHorizontal className="w-3.5 h-3.5" />
                <span>Bandingkan</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setFitMode((prev) => !prev)}
              className="px-2 py-1 rounded transition-colors whitespace-nowrap shrink-0"
              style={{
                color: fitMode ? theme.bg : theme.fg,
                backgroundColor: fitMode ? theme.fg : "transparent",
              }}
            >
              Pas Layar
            </button>
            <button
              type="button"
              aria-label="Perkecil teks"
              onClick={() => {
                setFitMode(false);
                onFontSizeChange(Math.max(5.5, Number((effectiveFontSize - 1).toFixed(1))));
              }}
              className="p-1 rounded hover:opacity-75 transition-opacity"
              style={{ color: theme.fg }}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono tabular-nums w-8 text-center" style={{ color: theme.fg }}>
              {effectiveFontSize.toFixed(0)}px
            </span>
            <button
              type="button"
              aria-label="Perbesar teks"
              onClick={() => {
                setFitMode(false);
                onFontSizeChange(Math.min(18, Number((effectiveFontSize + 1).toFixed(1))));
              }}
              className="p-1 rounded hover:opacity-75 transition-opacity"
              style={{ color: theme.fg }}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Main Canvas Viewport */}
        <div className="relative flex-1 flex items-center justify-center p-5 md:p-7 overflow-auto ascii-scroll">
          {isLoading ? (
            <div className="py-20 text-center max-w-md mx-auto">
              <div
                className="font-mono text-sm tracking-widest mb-4 select-none opacity-80"
                style={{ color: theme.fg }}
              >
                · : - = + * # @ * + = - : ·
              </div>
              <p className="font-editorial text-xl mb-1.5" style={{ color: theme.fg }}>
                {loadingLabel || "Menyusun kepadatan karakter..."}
              </p>
              <p className="text-sm" style={{ color: theme.muted }}>
                Setiap spasi dan tanda baca sedang dirangkai menjadi bayangan.
              </p>
            </div>
          ) : errorMessage ? (
            <div className="py-16 text-center max-w-md mx-auto">
              <p className="font-editorial text-xl mb-2" style={{ color: theme.fg }}>
                Komposisi belum dapat dirender
              </p>
              <p className="text-sm mb-5" style={{ color: theme.muted }}>
                {errorMessage}
              </p>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="px-4 py-2 text-xs font-medium rounded-md transition-opacity hover:opacity-90"
                  style={{ backgroundColor: theme.fg, color: theme.bg }}
                >
                  Coba Lagi
                </button>
              )}
            </div>
          ) : totalRows === 0 ? (
            <div className="py-20 text-center max-w-sm mx-auto">
              <p className="font-editorial text-xl mb-2" style={{ color: theme.fg }}>
                Kanvas masih kosong
              </p>
              <p className="text-sm" style={{ color: theme.muted }}>
                Unggah foto dari komputer Anda atau tuliskan sebuah ide liar di panel kiri untuk memulai.
              </p>
            </div>
          ) : (
            <div className="relative inline-block">
              <pre
                ref={preRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerLeave={handlePointerLeave}
                className={`ascii-stage-text select-text m-0 ${
                  interactTool === "brush" && !showCompare
                    ? "cursor-crosshair"
                    : interactTool === "ripple" && !showCompare
                    ? "cursor-pointer"
                    : "cursor-text"
                }`}
                style={{
                  fontSize: `${effectiveFontSize}px`,
                  lineHeight: lineHeight,
                  color: theme.fg,
                }}
              >
                {useColorSpanRender
                  ? displayLines.map((line, r) => (
                      <React.Fragment key={r}>
                        {Array.from(line).map((ch, c) => (
                          <span
                            key={c}
                            style={{ color: colorLines?.[r]?.[c] || theme.fg }}
                          >
                            {ch}
                          </span>
                        ))}
                        {r < displayLines.length - 1 ? "\n" : null}
                      </React.Fragment>
                    ))
                  : displayLines.join("\n")}
              </pre>

              {/* Interactive Before / After comparison overlay */}
              {showCompare && sourceImageUrl && (
                <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
                  <div
                    className="absolute inset-0"
                    style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                  >
                    <img
                      src={sourceImageUrl}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-fill grayscale contrast-110"
                    />
                  </div>
                  <div
                    className="absolute inset-y-0 w-px"
                    style={{
                      left: `${splitPos}%`,
                      backgroundColor: theme.accent,
                    }}
                  />
                  <div className="absolute bottom-3 left-3 px-2 py-0.5 text-[11px] font-medium bg-black/75 text-white">
                    Asli
                  </div>
                  <div className="absolute bottom-3 right-3 px-2 py-0.5 text-[11px] font-medium bg-black/75 text-white">
                    ASCII
                  </div>
                </div>
              )}

              {showCompare && sourceImageUrl && (
                <input
                  type="range"
                  aria-label="Geser pembanding gambar asli dan ASCII"
                  min={0}
                  max={100}
                  value={splitPos}
                  onChange={(e) => setSplitPos(Number(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                />
              )}
            </div>
          )}
        </div>

        {/* Quiet archival bottom ruler */}
        <div
          className="px-4 py-2 border-t flex items-center justify-between text-[11px]"
          style={{ borderColor: theme.border, color: theme.muted }}
        >
          <span className="truncate">
            {rampLabel}
            {colorMode ? " · Warna Asli" : " · Monokrom"}
          </span>
          <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
            {charCount.toLocaleString("id-ID")} karakter
          </span>
        </div>
      </div>

      {/* Editable Museum Colophon Metadata (Zero-Pill, unboxed typography) */}
      <div className="pt-4 pb-2 flex flex-col gap-1.5 border-b border-[#DDDDD6]">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            aria-label="Judul karya"
            placeholder="Judul karya..."
            className="font-editorial text-2xl font-normal tracking-tight text-[#141413] bg-transparent border-0 p-0 focus:ring-0 focus:outline-none min-w-0 flex-1 placeholder:text-[#9C9C94]"
          />
          <div className="flex items-center gap-2 text-xs text-[#66665E] shrink-0">
            <span className="font-mono tabular-nums">
              {maxCols}×{totalRows}
            </span>
            <span aria-hidden="true">·</span>
            <span>{rampLabel}</span>
          </div>
        </div>
        <input
          type="text"
          value={caption}
          onChange={(e) => onCaptionChange(e.target.value)}
          aria-label="Catatan kuratorial karya"
          placeholder="Tambahkan catatan singkat atau filosofi karya..."
          className="text-sm text-[#575750] bg-transparent border-0 p-0 focus:ring-0 focus:outline-none w-full placeholder:text-[#9C9C94]"
        />
      </div>
    </div>
  );
};
