/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          cyan: '#22d3ee',
          blue: '#3b82f6',
          emerald: '#10b981',
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      typography: (theme) => ({
        DEFAULT: {
          css: {
            color: theme('colors.slate.200'),
            a: { color: theme('colors.cyan.400'), '&:hover': { color: theme('colors.cyan.300') } },
            h1: { color: theme('colors.white') },
            h2: { color: theme('colors.white') },
            h3: { color: theme('colors.white') },
            h4: { color: theme('colors.white') },
            strong: { color: theme('colors.white') },
            code: { color: theme('colors.cyan.300'), backgroundColor: theme('colors.slate.800'), borderRadius: '0.25rem', padding: '0.1em 0.3em' },
            'code::before': { content: '""' },
            'code::after': { content: '""' },
            pre: { backgroundColor: theme('colors.slate.900'), border: `1px solid ${theme('colors.slate.700')}` },
            blockquote: { color: theme('colors.slate.300'), borderLeftColor: theme('colors.cyan.500') },
            hr: { borderColor: theme('colors.slate.700') },
            thead: { color: theme('colors.white'), borderBottomColor: theme('colors.slate.600') },
            tbody: { tr: { borderBottomColor: theme('colors.slate.700') } },
          },
        },
      }),
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
