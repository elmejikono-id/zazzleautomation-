import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17211d",
        forest: "#174c3b",
        mint: "#dff3e9",
        canvas: "#f6f8f6",
      },
      boxShadow: {
        soft: "0 12px 40px rgba(22, 48, 37, 0.07)",
      },
    },
  },
  plugins: [],
};

export default config;
