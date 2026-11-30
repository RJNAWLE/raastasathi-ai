/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: "#0F3D73",
          "blue-dark": "#09294E",
          "blue-light": "#1E569B",
          green: "#15803D",
          "green-bright": "#16A34A",
          surface: "#F8FAFC",
        },
      },
      fontFamily: {
        sans: ['"Noto Sans Devanagari"', "Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
