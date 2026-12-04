import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ultron: {
          bg: "#070305",
          surface: "#11060a",
          panel: "#19090f",
          border: "#3b111b",
          red: "#ef233c",
          crimson: "#ff2a4b",
          ember: "#ff6b4a",
          muted: "#9d7a82",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      animation: {
        "spin-slow": "spin 18s linear infinite",
        "spin-reverse": "spin 12s linear infinite reverse",
      },
    },
  },
  plugins: [],
};

export default config;
