export const COLORS = {
  primary: '#2563eb', // Blue-600
  primaryDark: '#1d4ed8',
  primaryLight: '#3b82f6',
  accent: '#0d9488', // Teal-600
  background: '#f8fafc', // Slate-50
  surface: '#ffffff',
  textPrimary: '#0f172a', // Slate-900
  textSecondary: '#64748b', // Slate-500
  textMuted: '#94a3b8', // Slate-400
  border: '#e2e8f0', // Slate-200
  success: '#16a34a', // Green-600
  warning: '#d97706', // Amber-600
  error: '#dc2626', // Red-600
  info: '#0284c7', // Sky-600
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
    bold: '700' as const
  }
};

export const SHADOWS = {
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4
  }
};

export const ROUNDNESS = {
  sm: 8,
  md: 12,
  lg: 16
};
