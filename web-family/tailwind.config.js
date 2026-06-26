/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 暖白背景系统
        bg: '#faf8f5',
        bg2: '#ffffff',
        bg3: '#f5f0eb',
        bg4: '#ede7df',
        // 文字
        ink: '#2c2520',
        muted: '#8a7e74',
        // 边框
        rule: '#e8e0d8',
        // 暖橙主色 — 温暖守护
        accent: '#d97706',
        accentLight: '#f59e0b',
        accentBg: '#fffbeb',
        // 辅助色
        accent2: '#0891b2',
        // 状态色
        safe: '#059669',
        safeBg: '#ecfdf5',
        warn: '#d97706',
        warnBg: '#fffbeb',
        danger: '#dc2626',
        dangerBg: '#fef2f2',
      },
      fontFamily: {
        sans: ['"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'],
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
      boxShadow: {
        'soft': '0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.03)',
        'card': '0 2px 8px 0 rgba(0, 0, 0, 0.04), 0 1px 2px 0 rgba(0, 0, 0, 0.02)',
        'card-hover': '0 4px 12px 0 rgba(0, 0, 0, 0.06), 0 2px 4px 0 rgba(0, 0, 0, 0.03)',
      },
    },
  },
  plugins: [],
}
