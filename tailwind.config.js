// The CSS variables contain complete colors. Tailwind 3 passes slash opacity here.
const themeColor = (name) =>
  `color-mix(in oklab, var(--${name}) calc(<alpha-value> * 100%), transparent)`

const themePair = (name) => ({
  DEFAULT: themeColor(name),
  foreground: themeColor(`${name}-foreground`),
})

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      maxWidth: {
        "8xl": "90rem",
      },
      borderRadius: {
        xl: "calc(var(--radius) + 4px)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        serif: ["var(--font-serif)"],
        mono: ["var(--font-mono)"],
      },
      boxShadow: {
        "2xs": "var(--shadow-2xs)",
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-sm)",
        DEFAULT: "var(--shadow)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        xl: "var(--shadow-xl)",
        "2xl": "var(--shadow-2xl)",
      },
      colors: {
        workspace: themeColor("workspace"),
        background: themeColor("background"),
        foreground: themeColor("foreground"),
        card: themePair("card"),
        popover: themePair("popover"),
        primary: themePair("primary"),
        secondary: themePair("secondary"),
        muted: themePair("muted"),
        accent: themePair("accent"),
        destructive: themePair("destructive"),
        success: themeColor("success"),
        link: themeColor("link"),
        border: themeColor("border"),
        input: themeColor("input"),
        ring: themeColor("ring"),
        chart: {
          1: themeColor("chart-1"),
          2: themeColor("chart-2"),
          3: themeColor("chart-3"),
          4: themeColor("chart-4"),
          5: themeColor("chart-5"),
        },
        sidebar: {
          ...themePair("sidebar"),
          primary: themeColor("sidebar-primary"),
          "primary-foreground": themeColor("sidebar-primary-foreground"),
          accent: themeColor("sidebar-accent"),
          "accent-foreground": themeColor("sidebar-accent-foreground"),
          border: themeColor("sidebar-border"),
          ring: themeColor("sidebar-ring"),
        },
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
