import type { Config } from 'tailwindcss';

/**
 * Tailwind 4 is configured mostly in CSS: design tokens (colours, radius, spacing) live as CSS
 * variables in src/styles/globals.css so they can switch per theme and per company brand at runtime.
 * This file (loaded via `@config` in globals.css) holds build-time settings only.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Named aliases of the layout breakpoints (same values as `sm` / `lg`):
      // mobile < 640px, tablet 640–1023px, desktop >= 1024px.
      screens: {
        tablet: '640px',
        desktop: '1024px',
      },
    },
  },
} satisfies Config;
