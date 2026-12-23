import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const CHARSET_DESCRIPTIONS = {
  classic:
    "Gunakan tangga karakter ASCII klasik berdasarkan kepadatan optik dari terang ke gelap: ' .:-=+*#%@'",
  minimal:
    "Gunakan karakter sangat hemat dan puitis: ' .,:oO@' sehingga banyak ruang negatif (whitespace) yang bernapas.",
  blocks:
    "Gunakan blok bayangan Unicode tegas seperti ' ░▒▓█' dipadukan dengan sedikit titik/spasi untuk siluet grafis dramatis.",
  editorial:
    "Gunakan garis arsitektural dan tipografi halus: ' .,-~_/|\\()[]{}:;=+*#' untuk rasa gambar teknik / cetakan etsa.",
  braille:
    "Gunakan karakter Braille Unicode padat (⠀ ⠄ ⠆ ⠖ ⠶ ⠷ ⠿ ⣿) atau titik-titik presisi tinggi untuk tekstur halus seperti litografi.",
};

const CREATIVITY_DESCRIPTIONS = {
  faithful:
    "Bangun siluet yang sangat dikenali, proporsional, jelas dibaca, dan setia pada objek yang diminta.",
  surreal:
    "Berikan sentuhan surealis dan magis pada komposisi — misalnya skala yang kontras, atmosfer mimpi, atau hubungan ruang tak terduga.",
  abstract:
    "Tafsirkan ide menjadi puisi konkret dan komposisi geometris abstrak yang menonjolkan ritme, kontras, dan kepadatan teks.",
};

function sanitizeAsciiBlock(raw: string, targetWidth: number): string {
  const cleaned = raw
    .replace(/\r\n/g, "\n")
    .replace(/^```[\w]*\n?/, "")
    .replace(/\n?```$/, "")
    .replace(/\t/g, "  ");

  const lines = cleaned.split("\n");

  // Trim leading/trailing completely empty lines while preserving internal spacing
  while (lines.length > 0 && lines[0].trim() === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();

  const maxAllowed = Math.max(targetWidth, 110);
  const clamped = lines.slice(0, 60).map((line) => {
    const trimmedRight = line.replace(/\s+$/, "");
    return trimmedRight.length > maxAllowed
      ? trimmedRight.slice(0, maxAllowed)
      : trimmedRight;
  });

  return clamped.join("\n");
}

function getReadableApiError(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message:
        "Kunci API layanan belum tersedia. Periksa konfigurasi Secrets pada panel pengaturan.",
    };
  }
  if (lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return {
      status: 429,
      message:
        "Batas penggunaan sementara telah tercapai. Tunggu beberapa saat lalu coba lagi.",
    };
  }
  if (lower.includes("403") || lower.includes("permission_denied") || lower.includes("api_key_invalid")) {
    return {
      status: 403,
      message:
        "Akses layanan tidak valid. Periksa kunci API di panel Settings > Secrets.",
    };
  }
  if (lower.includes("404") || lower.includes("not_found")) {
    return {
      status: 404,
      message: "Model pemrosesan tidak ditemukan. Silakan coba beberapa saat lagi.",
    };
  }
  return {
    status: 500,
    message: "Gagal merender ide menjadi ASCII. Silakan coba lagi atau perjelas deskripsi ide.",
  };
}

async function createInteractionWithRetry(
  params: Parameters<typeof ai.interactions.create>[0] & { stream?: false }
) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await ai.interactions.create({ ...params, stream: false });
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      const isTransient = msg.includes("503") || msg.includes("unavailable") || msg.includes("timeout");
      if (!isTransient || attempt === 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/generate-ascii", async (req, res) => {
    const rawIdea = typeof req.body?.idea === "string" ? req.body.idea.trim() : "";
    const rawStyle = typeof req.body?.charsetStyle === "string" ? req.body.charsetStyle : "classic";
    const rawCreativity = typeof req.body?.creativity === "string" ? req.body.creativity : "faithful";
    const rawWidth = Number(req.body?.width);
    const variationSeed = Number.isFinite(Number(req.body?.seed)) ? Number(req.body.seed) : undefined;

    if (!rawIdea || rawIdea.length < 3) {
      res.status(400).json({
        error: "Tuliskan ide liar minimal 3 karakter agar dapat diubah menjadi karya ASCII.",
      });
      return;
    }

    if (rawIdea.length > 600) {
      res.status(400).json({
        error: "Deskripsi ide terlalu panjang (maksimal 600 karakter).",
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error:
          "Kunci API layanan belum tersedia. Periksa konfigurasi Secrets pada panel pengaturan.",
      });
      return;
    }

    const width = Number.isFinite(rawWidth) ? Math.min(96, Math.max(44, Math.round(rawWidth))) : 68;
    const height = Math.round(width * 0.44);
    const styleKey = rawStyle in CHARSET_DESCRIPTIONS ? rawStyle : "classic";
    const creativityKey = rawCreativity in CREATIVITY_DESCRIPTIONS ? rawCreativity : "faithful";

    const systemInstruction = [
      "Anda adalah seorang seniman tipografi konkret dan master seni ASCII bergaya cetakan arsip.",
      "Tugas Anda adalah menggubah ide pengguna menjadi komposisi seni ASCII monospaced yang memukau, terbaca jelas, artistik, dan seimbang secara optik.",
      "",
      "Aturan komposisi wajib:",
      `- Lebar kanvas sekitar ${width} karakter per baris.`,
      `- Tinggi kanvas sekitar ${height} hingga ${height + 6} baris.`,
      "- Gunakan baris dengan karakter spasi yang akurat untuk menjaga proporsi gambar. Ingat karakter monospaced kira-kira 2x lebih tinggi daripada lebarnya, jadi jangan membuat objek terlalu lonjong ke atas.",
      "- Jangan membungkus hasil ASCII dengan markdown backticks (```) di dalam field json.",
      "- Jangan menambahkan komentar penjelasan di dalam gambar ASCII.",
      "- Utamakan kontras siluet, ruang negatif (whitespace), tekstur cahaya, dan keseimbangan komposisi seperti karya galeri.",
      "- Tulis title (2-5 kata) dan caption (1 kalimat pendek puitis tentang filosofi bentuk atau atmosfer karya) dalam Bahasa Indonesia.",
      "- Pilih recommendedInk dari salah satu nilai: 'paper', 'obsidian', 'amber', atau 'blueprint' yang paling cocok dengan suasana ide.",
      `- Gaya karakter: ${CHARSET_DESCRIPTIONS[styleKey as keyof typeof CHARSET_DESCRIPTIONS]}`,
      `- Pendekatan artistik: ${CREATIVITY_DESCRIPTIONS[creativityKey as keyof typeof CREATIVITY_DESCRIPTIONS]}`,
    ].join("\n");

    try {
      const interaction = await createInteractionWithRetry({
        model: "gemini-helium",
        input: `Wujudkan ide liar berikut menjadi karya seni ASCII beresolusi karakter ${width} kolom:\n\n"${rawIdea}"`,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: "medium",
          ...(variationSeed !== undefined ? { seed: Math.abs(Math.floor(variationSeed)) % 100000 } : {}),
        },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string", description: "Judul karya singkat 2-5 kata dalam Bahasa Indonesia." },
              caption: { type: "string", description: "Satu kalimat kuratorial puitis tentang karya." },
              mood: { type: "string", description: "Suasana karya dalam 1-2 kata." },
              recommendedInk: {
                type: "string",
                enum: ["paper", "obsidian", "amber", "blueprint"],
                description: "Tema kertas dan tinta paling sesuai.",
              },
              ascii: {
                type: "string",
                description: "Seni ASCII murni dengan karakter newline (\\n) tanpa markdown fence.",
              },
            },
            required: ["title", "caption", "mood", "recommendedInk", "ascii"],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || "";
      if (!rawText) {
        throw new Error("Respons kosong dari model.");
      }

      const parsed = JSON.parse(rawText) as {
        title?: string;
        caption?: string;
        mood?: string;
        recommendedInk?: string;
        ascii?: string;
      };

      const ascii = sanitizeAsciiBlock(parsed.ascii || "", width);
      if (!ascii || ascii.split("\n").length < 5) {
        throw new Error("Hasil ASCII terlalu pendek untuk ditampilkan.");
      }

      const allowedInk = new Set(["paper", "obsidian", "amber", "blueprint"]);
      const recommendedInk = allowedInk.has(parsed.recommendedInk || "")
        ? parsed.recommendedInk
        : "paper";

      res.json({
        title: (parsed.title || "Komposisi Tanpa Judul").trim().slice(0, 80),
        caption: (parsed.caption || "Sebuah bentuk yang lahir dari kepadatan dan jeda.").trim().slice(0, 220),
        mood: (parsed.mood || "Kontemplatif").trim().slice(0, 32),
        recommendedInk,
        ascii,
      });
    } catch (err) {
      const formatted = getReadableApiError(err);
      console.error("[generate-ascii]", err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/analyze-image", async (req, res) => {
    const rawData = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64 : "";
    const rawMime = typeof req.body?.mimeType === "string" ? req.body.mimeType : "image/jpeg";
    const allowedMimes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

    if (!rawData || rawData.length > 8_000_000) {
      res.status(400).json({ error: "Data gambar tidak valid atau terlalu besar." });
      return;
    }

    if (!allowedMimes.has(rawMime)) {
      res.status(400).json({ error: "Format gambar belum didukung. Gunakan JPG, PNG, atau WebP." });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "Kunci API layanan belum tersedia. Periksa konfigurasi Secrets pada panel pengaturan.",
      });
      return;
    }

    const cleanBase64 = rawData.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");

    try {
      const interaction = await createInteractionWithRetry({
        model: "gemini-helium",
        input: [
          {
            type: "image",
            mime_type: rawMime,
            data: cleanBase64,
          },
          {
            type: "text",
            text: "Amati foto ini sebagai kurator seni cetak & ASCII. Berikan judul puitis singkat, satu kalimat catatan kuratorial tentang cahaya dan bentuknya, serta rekomendasi setelan terbaik untuk mengubahnya menjadi seni ASCII yang tajam dan berkarakter.",
          },
        ],
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              caption: { type: "string" },
              recommendedRamp: {
                type: "string",
                enum: ["classic", "detailed", "blocks", "typography", "minimal", "braille", "edges"],
              },
              recommendedContrast: { type: "integer" },
              recommendedInvert: { type: "boolean" },
              recommendedInk: {
                type: "string",
                enum: ["paper", "obsidian", "amber", "blueprint"],
              },
            },
            required: [
              "title",
              "caption",
              "recommendedRamp",
              "recommendedContrast",
              "recommendedInvert",
              "recommendedInk",
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || "";
      const parsed = JSON.parse(rawText) as {
        title?: string;
        caption?: string;
        recommendedRamp?: string;
        recommendedContrast?: number;
        recommendedInvert?: boolean;
        recommendedInk?: string;
      };

      res.json({
        title: (parsed.title || "Studi Cahaya").trim().slice(0, 80),
        caption: (parsed.caption || "Diterjemahkan dari nada gelap menuju ketiadaan tinta.").trim().slice(0, 220),
        recommendedRamp: parsed.recommendedRamp || "classic",
        recommendedContrast: Math.max(-40, Math.min(60, Number(parsed.recommendedContrast) || 12)),
        recommendedInvert: Boolean(parsed.recommendedInvert),
        recommendedInk: parsed.recommendedInk || "paper",
      });
    } catch (err) {
      const formatted = getReadableApiError(err);
      console.error("[analyze-image]", err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build tidak ditemukan.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Aksara server aktif pada http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Gagal menjalankan server:", err);
  process.exit(1);
});
