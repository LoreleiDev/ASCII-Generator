import type {
  AsciiSettings,
  IdeaPreset,
  InkTheme,
  InkThemeId,
  RampDefinition,
  SampleImage,
} from "../types/ascii";

export const RAMPS: RampDefinition[] = [
  {
    id: "classic",
    label: "Klasik",
    chars: " .:-=+*#%@",
    description: "Tangga 10 karakter standar dengan gradasi seimbang.",
  },
  {
    id: "detailed",
    label: "Detail Tinggi",
    chars: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    description: "70 karakter halus untuk potret dan tekstur fotografi.",
  },
  {
    id: "blocks",
    label: "Blok Tegas",
    chars: " ░▒▓█",
    description: "Blok naungan grafis untuk poster kontras kuat.",
  },
  {
    id: "typography",
    label: "Tipografi",
    chars: " .,:;i1tfLCG08@",
    description: "Rasa huruf cetak tegas dengan keseimbangan putih-hitam.",
  },
  {
    id: "minimal",
    label: "Minimal",
    chars: " .oO@",
    description: "Lima karakter hemat untuk komposisi puitis.",
  },
  {
    id: "braille",
    label: "Braille",
    chars: "⠀⠄⠆⠖⠶⠷⠿⣿",
    description: "Pemetaan sub-piksel 2×4 untuk ketajaman litografi.",
  },
  {
    id: "edges",
    label: "Garis Tepi",
    chars: " /|\\-_",
    description: "Deteksi tepi Sobel untuk gambar garis arsitektural.",
  },
  {
    id: "custom",
    label: "Kustom",
    chars: " .:-=+*#%@",
    description: "Susun sendiri tangga karakter dari terang ke gelap.",
  },
];

export const INK_THEMES: Record<InkThemeId, InkTheme> = {
  paper: {
    id: "paper",
    label: "Kertas & Karbon",
    description: "Tinta karbon pekat di atas kertas arsip putih.",
    bg: "#FFFFFF",
    fg: "#161614",
    muted: "#6B6B63",
    border: "#DFDFD8",
    accent: "#1D4ED8",
  },
  obsidian: {
    id: "obsidian",
    label: "Kamar Gelap",
    description: "Kapur perak di atas pelat hitam matte.",
    bg: "#0D0D0E",
    fg: "#ECECE8",
    muted: "#8E8E88",
    border: "#262629",
    accent: "#93C5FD",
  },
  amber: {
    id: "amber",
    label: "Amber Arsip",
    description: "Pendar fosfor hangat khas terminal teletype klasik.",
    bg: "#15110B",
    fg: "#F2B84B",
    muted: "#9E7E43",
    border: "#342818",
    accent: "#FCD34D",
  },
  blueprint: {
    id: "blueprint",
    label: "Sianotip",
    description: "Cetakan biru prusia dengan garis putih kapur.",
    bg: "#0E294B",
    fg: "#EDF4FF",
    muted: "#8DAFD6",
    border: "#1F4470",
    accent: "#BFDBFE",
  },
};

export const DEFAULT_SETTINGS: AsciiSettings = {
  columns: 96,
  contrast: 18,
  brightness: 0,
  gamma: 1.0,
  aspectRatio: 0.52,
  rampId: "detailed",
  customChars: " .,:;aksrAKSR#",
  dither: false,
  invert: false,
  colorMode: false,
  inkTheme: "paper",
  fontSize: 9,
  lineHeight: 1.04,
};

export const SAMPLE_IMAGES: SampleImage[] = [
  {
    id: "lighthouse",
    title: "Mercusuar dalam Kabut",
    category: "Lanskap · Kontras Tinggi",
    caption: "Siluet batu di ujung tebing, dipisahkan dari deburan ombak oleh kepadatan titik.",
    src: "/src/assets/images/sample_lighthouse_fog_1797990501542.jpg",
    recommendedSettings: {
      columns: 98,
      contrast: 22,
      brightness: 4,
      gamma: 1.02,
      rampId: "detailed",
      invert: false,
      inkTheme: "paper",
    },
  },
  {
    id: "staircase",
    title: "Spiral Arsitektur",
    category: "Geometri · Chiaroscuro",
    caption: "Lengkung tangga berulang yang memandu cahaya langit menuju pusat kegelapan.",
    src: "/src/assets/images/sample_spiral_staircase_1797990500381.jpg",
    recommendedSettings: {
      columns: 96,
      contrast: 28,
      brightness: -4,
      gamma: 0.96,
      rampId: "classic",
      invert: true,
      inkTheme: "obsidian",
    },
  },
  {
    id: "fern",
    title: "Pucuk Pakis",
    category: "Botani · Studi Bayangan",
    caption: "Ritme organik daun muda yang dirangkai ulang menjadi matriks Braille.",
    src: "/src/assets/images/sample_botanical_fern_1797990502748.jpg",
    recommendedSettings: {
      columns: 88,
      contrast: 32,
      brightness: 0,
      gamma: 1.08,
      rampId: "braille",
      invert: true,
      inkTheme: "blueprint",
    },
  },
];

export const IDEA_PRESETS: IdeaPreset[] = [
  {
    label: "Paus di atas kota",
    prompt: "Seekor paus bungkuk raksasa berenang tenang melewati menara kota tua yang diselimuti kabut malam.",
    style: "classic",
    creativity: "surreal",
  },
  {
    label: "Kopi di bulan sabit",
    prompt: "Cangkir kopi panas dengan uap meliuk di atas bulan sabit tipis di tengah langit malam bertabur bintang.",
    style: "minimal",
    creativity: "faithful",
  },
  {
    label: "Perahu kertas & samudra",
    prompt: "Sebuah perahu kertas mungil menembus gelombang ombak besar menuju matahari terbit.",
    style: "editorial",
    creativity: "faithful",
  },
  {
    label: "Beringin & petir",
    prompt: "Pohon beringin tua dengan akar menggantung diterangi satu kilatan petir di bukit sunyi.",
    style: "blocks",
    creativity: "surreal",
  },
  {
    label: "Mesin waktu mekanis",
    prompt: "Kumpulan roda gigi jam tua yang saling bertautan membentuk mandala geometris simetris.",
    style: "editorial",
    creativity: "abstract",
  },
];

export const PHILOSOPHY_PILLARS = [
  {
    num: "01.",
    title: "Ekonomi Bentuk",
    body: "Saat jutaan warna dipadatkan menjadi segelintir glif, yang tersisa hanyalah tulang punggung cahaya dan bayangan. Kesederhanaan justru memperjelas makna.",
  },
  {
    num: "02.",
    title: "Kehangatan Keterbatasan",
    body: "Seni ASCII mewarisi disiplin mesin tik mekanis dan teletype abad ke-19. Kisi monospaced yang kaku memaksa mata membaca ritme, bukan sekadar piksel.",
  },
  {
    num: "03.",
    title: "Bahasa Sebagai Wujud",
    body: "Setiap huruf memiliki bobot tinta dan siluet sendiri. Ketika dirangkai dengan jeda yang presisi, teks berhenti menjadi kalimat dan berubah menjadi ruang.",
  },
];
