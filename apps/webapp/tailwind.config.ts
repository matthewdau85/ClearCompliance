// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { Config } from 'tailwindcss';

/**
 * Brand colour system.
 *
 * WHY: the config only had generic shadcn slate tokens and a near-black
 * primary, so the product had no recognisable brand colour and every page
 * invented its own accent — HelpPage alone used ~20 icon colours. Colour
 * then carried no meaning: a red icon, a teal icon and a purple icon all
 * said "navigation", and a genuinely urgent red (overdue BAS) looked the
 * same as decoration.
 *
 * One brand colour (teal #0E7C6B) + one ink (#14213D). Status colours
 * (amber = due, green = paid, red = error) are reserved for status only.
 * UI icons use neutral (muted/foreground) or brand — never a rainbow.
 * Chart series keep the colour-blind-safe Wong palette in
 * src/lib/chartColors.ts: charts encode data, where distinct hues are
 * the information, not decoration.
 */
const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        /** Brand teal #0E7C6B (+ tints/shades). DEFAULT is the primary action colour. */
        brand: {
          50: '#E6F4F1',
          100: '#C2E7E0',
          200: '#8FD0C3',
          300: '#5AB5A4',
          400: '#2E9C87',
          500: '#0E7C6B',
          600: '#0C6B5C',
          700: '#0A564A',
          800: '#084139',
          900: '#062D28',
          DEFAULT: '#0E7C6B',
        },
        /** Brand ink #14213D — headings, wordmark, dark surfaces. */
        ink: {
          700: '#1B2F52',
          900: '#0D1626',
          DEFAULT: '#14213D',
        },
        /** Status colours — for status ONLY (due / paid / error), never decoration. */
        status: {
          due: '#D97706',
          paid: '#16A34A',
          error: '#DC2626',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
    },
  },
  plugins: [],
};

export default config;
