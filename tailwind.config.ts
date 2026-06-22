import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'hsl(var(--bg))',
        panel: 'hsl(var(--panel))',
        panelSoft: 'hsl(var(--panel-soft))',
        text: 'hsl(var(--text))',
        muted: 'hsl(var(--muted))',
        accent: 'hsl(var(--accent))',
        accentText: 'hsl(var(--accent-text))',
        border: 'hsl(var(--border))',
        success: 'hsl(var(--success))',
        warning: 'hsl(var(--warning))',
        danger: 'hsl(var(--danger))',
      },
      boxShadow: {
        soft: '0 18px 45px rgba(15, 23, 42, 0.08)',
      },
      backgroundImage: {
        mesh:
          'radial-gradient(circle at 20% 20%, rgba(16, 185, 129, 0.18), transparent 30%), radial-gradient(circle at 80% 0%, rgba(245, 158, 11, 0.12), transparent 28%), linear-gradient(180deg, rgba(255,255,255,0.92), rgba(248,250,252,0.98))',
      },
    },
  },
  plugins: [],
};

export default config;
