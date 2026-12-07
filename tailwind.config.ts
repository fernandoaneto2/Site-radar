import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0b0b0c",
        surface: "#131315",
        elevated: "#1a1a1d",
        border: "#27272a",
        muted: "#8a8a93",
        brand: { DEFAULT: "#ff6a1a", hover: "#ff8240", soft: "rgba(255,106,26,0.12)" },
        ok: "#34d399",
        warn: "#fbbf24",
        bad: "#f87171",
        info: "#60a5fa",
      },
      fontFamily: { sans: ["var(--font-inter)", "system-ui", "sans-serif"] },
      keyframes: {
        fadeIn: { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "none" } },
        slideIn: { from: { transform: "translateX(24px)", opacity: "0" }, to: { transform: "none", opacity: "1" } },
        radar: { to: { transform: "rotate(360deg)" } },
      },
      animation: {
        fadeIn: "fadeIn .25s ease-out both",
        slideIn: "slideIn .22s ease-out both",
        radar: "radar 2.2s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;
