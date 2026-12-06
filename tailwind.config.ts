import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        alabaster: "#FAF9F6",
        charcoal: "#111113",
        shutter: "#FF453A",
        // Theme-aware tokens (RGB channels live in globals.css)
        surface: "rgb(var(--surface) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glass:
          "0 18px 50px -12px rgba(0,0,0,.65), inset 0 1px 0 rgba(255,255,255,.16)",
        viewfinder:
          "0 40px 80px -30px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.06)",
      },
    },
  },
  plugins: [],
};

export default config;
