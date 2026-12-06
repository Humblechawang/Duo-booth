import { coverCrop } from "./film-renderer";
import { renderBackdrop } from "./backdrops";
import type { BackdropId } from "@/lib/booth/types";
import { backdropKind } from "./backdrops";

const VERT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uVideo;
uniform sampler2D uMask;
uniform sampler2D uBg;
uniform vec2 uCropOff;
uniform vec2 uCropScale;
uniform float uFlip;
uniform int uMode;        // 0 camera, 1 blur, 2 backdrop
uniform vec4 uBgRect;     // x, y, w, h inside the backdrop picture
uniform vec3 uTint;

vec3 cam(vec2 uv) {
  uv.x = mix(uv.x, 1.0 - uv.x, uFlip);
  uv = uCropOff + uv * uCropScale;
  return texture(uVideo, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
}

void main() {
  vec3 c = cam(vUv);
  if (uMode == 0) { outColor = vec4(c, 1.0); return; }

  float m = smoothstep(0.30, 0.70, texture(uMask, vUv).r);

  vec3 bg;
  if (uMode == 1) {
    vec3 acc = c;
    for (int i = 0; i < 16; i++) {
      float a = float(i) * 0.3927;
      float r = (i < 8 ? 0.028 : 0.056);
      acc += cam(vUv + vec2(cos(a) * 0.7, sin(a)) * r);
    }
    bg = acc / 17.0 * 0.96;
  } else {
    bg = texture(uBg, uBgRect.xy + vUv * uBgRect.zw).rgb;
  }

  // Soft contact shadow cast behind and below the person.
  float sh = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7854;
    sh += texture(uMask, vUv + vec2(0.012, -0.022) + vec2(cos(a), sin(a)) * 0.022).r;
  }
  sh /= 8.0;
  bg *= 1.0 - 0.30 * sh * (1.0 - m);

  // Match the person to the scene and let a little backdrop light wrap the edge.
  c *= mix(vec3(1.0), clamp(uTint * 1.7, 0.72, 1.28), uMode == 2 ? 0.2 : 0.0);
  float edge = m * (1.0 - m) * 4.0;
  c = mix(c, c * 0.72 + bg * 0.45, edge * 0.5);

  outColor = vec4(mix(bg, c, m), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`Shader compile failed: ${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}

export interface CompositeParams {
  /** Mirror the camera (selfie view). */
  flip: boolean;
  backdrop: BackdropId;
  /** Region of the backdrop picture this canvas shows: [x, y, w, h] in 0..1. */
  bgRect: [number, number, number, number];
}

/**
 * Turns a camera frame into one person's finished (ungraded) picture:
 * crop to fill, mirror, and optionally swap the background using a
 * segmentation mask. Output is an opaque canvas, safe to stream over WebRTC.
 */
export class HalfCompositor {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private texVideo: WebGLTexture;
  private texMask: WebGLTexture;
  private texBg: WebGLTexture;
  private loc: Record<string, WebGLUniformLocation | null> = {};
  private bgId: string | null = null;
  private tint: [number, number, number] = [1, 1, 1];
  private maskReady = false;

  constructor(width: number, height: number, canvas?: HTMLCanvasElement) {
    this.canvas = canvas ?? document.createElement("canvas");
    this.canvas.width = width;
    this.canvas.height = height;
    const gl = this.canvas.getContext("webgl2", {
      alpha: false, antialias: false, depth: false, stencil: false,
      premultipliedAlpha: false, preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`Program link failed: ${gl.getProgramInfoLog(program)}`);
    }
    this.program = program;
    this.vao = gl.createVertexArray()!;
    for (const n of ["uVideo", "uMask", "uBg", "uCropOff", "uCropScale", "uFlip", "uMode", "uBgRect", "uTint"]) {
      this.loc[n] = gl.getUniformLocation(program, n);
    }

    gl.useProgram(program);
    gl.bindVertexArray(this.vao);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.texVideo = this.tex(0);
    this.texMask = this.tex(1);
    this.texBg = this.tex(2);
    gl.uniform1i(this.loc.uVideo, 0);
    gl.uniform1i(this.loc.uMask, 1);
    gl.uniform1i(this.loc.uBg, 2);
    // Placeholder 1x1 mask so sampling is always valid.
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]));
  }

  private tex(unit: number): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  resize(width: number, height: number) {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  /** Upload a person mask (0..255, row 0 = top). Pass null to clear. */
  setMask(data: Uint8Array | null, w = 0, h = 0) {
    const gl = this.gl;
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texMask);
    if (data) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    }
    this.maskReady = !!data;
  }

  private setBackdrop(id: BackdropId) {
    if (this.bgId === id) return;
    this.bgId = id;
    const entry = renderBackdrop(id);
    if (!entry) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.texBg);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, entry.canvas);
    this.tint = entry.tint;
  }

  render(video: HTMLVideoElement, p: CompositeParams) {
    const gl = this.gl;
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return;
    const { width: W, height: H } = this.canvas;

    const kind = backdropKind(p.backdrop);
    let mode = 0;
    if (this.maskReady) mode = kind === "blur" ? 1 : kind === "color" || kind === "scene" ? 2 : 0;
    if (mode === 2) this.setBackdrop(p.backdrop);

    const crop = coverCrop(vw, vh, W / H);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.viewport(0, 0, W, H);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texVideo);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

    gl.uniform2f(this.loc.uCropOff, crop.ox, crop.oy);
    gl.uniform2f(this.loc.uCropScale, crop.sx, crop.sy);
    gl.uniform1f(this.loc.uFlip, p.flip ? 1 : 0);
    gl.uniform1i(this.loc.uMode, mode);
    gl.uniform4f(this.loc.uBgRect, ...p.bgRect);
    gl.uniform3f(this.loc.uTint, ...this.tint);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Copy the current picture into a standalone 2D canvas. */
  snapshot(): HTMLCanvasElement {
    const out = document.createElement("canvas");
    out.width = this.canvas.width;
    out.height = this.canvas.height;
    out.getContext("2d")!.drawImage(this.canvas, 0, 0);
    return out;
  }

  dispose() {
    const gl = this.gl;
    gl.deleteTexture(this.texVideo);
    gl.deleteTexture(this.texMask);
    gl.deleteTexture(this.texBg);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.program);
  }
}
