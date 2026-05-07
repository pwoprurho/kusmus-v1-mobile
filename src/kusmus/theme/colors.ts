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
  primary: '#39FF14', // Electric Green — main accent
  secondary: '#00FF88', // Mint — secondary highlights
  tertiary: '#00E5FF', // Cyan — info/system
  pulse: '#7CFF57', // Soft green — pulse animations
  dim: '#1A3A14', // Dark green — subtle backgrounds
} as const;

export const ALERT = {
  danger: '#FF1744', // Red — errors, deletion
  warning: '#FF6B35', // Orange — warnings
  caution: '#FFD600', // Yellow — storage alerts
  success: '#39FF14', // Green — active/healthy
} as const;

export const TEXT = {
  primary: '#FFFFFF',
  secondary: '#8B8B8B',
  tertiary: '#555555',
  accent: '#39FF14',
  inverse: '#000000',
  disabled: 'rgba(255, 255, 255, 0.25)',
} as const;

// ─── Glass Effects ───────────────────────────────────────
export const GLASS = {
  background: 'rgba(10, 10, 10, 0.7)',
  backgroundHover: 'rgba(10, 10, 10, 0.85)',
  border: 'rgba(57, 255, 20, 0.15)',
  borderActive: 'rgba(57, 255, 20, 0.4)',
  borderSubtle: 'rgba(255, 255, 255, 0.06)',
  blurAmount: 20,
} as const;

// ─── Neon Glow Effects ───────────────────────────────────
export const GLOW = {
  green: {
    color: '#39FF14',
    opacity: 0.08,
    radius: 20,
    offset: {width: 0, height: 0},
  },
  greenIntense: {
    color: '#39FF14',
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
  active: '#39FF14',
  idle: '#555555',
  loading: '#FFD600',
  error: '#FF1744',
  downloading: '#00E5FF',
  syncing: '#00FF88',
} as const;

// ─── Gradient Presets ────────────────────────────────────
export const GRADIENTS = {
  heroGlow: ['rgba(57, 255, 20, 0.08)', 'rgba(0, 0, 0, 0)'],
  cardSheen: ['rgba(57, 255, 20, 0.03)', 'rgba(0, 0, 0, 0)'],
  dangerFade: ['rgba(255, 23, 68, 0.1)', 'rgba(0, 0, 0, 0)'],
  surfaceFade: ['#0A0A0A', '#000000'],
  statusBar: ['rgba(57, 255, 20, 0.05)', 'rgba(0, 0, 0, 0.95)'],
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
