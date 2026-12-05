import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";
import animate from "tailwindcss-animate";
const token = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    screens: {
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
      "2xl": "1536px",
    },
    extend: {
      // Existing slate utilities inherit the new zinc neutral palette.
      colors: {
        neutral: colors.zinc,
        slate: colors.zinc,
        background: token("background"),
        foreground: token("foreground"),
        border: token("border"),
        input: token("input"),
        ring: token("ring"),
        primary: {
          DEFAULT: token("primary"),
          foreground: token("primary-foreground"),
        },
        income: {
          DEFAULT: token("income"),
          foreground: token("income-foreground"),
          subtle: token("income-subtle"),
          text: token("income-text"),
        },
        expense: {
          DEFAULT: token("expense"),
          foreground: token("expense-foreground"),
          subtle: token("expense-subtle"),
          text: token("expense-text"),
        },
        secondary: {
          DEFAULT: token("secondary"),
          foreground: token("secondary-foreground"),
        },
        destructive: {
          DEFAULT: token("destructive"),
          foreground: token("destructive-foreground"),
        },
        muted: {
          DEFAULT: token("muted"),
          foreground: token("muted-foreground"),
        },
        accent: {
          DEFAULT: token("accent"),
          foreground: token("accent-foreground"),
        },
        card: { DEFAULT: token("card"), foreground: token("card-foreground") },
        popover: {
          DEFAULT: token("popover"),
          foreground: token("popover-foreground"),
        },
      },
      fontFamily: {
        sans: [
          "Twemoji Country Flags",
          "var(--font-inter)",
          "var(--font-myanmar)",
          "Myanmar Text",
          "system-ui",
          "sans-serif",
        ],
        myanmar: ["Twemoji Country Flags", "var(--font-myanmar)", "Myanmar Text", "sans-serif"],
      },
      borderRadius: {
        xl: "calc(var(--radius) + 4px)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        card: "0 2px 8px rgb(0 0 0 / 0.04)",
        overlay: "0 20px 60px rgb(0 0 0 / 0.18)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 160ms ease-out",
        "accordion-up": "accordion-up 160ms ease-out",
      },
    },
  },
  plugins: [animate],
} satisfies Config;
