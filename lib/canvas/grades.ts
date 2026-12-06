import type { GradeId } from "@/lib/booth/types";

type RGB = [number, number, number];

export interface GradeParams {
  exposure: number;
  contrast: number;
  saturation: number;
  temperature: number;
  tint: number;
  curve: number;
  gamma: number;
  lift: RGB;
  gain: RGB;
  /** Multiplied in after desaturation (sepia / cool silver toning). */
  tone: RGB;
  mono: number;
  fade: number;
  vignette: number;
  grain: number;
  halation: number;
  halationColor: RGB;
  halationThreshold: number;
  halationRadius: number;
  soften: number;
}

export interface GradeMeta {
  id: GradeId;
  label: string;
  swatch: string;
  params: GradeParams;
}

const NEUTRAL: GradeParams = {
  exposure: 0, contrast: 1, saturation: 1, temperature: 0, tint: 0, curve: 0,
  gamma: 1, lift: [0, 0, 0], gain: [1, 1, 1], tone: [1, 1, 1], mono: 0,
  fade: 0, vignette: 0, grain: 0, halation: 0, halationColor: [1, 1, 1],
  halationThreshold: 0.7, halationRadius: 0.012, soften: 0,
};

const g = (
  id: GradeId, label: string, swatch: string, p: Partial<GradeParams>,
): GradeMeta => ({ id, label, swatch, params: { ...NEUTRAL, ...p } });

export const GRADE_LIST: GradeMeta[] = [
  g("clean-studio", "Clean Studio", "linear-gradient(135deg,#fff,#dfe3ea 60%,#b9c0cb)", {
    exposure: 0.06, contrast: 1.05, saturation: 1.06, curve: 0.2, vignette: 0.1, grain: 0.018,
  }),
  g("kodak-gold", "Kodak Gold", "linear-gradient(135deg,#f7c65a,#e8892f 55%,#9c4a1e)", {
    exposure: 0.1, contrast: 1.06, saturation: 1.2, temperature: 0.1, tint: 0.015, curve: 0.35,
    lift: [0.018, 0.01, 0], gain: [1.04, 1, 0.9], fade: 0.025, vignette: 0.32, grain: 0.07,
    halation: 0.3, halationColor: [1, 0.55, 0.25], halationThreshold: 0.62, soften: 0.06,
  }),
  g("portra-soft", "Portra Soft", "linear-gradient(135deg,#fbe3d0,#e9b99a 55%,#b98468)", {
    exposure: 0.1, contrast: 0.92, saturation: 0.92, temperature: 0.05, curve: 0.2,
    lift: [0.02, 0.015, 0.012], fade: 0.035, vignette: 0.18, grain: 0.04, soften: 0.08,
    halation: 0.15, halationColor: [1, 0.7, 0.55],
  }),
  g("fuji-pro", "Fuji Pro", "linear-gradient(135deg,#cfe9dd,#7fb7a4 55%,#3b6f6b)", {
    exposure: 0.04, contrast: 1.08, saturation: 1.05, temperature: -0.04, tint: 0.03, curve: 0.3,
    lift: [0, 0.012, 0.01], gain: [0.98, 1.02, 1.02], vignette: 0.2, grain: 0.05,
  }),
  g("bw-noir", "B&W Noir", "linear-gradient(135deg,#f2f2f2,#7b7b7b 50%,#101010)", {
    exposure: 0.02, contrast: 1.3, curve: 0.55, mono: 1, tone: [0.98, 1, 1.03], fade: 0.03,
    vignette: 0.5, grain: 0.15, halation: 0.18, halationColor: [0.9, 0.95, 1], halationThreshold: 0.7,
  }),
  g("dreamy-halation", "Dreamy Halation", "linear-gradient(135deg,#ffd3c2,#ff9db1 50%,#c97bd0)", {
    exposure: 0.14, contrast: 0.92, saturation: 1.08, temperature: 0.05, tint: -0.04, curve: 0.2,
    gamma: 1.08, lift: [0.04, 0.016, 0.03], gain: [1.03, 0.98, 1], fade: 0.04, vignette: 0.22,
    grain: 0.045, halation: 0.9, halationColor: [1, 0.58, 0.5], halationThreshold: 0.5,
    halationRadius: 0.022, soften: 0.28,
  }),
  g("vintage-fade", "Vintage Fade", "linear-gradient(135deg,#e8d8b8,#b59c78 55%,#6d5a45)", {
    contrast: 0.9, saturation: 0.8, temperature: 0.08, lift: [0.03, 0.02, 0], fade: 0.09,
    vignette: 0.4, grain: 0.1, curve: 0.25,
  }),
  g("cinematic", "Cinematic", "linear-gradient(135deg,#2e6f7e,#1c3340 55%,#e0894a)", {
    contrast: 1.15, saturation: 1.1, curve: 0.4, lift: [0, 0.015, 0.03], gain: [1.06, 1, 0.92],
    vignette: 0.35, grain: 0.05, halation: 0.2, halationColor: [1, 0.6, 0.3],
  }),
  g("golden-hour", "Golden Hour", "linear-gradient(135deg,#ffe3a0,#ffb04a 50%,#d2662b)", {
    exposure: 0.12, temperature: 0.18, saturation: 1.15, gain: [1.08, 1, 0.82], vignette: 0.25,
    grain: 0.04, halation: 0.35, halationColor: [1, 0.65, 0.25], halationThreshold: 0.6, soften: 0.05,
  }),
  g("cool-blue", "Cool Blue", "linear-gradient(135deg,#d6e8ff,#7fa6d6 55%,#35568a)", {
    temperature: -0.14, saturation: 0.95, contrast: 1.06, gain: [0.92, 0.98, 1.08], vignette: 0.2, grain: 0.04,
  }),
  g("rose-tint", "Rose", "linear-gradient(135deg,#ffe0e6,#f5a3b8 55%,#b9577a)", {
    exposure: 0.1, temperature: 0.04, tint: -0.06, saturation: 1.1, lift: [0.04, 0.015, 0.03],
    vignette: 0.2, grain: 0.04, soften: 0.12, halation: 0.4, halationColor: [1, 0.55, 0.65],
  }),
  g("disposable", "Disposable", "linear-gradient(135deg,#fff3c4,#e8a84a 50%,#6b3b1c)", {
    exposure: 0.15, contrast: 1.2, saturation: 1.25, temperature: 0.06, curve: 0.5,
    vignette: 0.55, grain: 0.14, fade: 0.02, halation: 0.25, halationColor: [1, 0.8, 0.5],
  }),
  g("polaroid", "Polaroid", "linear-gradient(135deg,#e7efe6,#b4c4b8 55%,#6f7f78)", {
    contrast: 0.95, saturation: 0.9, temperature: 0.04, tint: 0.02, lift: [0.03, 0.02, 0.02],
    gain: [0.98, 1, 1.04], fade: 0.06, vignette: 0.3, grain: 0.06, soften: 0.05,
  }),
  g("sepia", "Sepia", "linear-gradient(135deg,#f0dcb8,#a98050 55%,#4a3220)", {
    contrast: 1.1, curve: 0.3, mono: 1, tone: [1.12, 0.95, 0.75], fade: 0.03, vignette: 0.4, grain: 0.1,
  }),
  g("pastel", "Pastel", "linear-gradient(135deg,#fde8f1,#cfe3fb 55%,#e1f5e4)", {
    exposure: 0.18, contrast: 0.85, saturation: 0.8, gamma: 1.1, lift: [0.05, 0.04, 0.05],
    soften: 0.1, vignette: 0.1, grain: 0.03,
  }),
];

export const GRADES = Object.fromEntries(
  GRADE_LIST.map((x) => [x.id, x]),
) as Record<GradeId, GradeMeta>;
