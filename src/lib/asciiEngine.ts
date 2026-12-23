import type { AsciiRenderResult, AsciiSettings, InkTheme } from "../types/ascii";
import { RAMPS } from "./catalog";

export function getActiveRampChars(settings: AsciiSettings): string {
  if (settings.rampId === "custom") {
    const cleaned = settings.customChars;
    return cleaned.length >= 2 ? cleaned : " .:-=+*#%@";
  }
  const found = RAMPS.find((r) => r.id === settings.rampId);
  return found ? found.chars : " .:-=+*#%@";
}

function clampByte(v: number): number {
  if (v < 0) return 0;
  if (v > 255) return 255;
  return v;
}

function adjustLuminance(
  lum: number,
  contrast: number,
  brightness: number,
  gamma: number
): number {
  // Contrast factor formula (-100..100 mapped safely)
  const c = (contrast / 100) * 255;
  const factor = (259 * (c + 255)) / (255 * (259 - c));
  let val = factor * (lum - 128) + 128 + brightness * 1.4;
  val = clampByte(val) / 255;
  val = Math.pow(val, 1 / Math.max(0.25, gamma));
  return clampByte(val * 255);
}

function renderBraille(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  settings: AsciiSettings
): AsciiRenderResult {
  const cols = Math.max(24, Math.min(180, Math.round(settings.columns)));
  const pxW = cols * 2;
  const imgRatio = img.naturalHeight / Math.max(1, img.naturalWidth);
  const pxHRaw = Math.round(pxW * imgRatio * (settings.aspectRatio / 0.5));
  const pxH = Math.max(8, Math.ceil(pxHRaw / 4) * 4);
  const rows = pxH / 4;

  ctx.canvas.width = pxW;
  ctx.canvas.height = pxH;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, pxW, pxH);
  ctx.drawImage(img, 0, 0, pxW, pxH);

  const imageData = ctx.getImageData(0, 0, pxW, pxH).data;
  const lumGrid = new Float32Array(pxW * pxH);

  for (let i = 0; i < pxW * pxH; i += 1) {
    const r = imageData[i * 4];
    const g = imageData[i * 4 + 1];
    const b = imageData[i * 4 + 2];
    const baseLum = 0.299 * r + 0.587 * g + 0.114 * b;
    let adj = adjustLuminance(baseLum, settings.contrast, settings.brightness, settings.gamma);
    if (settings.invert) adj = 255 - adj;
    lumGrid[i] = adj;
  }

  // Always apply light Floyd-Steinberg for crisp Braille gradients when enabled, else threshold
  if (settings.dither) {
    for (let y = 0; y < pxH; y += 1) {
      for (let x = 0; x < pxW; x += 1) {
        const idx = y * pxW + x;
        const oldVal = lumGrid[idx];
        const newVal = oldVal < 128 ? 0 : 255;
        const err = oldVal - newVal;
        lumGrid[idx] = newVal;
        if (x + 1 < pxW) lumGrid[idx + 1] += err * (7 / 16);
        if (y + 1 < pxH) {
          if (x > 0) lumGrid[idx + pxW - 1] += err * (3 / 16);
          lumGrid[idx + pxW] += err * (5 / 16);
          if (x + 1 < pxW) lumGrid[idx + pxW + 1] += err * (1 / 16);
        }
      }
    }
  }

  // Braille dot bit positions in 2x4 cell
  const bitMap: Array<[number, number, number]> = [
    [0, 0, 0x01],
    [0, 1, 0x02],
    [0, 2, 0x04],
    [1, 0, 0x08],
    [1, 1, 0x10],
    [1, 2, 0x20],
    [0, 3, 0x40],
    [1, 3, 0x80],
  ];

  const lines: string[] = [];
  const colorLines: string[][] | undefined = settings.colorMode ? [] : undefined;

  for (let row = 0; row < rows; row += 1) {
    let line = "";
    const colorRow: string[] = [];
    for (let col = 0; col < cols; col += 1) {
      let code = 0x2800;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      for (const [dx, dy, bit] of bitMap) {
        const px = col * 2 + dx;
        const py = row * 4 + dy;
        const idx = py * pxW + px;
        if (lumGrid[idx] < 128) {
          code |= bit;
        }
        if (colorLines) {
          rSum += imageData[idx * 4];
          gSum += imageData[idx * 4 + 1];
          bSum += imageData[idx * 4 + 2];
        }
      }
      // Keep U+2800 (blank braille) or regular space? U+2800 guarantees identical monospace width.
      line += String.fromCharCode(code);
      if (colorLines) {
        const rAvg = Math.round(rSum / 8);
        const gAvg = Math.round(gSum / 8);
        const bAvg = Math.round(bSum / 8);
        colorRow.push(`rgb(${rAvg},${gAvg},${bAvg})`);
      }
    }
    lines.push(line);
    if (colorLines) colorLines.push(colorRow);
  }

  const text = lines.join("\n");
  return {
    text,
    lines,
    colorLines,
    width: cols,
    height: rows,
    charCount: cols * rows,
  };
}

function renderEdges(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  settings: AsciiSettings
): AsciiRenderResult {
  const cols = Math.max(24, Math.min(180, Math.round(settings.columns)));
  const imgRatio = img.naturalHeight / Math.max(1, img.naturalWidth);
  const rows = Math.max(12, Math.round(cols * imgRatio * settings.aspectRatio));

  ctx.canvas.width = cols;
  ctx.canvas.height = rows;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, cols, rows);
  ctx.drawImage(img, 0, 0, cols, rows);

  const imageData = ctx.getImageData(0, 0, cols, rows).data;
  const lum = new Float32Array(cols * rows);

  for (let i = 0; i < cols * rows; i += 1) {
    const r = imageData[i * 4];
    const g = imageData[i * 4 + 1];
    const b = imageData[i * 4 + 2];
    let val = adjustLuminance(
      0.299 * r + 0.587 * g + 0.114 * b,
      settings.contrast,
      settings.brightness,
      settings.gamma
    );
    if (settings.invert) val = 255 - val;
    lum[i] = val;
  }

  const threshold = Math.max(22, 95 - settings.contrast * 0.65);
  const lines: string[] = [];
  const colorLines: string[][] | undefined = settings.colorMode ? [] : undefined;

  for (let y = 0; y < rows; y += 1) {
    let line = "";
    const colorRow: string[] = [];
    for (let x = 0; x < cols; x += 1) {
      if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) {
        line += " ";
        if (colorLines) colorRow.push("inherit");
        continue;
      }

      const tl = lum[(y - 1) * cols + (x - 1)];
      const tc = lum[(y - 1) * cols + x];
      const tr = lum[(y - 1) * cols + (x + 1)];
      const ml = lum[y * cols + (x - 1)];
      const mr = lum[y * cols + (x + 1)];
      const bl = lum[(y + 1) * cols + (x - 1)];
      const bc = lum[(y + 1) * cols + x];
      const br = lum[(y + 1) * cols + (x + 1)];

      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.sqrt(gx * gx + gy * gy);

      let ch = " ";
      if (mag > threshold) {
        const angle = (Math.atan2(gy, gx) * 180) / Math.PI;
        const absAngle = Math.abs(angle);
        if (absAngle < 22.5 || absAngle >= 157.5) ch = "|";
        else if (absAngle >= 67.5 && absAngle < 112.5) ch = "-";
        else if ((angle > 0 && angle < 90) || (angle < -90 && angle > -180)) ch = "/";
        else ch = "\\";
      } else if (lum[y * cols + x] < 52) {
        ch = ".";
      }

      line += ch;
      if (colorLines) {
        const idx = (y * cols + x) * 4;
        colorRow.push(`rgb(${imageData[idx]},${imageData[idx + 1]},${imageData[idx + 2]})`);
      }
    }
    lines.push(line);
    if (colorLines) colorLines.push(colorRow);
  }

  return {
    text: lines.join("\n"),
    lines,
    colorLines,
    width: cols,
    height: rows,
    charCount: cols * rows,
  };
}

export function renderImageToAscii(
  img: HTMLImageElement,
  settings: AsciiSettings
): AsciiRenderResult {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return { text: "", lines: [], width: 0, height: 0, charCount: 0 };
  }

  if (settings.rampId === "braille") {
    return renderBraille(ctx, img, settings);
  }

  if (settings.rampId === "edges") {
    return renderEdges(ctx, img, settings);
  }

  const cols = Math.max(24, Math.min(180, Math.round(settings.columns)));
  const imgRatio = img.naturalHeight / Math.max(1, img.naturalWidth);
  const rows = Math.max(12, Math.round(cols * imgRatio * settings.aspectRatio));

  canvas.width = cols;
  canvas.height = rows;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, cols, rows);
  ctx.drawImage(img, 0, 0, cols, rows);

  const imageData = ctx.getImageData(0, 0, cols, rows).data;
  const lum = new Float32Array(cols * rows);

  for (let i = 0; i < cols * rows; i += 1) {
    const r = imageData[i * 4];
    const g = imageData[i * 4 + 1];
    const b = imageData[i * 4 + 2];
    const rawLum = 0.299 * r + 0.587 * g + 0.114 * b;
    let adj = adjustLuminance(rawLum, settings.contrast, settings.brightness, settings.gamma);
    // On paper (dark ink on light bg), dark pixels -> dense characters at end of ramp.
    if (settings.invert) adj = 255 - adj;
    lum[i] = adj;
  }

  const chars = getActiveRampChars(settings);
  const maxIdx = Math.max(1, chars.length - 1);
  const lines: string[] = [];
  const colorLines: string[][] | undefined = settings.colorMode ? [] : undefined;

  for (let y = 0; y < rows; y += 1) {
    let line = "";
    const colorRow: string[] = [];
    for (let x = 0; x < cols; x += 1) {
      const idx = y * cols + x;
      const clampedLum = clampByte(lum[idx]);
      // 255 (bright) -> index 0 (space), 0 (dark) -> maxIdx (dense)
      const mapped = ((255 - clampedLum) / 255) * maxIdx;
      const charIdx = Math.round(mapped);

      if (settings.dither) {
        const quantizedLum = 255 - (charIdx / maxIdx) * 255;
        const err = clampedLum - quantizedLum;
        if (x + 1 < cols) lum[idx + 1] += err * (7 / 16);
        if (y + 1 < rows) {
          if (x > 0) lum[idx + cols - 1] += err * (3 / 16);
          lum[idx + cols] += err * (5 / 16);
          if (x + 1 < cols) lum[idx + cols + 1] += err * (1 / 16);
        }
      }

      line += chars[Math.max(0, Math.min(maxIdx, charIdx))];
      if (colorLines) {
        const p = idx * 4;
        colorRow.push(`rgb(${imageData[p]},${imageData[p + 1]},${imageData[p + 2]})`);
      }
    }
    lines.push(line);
    if (colorLines) colorLines.push(colorRow);
  }

  return {
    text: lines.join("\n"),
    lines,
    colorLines,
    width: cols,
    height: rows,
    charCount: cols * rows,
  };
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gagal memuat gambar."));
    img.src = src;
  });
}

export function slugifyFilename(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "karya-aksara";
}

export function buildExportText(
  ascii: string,
  title: string,
  caption: string,
  includeColophon: boolean
): string {
  if (!includeColophon) return ascii;
  const maxWidth = Math.max(
    40,
    ...ascii.split("\n").map((line) => line.length)
  );
  const rule = "─".repeat(Math.min(maxWidth, 96));
  const dateLabel = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `${ascii}\n\n${rule}\n${title}\n${caption}\nAksara · ${dateLabel}\n`;
}

export function downloadTextFile(content: string, title: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slugifyFilename(title)}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadAsciiPosterPng(params: {
  ascii: string;
  colorLines?: string[][];
  title: string;
  caption: string;
  theme: InkTheme;
}): void {
  const { ascii, colorLines, title, caption, theme } = params;
  const lines = ascii.split("\n");
  const maxCols = Math.max(1, ...lines.map((l) => l.length));
  const rows = Math.max(1, lines.length);

  const fontSize = 14;
  const lineH = fontSize * 1.08;
  const padX = 56;
  const padTop = 56;
  const footerH = 92;

  const measureCanvas = document.createElement("canvas");
  const mCtx = measureCanvas.getContext("2d");
  if (!mCtx) return;
  mCtx.font = `${fontSize}px "IBM Plex Mono", monospace`;
  const charW = mCtx.measureText("M").width || fontSize * 0.6;

  const contentW = Math.ceil(maxCols * charW);
  const contentH = Math.ceil(rows * lineH);
  const width = Math.max(640, contentW + padX * 2);
  const height = contentH + padTop + footerH;

  const dpr = Math.min(2, window.devicePixelRatio || 2);
  const canvas = document.createElement("canvas");
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(dpr, dpr);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle archival frame
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  // Center ASCII horizontally if narrower than minimum width
  const startX = padX + Math.max(0, (width - padX * 2 - contentW) / 2);

  ctx.font = `${fontSize}px "IBM Plex Mono", monospace`;
  ctx.textBaseline = "top";

  if (colorLines && colorLines.length === rows) {
    for (let y = 0; y < rows; y += 1) {
      const line = lines[y];
      const rowColors = colorLines[y];
      for (let x = 0; x < line.length; x += 1) {
        const ch = line[x];
        if (ch === " ") continue;
        ctx.fillStyle = rowColors?.[x] || theme.fg;
        ctx.fillText(ch, startX + x * charW, padTop + y * lineH);
      }
    }
  } else {
    ctx.fillStyle = theme.fg;
    for (let y = 0; y < rows; y += 1) {
      ctx.fillText(lines[y], startX, padTop + y * lineH);
    }
  }

  // Hairline rule & colophon footer
  const ruleY = padTop + contentH + 22;
  ctx.strokeStyle = theme.border;
  ctx.beginPath();
  ctx.moveTo(padX, ruleY);
  ctx.lineTo(width - padX, ruleY);
  ctx.stroke();

  ctx.fillStyle = theme.fg;
  ctx.font = `600 16px "Fraunces", Georgia, serif`;
  ctx.fillText(title, padX, ruleY + 18);

  ctx.fillStyle = theme.muted;
  ctx.font = `400 12px "Plus Jakarta Sans", system-ui, sans-serif`;
  const truncatedCaption = caption.length > 88 ? `${caption.slice(0, 85)}...` : caption;
  ctx.fillText(truncatedCaption, padX, ruleY + 42);

  const meta = `${maxCols}×${rows} · Aksara`;
  ctx.font = `400 11px "IBM Plex Mono", monospace`;
  const metaW = ctx.measureText(meta).width;
  ctx.fillText(meta, width - padX - metaW, ruleY + 21);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugifyFilename(title)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, "image/png");
}

export interface GlyphDensityMetric {
  char: string;
  label: string;
  densityPercent: number;
}

export function measureGlyphDensities(sampleString: string): GlyphDensityMetric[] {
  const chars = Array.from(sampleString);
  const canvas = document.createElement("canvas");
  const size = 40;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  let maxRaw = 0.001;
  const raws: Array<{ char: string; fill: number }> = [];

  for (const ch of chars) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#000000";
    ctx.font = `500 28px "IBM Plex Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ch, size / 2, size / 2 + 1);

    const data = ctx.getImageData(0, 0, size, size).data;
    let ink = 0;
    for (let i = 0; i < data.length; i += 4) {
      ink += (255 - data[i]) / 255;
    }
    const fill = ink / (size * size);
    if (fill > maxRaw) maxRaw = fill;
    raws.push({ char: ch, fill });
  }

  return raws.map((item) => ({
    char: item.char,
    label: item.char === " " ? "Spasi" : item.char === "⠀" ? "Kosong" : item.char,
    densityPercent: Math.round((item.fill / maxRaw) * 100),
  }));
}
