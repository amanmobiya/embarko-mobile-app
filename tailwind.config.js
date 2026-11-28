/**
 * The same colour names as the web panel (hostnsoft tailwind.config.js), so a
 * class like `bg-card text-muted-foreground` means the same thing in both.
 * The values are the CSS variables in src/global.css.
 *
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  // The app resolves system / light / dark itself and sets the class, as the
  // web panel does with data-theme.
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: 'var(--bg)',
        foreground: 'var(--ink)',
        card: 'var(--surface)',
        'card-foreground': 'var(--ink)',
        elevated: 'var(--surface-2)',
        'elevated-2': 'var(--surface-3)',
        popover: 'var(--surface-2)',
        'popover-foreground': 'var(--ink)',
        primary: 'var(--accent)',
        'primary-foreground': 'var(--on-accent)',
        secondary: 'var(--surface-2)',
        'secondary-foreground': 'var(--ink)',
        muted: 'var(--surface-2)',
        'muted-foreground': 'var(--ink-soft)',
        faint: 'var(--ink-faint)',
        accent: 'var(--surface-2)',
        'accent-foreground': 'var(--ink)',
        destructive: 'var(--danger)',
        'destructive-foreground': 'var(--on-danger)',
        success: 'var(--ok)',
        'success-ink': 'var(--ok-ink)',
        warning: 'var(--warn)',
        info: 'var(--info)',
        border: 'var(--line)',
        input: 'var(--line-strong)',
        control: 'var(--line-control)',
        ring: 'var(--accent)',
      },
      // The web panel is square-cornered everywhere.
      borderRadius: {
        none: '0px',
        sm: '0px',
        md: '0px',
        lg: '0px',
        xl: '0px',
        '2xl': '0px',
        DEFAULT: '0px',
      },
    },
  },
  plugins: [],
};
