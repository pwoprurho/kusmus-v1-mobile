/**
 * KUSMUS V1.0 — Shared Animation Presets
 * Reanimated-based animation configurations for the Onyx & Volt UI
 */
import {
  withTiming,
  withRepeat,
  withSequence,
  Easing,
  type SharedValue,
  type AnimationCallback,
} from 'react-native-reanimated';

// ─── Timing Presets ──────────────────────────────────────

/** Fast micro-interaction (button press, toggle) */
export const TIMING_FAST = {
  duration: 150,
  easing: Easing.bezier(0.25, 0.1, 0.25, 1),
};

/** Standard transition (card expand, sheet slide) */
export const TIMING_STANDARD = {
  duration: 300,
  easing: Easing.bezier(0.4, 0.0, 0.2, 1),
};

/** Slow cinematic transition (screen enter, hero anim) */
export const TIMING_CINEMATIC = {
  duration: 600,
  easing: Easing.bezier(0.16, 1, 0.3, 1),
};

// ─── Pulse Animation ────────────────────────────────────

/**
 * Creates an infinite pulse animation for the "Active Brain" indicator.
 * Oscillates between minScale and maxScale.
 */
export const createPulseAnimation = (
  minScale: number = 0.85,
  maxScale: number = 1.15,
  duration: number = 1500,
) => {
  'worklet';
  return withRepeat(
    withSequence(
      withTiming(maxScale, {
        duration: duration / 2,
        easing: Easing.inOut(Easing.ease),
      }),
      withTiming(minScale, {
        duration: duration / 2,
        easing: Easing.inOut(Easing.ease),
      }),
    ),
    -1, // infinite
    true, // reverse
  );
};

/**
 * Creates a neon glow pulse that oscillates opacity.
 */
export const createGlowPulse = (
  minOpacity: number = 0.3,
  maxOpacity: number = 1.0,
  duration: number = 2000,
) => {
  'worklet';
  return withRepeat(
    withSequence(
      withTiming(maxOpacity, {
        duration: duration / 2,
        easing: Easing.inOut(Easing.ease),
      }),
      withTiming(minOpacity, {
        duration: duration / 2,
        easing: Easing.inOut(Easing.ease),
      }),
    ),
    -1,
    true,
  );
};

// ─── Status Indicator Animation ──────────────────────────

/**
 * Blink animation for status dots — fast blink when loading,
 * slow pulse when active.
 */
export const createStatusBlink = (isLoading: boolean = false) => {
  'worklet';
  const duration = isLoading ? 600 : 2000;
  return withRepeat(
    withSequence(
      withTiming(1, {duration: duration * 0.4, easing: Easing.ease}),
      withTiming(0.2, {duration: duration * 0.6, easing: Easing.ease}),
    ),
    -1,
    true,
  );
};

// ─── Ring Expansion (for PulseRing component) ────────────

/**
 * Expanding ring animation used on the Dashboard brain pulse.
 */
export const createRingExpansion = (
  maxScale: number = 2.5,
  duration: number = 2000,
) => {
  'worklet';
  return withRepeat(
    withTiming(maxScale, {
      duration,
      easing: Easing.out(Easing.ease),
    }),
    -1,
    false, // don't reverse — reset via opacity fade
  );
};

/**
 * Fading ring opacity (pairs with ring expansion).
 */
export const createRingFade = (duration: number = 2000) => {
  'worklet';
  return withRepeat(
    withTiming(0, {
      duration,
      easing: Easing.out(Easing.ease),
    }),
    -1,
    false,
  );
};

// ─── Shared Spring Config ────────────────────────────────

export const SPRING_CONFIG = {
  snappy: {damping: 15, stiffness: 200, mass: 0.5},
  bouncy: {damping: 10, stiffness: 120, mass: 0.8},
  gentle: {damping: 20, stiffness: 80, mass: 1},
} as const;
