/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        aegis: {
          navy: "#0B192C",
          white: "#FFFFFF",
          alabaster: "#F8FAFC",
          royal: "#1D4ED8",
          charcoal: "#1E293B",
          mist: "#E2E8F0",
        },
      },
      fontFamily: {
        sans: ["DM Sans", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Manrope", "DM Sans", "system-ui", "sans-serif"],
        mono: ["Geist Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        aegis: "0 1px 2px 0 rgba(11, 25, 44, 0.05)",
        "aegis-md": "0 10px 30px -10px rgba(11, 25, 44, 0.08), 0 2px 8px -2px rgba(11, 25, 44, 0.04)",
      },
    },
  },
  plugins: [],
}
