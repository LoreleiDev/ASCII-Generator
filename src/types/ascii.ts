export type RampId =
  | "classic"
  | "detailed"
  | "blocks"
  | "typography"
  | "minimal"
  | "braille"
  | "edges"
  | "custom";

export type InkThemeId = "paper" | "obsidian" | "amber" | "blueprint";

export type StudioMode = "image" | "idea";

export type IdeaStyle = "classic" | "minimal" | "blocks" | "editorial" | "braille";

export type IdeaCreativity = "faithful" | "surreal" | "abstract";

export type InteractTool = "none" | "ripple" | "brush";

export interface InkTheme {
  id: InkThemeId;
  label: string;
  description: string;
  bg: string;
  fg: string;
  muted: string;
  border: string;
  accent: string;
}

export interface RampDefinition {
  id: RampId;
  label: string;
  chars: string;
  description: string;
}

export interface AsciiSettings {
  columns: number;
  contrast: number;
  brightness: number;
  gamma: number;
  aspectRatio: number;
  rampId: RampId;
  customChars: string;
  dither: boolean;
  invert: boolean;
  colorMode: boolean;
  inkTheme: InkThemeId;
  fontSize: number;
  lineHeight: number;
}

export interface AsciiRenderResult {
  text: string;
  lines: string[];
  colorLines?: string[][];
  width: number;
  height: number;
  charCount: number;
}

export interface SampleImage {
  id: string;
  title: string;
  category: string;
  caption: string;
  src: string;
  recommendedSettings: Partial<AsciiSettings>;
}

export interface ArchiveItem {
  id: string;
  title: string;
  caption: string;
  mode: StudioMode;
  ascii: string;
  width: number;
  height: number;
  inkTheme: InkThemeId;
  rampLabel: string;
  createdAt: string;
  sourcePrompt?: string;
}

export interface IdeaPreset {
  label: string;
  prompt: string;
  style: IdeaStyle;
  creativity: IdeaCreativity;
}
