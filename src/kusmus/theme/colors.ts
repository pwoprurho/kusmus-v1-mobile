/**
 * KUSMUS V1.0 — Onyx & Volt Color System
 * Design Language: 100% Black + Electric Green
 */

// ─── Core Palette ────────────────────────────────────────
export const ONYX = {
  black: '#000000',
  surface: '#0A0A0A',
  surfaceElevated: '#111111',
  surfaceCard: '#141414',
  surfaceDim: '#080808',
} as const;

export const VOLT = {
  primary: '#0088FF', // Cyber Blue — main accent
  secondary: '#00E5FF', // Neon Cyan — secondary highlights
  tertiary: '#7C4DFF', // Electric Violet — info/system
  pulse: '#57B5FF', // Soft blue — pulse animations
  dim: '#002B4D', // Dark blue — subtle backgrounds
} as const;

export const ALERT = {
  danger: '#FF1744', // Red — errors, deletion
  warning: '#FF6B35', // Orange — warnings
  caution: '#FFD600', // Yellow — storage alerts
  success: '#0088FF', // Blue — active/healthy
} as const;

export const TEXT = {
  primary: '#FFFFFF',
  secondary: '#8B8B8B',
  tertiary: '#555555',
  accent: '#0088FF',
  inverse: '#000000',
  disabled: 'rgba(255, 255, 255, 0.25)',
} as const;

// ─── Glass Effects ───────────────────────────────────────
export const GLASS = {
  background: 'rgba(10, 10, 10, 0.7)',
  backgroundHover: 'rgba(10, 10, 10, 0.85)',
  border: 'rgba(0, 136, 255, 0.15)',
  borderActive: 'rgba(0, 136, 255, 0.4)',
  borderSubtle: 'rgba(255, 255, 255, 0.06)',
  blurAmount: 20,
} as const;

// ─── Neon Glow Effects ───────────────────────────────────
export const GLOW = {
  blue: {
    color: '#0088FF',
    opacity: 0.08,
    radius: 20,
    offset: {width: 0, height: 0},
  },
  blueIntense: {
    color: '#0088FF',
    opacity: 0.25,
    radius: 30,
    offset: {width: 0, height: 0},
  },
  cyan: {
    color: '#00E5FF',
    opacity: 0.1,
    radius: 15,
    offset: {width: 0, height: 0},
  },
  danger: {
    color: '#FF1744',
    opacity: 0.15,
    radius: 15,
    offset: {width: 0, height: 0},
  },
} as const;

// ─── Status Indicator Colors ─────────────────────────────
export const STATUS = {
  active: '#0088FF',
  idle: '#555555',
  loading: '#FFD600',
  error: '#FF1744',
  downloading: '#00E5FF',
  syncing: '#00FF88',
} as const;

// ─── Gradient Presets ────────────────────────────────────
export const GRADIENTS = {
  heroGlow: ['rgba(0, 136, 255, 0.08)', 'rgba(0, 0, 0, 0)'],
  cardSheen: ['rgba(0, 136, 255, 0.03)', 'rgba(0, 0, 0, 0)'],
  dangerFade: ['rgba(255, 23, 68, 0.1)', 'rgba(0, 0, 0, 0)'],
  surfaceFade: ['#0A0A0A', '#000000'],
  statusBar: ['rgba(0, 136, 255, 0.05)', 'rgba(0, 0, 0, 0.95)'],
} as const;

// ─── Spacing Scale ───────────────────────────────────────
export const SPACING = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

// ─── Border Radii ────────────────────────────────────────
export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
} as const;
