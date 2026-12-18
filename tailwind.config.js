module.exports = {
  content: ["./src/**/*.{html,ts}"],
  theme: {
    extend: {
      colors: {
        // Indigo night behind the code editor, with the editor's own teal and amber as accents.
        ink: "#0b0718",
        deep: "#120c26",
        panel: "#16102e",
        line: "#2e2757",
        foam: "#eef0ff",
        mist: "#a3a3c9",
        glow: "#45d6c8",
        hot: "#ffb35c",
        violet: "#8b6cff",
      },
      fontFamily: {
        sans: ['"Hanken Grotesk"', "system-ui", "sans-serif"],
        display: ['"Bricolage Grotesque"', '"Hanken Grotesk"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "Menlo", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
