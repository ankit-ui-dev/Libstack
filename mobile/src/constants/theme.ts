export const COLORS = {
  primary: '#0f172a', // Slate-900
  primaryDark: '#020617', // Slate-950
  primaryLight: '#334155', // Slate-700
  accent: '#00a6f4', // Sky Blue brand color
  background: '#f8fafc', // Slate-50
  surface: '#ffffff',
  textPrimary: '#0f172a', // Slate-900
  textSecondary: '#475569', // Slate-600
  textMuted: '#94a3b8', // Slate-400
  border: '#e2e8f0', // Slate-200
  success: '#10b981', // Emerald-500
  warning: '#f59e0b', // Amber-500
  error: '#ef4444', // Red-500
  info: '#0ea5e9', // Sky-500
  disabled: '#cbd5e1' // Slate-300
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40
};

export const TYPOGRAPHY = {
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    title: 28
  },
  fontWeight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    black: '900' as const
  }
};

export const SHADOWS = {
  small: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2
  },
  medium: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4
  }
};

export const ROUNDNESS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32
};
