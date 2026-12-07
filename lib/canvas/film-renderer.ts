import type { GradeId } from "@/lib/booth/types";
import { GRADES, type GradeParams } from "./grades";

/**
 * WebGL2 film pipeline: crop-to-fill, mirror, color grade, halation, vignette
 * and grain in a single fragment shader. The same renderer drives the live
 * viewfinder and the full-resolution still capture, so what you see is what
 * lands on the strip.
 *
 * Sources are limited to <video> and <canvas>. (WebGL ignores UNPACK_FLIP_Y
 * for ImageBitmap, which would invert the image.)
 */
export type FrameSource = HTMLVideoElement | HTMLCanvasElement;
export type RenderLayout = "single" | "split" | "stacked";

export interface RenderOptions {
  /** Single picture, left/right halves, or portrait halves stacked vertically. */
  layout: RenderLayout;
  grade: GradeId | GradeParams;
  /** Mirror the left image (selfie view). Default true. */
  flipLeft?: boolean;
  /** Mirror the right image. Default false. */
  flipRight?: boolean;
  /** Image for the right half. Null/undefined mirrors the left one. */
  right?: FrameSource | null;
  /** 0..1 blend between the original and the graded picture. Default 1. */
  strength?: number;
  /** Seconds; drives the grain flicker. */
  time?: number;
}

export interface RendererOptions {
  /** Needed only if you read pixels back after the frame has presented. */
  preserveDrawingBuffer?: boolean;
}

const VERT = `#version 300 es
out vec2 vUv;
void main() {
  // One oversized triangle covers the viewport; no vertex buffers needed.
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uTex;
uniform vec2 uCropOff;
uniform vec2 uCropScale;
uniform float uFlip;
uniform vec2 uRes;
uniform float uTime;

uniform float uExposure, uContrast, uSaturation, uTemp, uTint, uCurve, uGamma;
uniform float uMono, uFade, uVignette, uGrain;
uniform float uHalation, uHalThresh, uHalRadius, uSoften;
uniform vec3 uLift, uGain, uHalColor, uTone;
uniform float uStrength;

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 sampleSrc(vec2 uv) {
  uv.x = mix(uv.x, 1.0 - uv.x, uFlip);
  uv = uCropOff + uv * uCropScale;
  return texture(uTex, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
}

void main() {
  vec3 c = sampleSrc(vUv);
  vec3 orig = c;
  vec3 glow = vec3(0.0);
  vec3 blur = c;

  if (uHalation > 0.001 || uSoften > 0.001) {
    float aspect = uRes.x / uRes.y;
    vec3 acc = c;
    for (int i = 0; i < 16; i++) {
      int k = i % 8;
      float a = float(k) * 0.785398 + (i < 8 ? 0.0 : 0.39);
      float r = uHalRadius * (i < 8 ? 1.0 : 0.5);
      vec2 off = vec2(cos(a) / aspect, sin(a)) * r;
      vec3 s = sampleSrc(vUv + off);
      acc += s;
      glow += max(s - uHalThresh, 0.0);
    }
    blur = acc / 17.0;
    glow /= 16.0;
  }

  c = mix(c, blur, uSoften);
  c *= exp2(uExposure);
  c *= vec3(1.0 + uTemp, 1.0 + uTint, 1.0 - uTemp);
  c = c * uGain + uLift;
  c = pow(max(c, 0.0), vec3(1.0 / uGamma));
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), uCurve);
  c = (c - 0.5) * uContrast + 0.5;

  float l = luma(c);
  c = mix(vec3(l), c, uSaturation);
  c = mix(c, vec3(l), uMono);
  c *= uTone;

  // Halation: bright areas bleed a tinted glow (screen blend).
  vec3 g = clamp(glow * uHalColor * uHalation * 1.8, 0.0, 1.0);
  c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - g);

  c = uFade + c * (1.0 - uFade);

  vec2 q = vUv - 0.5;
  float d = length(q) * 1.4142;
  c *= 1.0 - uVignette * smoothstep(0.45, 1.05, d);

  // Resolution-independent monochrome grain, strongest in the midtones.
  vec2 gridSize = vec2(uRes.x / uRes.y * 900.0, 900.0) * 0.75;
  float n = hash(floor(vUv * gridSize) + floor(uTime * 24.0) * vec2(17.0, 31.0)) - 0.5;
  float lm = luma(c);
  c += n * uGrain * (1.0 - pow(abs(lm * 2.0 - 1.0), 2.0) * 0.8);

  outColor = vec4(clamp(mix(orig, c, uStrength), 0.0, 1.0), 1.0);
}`;

const UNIFORMS = [
  "uTex",
  "uCropOff",
  "uCropScale",
  "uFlip",
  "uRes",
  "uTime",
  "uExposure",
  "uContrast",
  "uSaturation",
  "uTemp",
  "uTint",
  "uCurve",
  "uGamma",
  "uMono",
  "uFade",
  "uVignette",
  "uGrain",
  "uHalation",
  "uHalThresh",
  "uHalRadius",
  "uSoften",
  "uLift",
  "uGain",
  "uHalColor",
  "uTone",
  "uStrength",
] as const;

/** Largest rect of `aspect` (w/h) that fits in a w×h source, in 0..1 UV space. */
export function coverCrop(sw: number, sh: number, aspect: number) {
  const srcAspect = sw / sh;
  if (srcAspect > aspect) {
    const sx = aspect / srcAspect;
    return { ox: (1 - sx) / 2, oy: 0, sx, sy: 1 };
  }
  const sy = srcAspect / aspect;
  return { ox: 0, oy: (1 - sy) / 2, sx: 1, sy };
}

function sourceSize(src: FrameSource): [number, number] {
  return src instanceof HTMLVideoElement
    ? [src.videoWidth, src.videoHeight]
    : [src.width, src.height];
}

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`Shader compile failed: ${log}`);
  }
  return sh;
}

export class FilmRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private texLeft: WebGLTexture;
  private texRight: WebGLTexture;
  private u: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

  constructor(
    public readonly canvas: HTMLCanvasElement,
    options: RendererOptions = {},
  ) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: options.preserveDrawingBuffer ?? false,
    });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`Program link failed: ${gl.getProgramInfoLog(program)}`);
    }
    this.program = program;
    this.vao = gl.createVertexArray()!;

    this.u = Object.fromEntries(
      UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)]),
    ) as typeof this.u;

    this.texLeft = this.makeTexture();
    this.texRight = this.makeTexture();

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.useProgram(program);
    gl.bindVertexArray(this.vao);
    gl.uniform1i(this.u.uTex, 0);
  }

  static isSupported(): boolean {
    if (typeof document === "undefined") return false;
    try {
      return !!document.createElement("canvas").getContext("webgl2");
    } catch {
      return false;
    }
  }

  private makeTexture(): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  private upload(tex: WebGLTexture, src: FrameSource) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  }

  private drawRegion(
    x: number,
    y: number,
    w: number,
    h: number,
    tex: WebGLTexture,
    src: FrameSource,
    flip: boolean,
    p: GradeParams,
    time: number,
    strength: number,
  ) {
    const gl = this.gl;
    const u = this.u;
    const [sw, sh] = sourceSize(src);
    if (!sw || !sh) return;
    const crop = coverCrop(sw, sh, w / h);

    gl.viewport(x, y, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);

    gl.uniform2f(u.uCropOff, crop.ox, crop.oy);
    gl.uniform2f(u.uCropScale, crop.sx, crop.sy);
    gl.uniform1f(u.uFlip, flip ? 1 : 0);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform1f(u.uTime, time);

    gl.uniform1f(u.uExposure, p.exposure);
    gl.uniform1f(u.uContrast, p.contrast);
    gl.uniform1f(u.uSaturation, p.saturation);
    gl.uniform1f(u.uTemp, p.temperature);
    gl.uniform1f(u.uTint, p.tint);
    gl.uniform1f(u.uCurve, p.curve);
    gl.uniform1f(u.uGamma, p.gamma);
    gl.uniform1f(u.uMono, p.mono);
    gl.uniform1f(u.uFade, p.fade);
    gl.uniform1f(u.uVignette, p.vignette);
    gl.uniform1f(u.uGrain, p.grain);
    gl.uniform1f(u.uHalation, p.halation);
    gl.uniform1f(u.uHalThresh, p.halationThreshold);
    gl.uniform1f(u.uHalRadius, p.halationRadius);
    gl.uniform1f(u.uSoften, p.soften);
    gl.uniform3f(u.uLift, ...p.lift);
    gl.uniform3f(u.uGain, ...p.gain);
    gl.uniform3f(u.uHalColor, ...p.halationColor);
    gl.uniform3f(u.uTone, ...p.tone);
    gl.uniform1f(u.uStrength, strength);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Draw one frame into the canvas at its current pixel size. */
  render(left: FrameSource, opts: RenderOptions) {
    const gl = this.gl;
    const { width: W, height: H } = this.canvas;
    if (!W || !H) return;

    const params =
      typeof opts.grade === "string" ? GRADES[opts.grade].params : opts.grade;
    const time = opts.time ?? 0;
    const flipLeft = opts.flipLeft ?? true;
    const flipRight = opts.flipRight ?? false;
    const k = opts.strength ?? 1;

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    this.upload(this.texLeft, left);

    if (opts.layout === "single") {
      this.drawRegion(0, 0, W, H, this.texLeft, left, flipLeft, params, time, k);
      return;
    }

    const stacked = opts.layout === "stacked";
    // Split the output into two equal regions. Using all of H for the first
    // stacked region leaves the second participant with zero height.
    const half = Math.floor(stacked ? H / 2 : W / 2);
    const first = stacked
      ? { x: 0, y: H - half, w: W, h: half }
      : { x: 0, y: 0, w: half, h: H };
    const second = stacked
      ? { x: 0, y: 0, w: W, h: H - half }
      : { x: half, y: 0, w: W - half, h: H };
    this.drawRegion(first.x, first.y, first.w, first.h, this.texLeft, left, flipLeft, params, time, k);

    if (opts.right) {
      this.upload(this.texRight, opts.right);
      this.drawRegion(second.x, second.y, second.w, second.h, this.texRight, opts.right, flipRight, params, time, k);
    } else {
      // Nobody on the second side yet: mirror the picture so the preview is never empty.
      this.drawRegion(second.x, second.y, second.w, second.h, this.texLeft, left, !flipLeft, params, time, k);
    }
  }

  /**
   * Release GPU objects. Deliberately does not lose the context: React Strict
   * Mode remounts reuse the same <canvas>, and a lost context can't be reused.
   */
  dispose() {
    const gl = this.gl;
    gl.deleteTexture(this.texLeft);
    gl.deleteTexture(this.texRight);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.program);
  }
}
