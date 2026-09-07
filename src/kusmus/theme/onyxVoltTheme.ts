/**
 * KUSMUS V1.0 — Onyx & Volt Theme
 * Integrates into PocketPal's existing theme system as a 4th theme variant.
 */
import {MD3DarkTheme, configureFonts} from 'react-native-paper';
import {MD3BaseColors, SemanticColors, Theme} from '../../utils/types';
import {withOpacity, stateLayerOpacity} from '../../utils/colorUtils';
import {fontStyles} from '../../utils/theme';
import {ONYX, VOLT, ALERT, TEXT, GLASS, GLOW, STATUS} from './colors';

// ─── MD3 Base Colors (Onyx & Volt Mapping) ──────────────
const createOnyxVoltBaseColors = (): MD3BaseColors => ({
  ...MD3DarkTheme.colors,

  // Primary = Electric Green
  primary: VOLT.primary,
  onPrimary: ONYX.black,
  primaryContainer: VOLT.dim,
  onPrimaryContainer: VOLT.primary,

  // Secondary = Mint Green
  secondary: VOLT.secondary,
  onSecondary: ONYX.black,
  secondaryContainer: 'rgba(0, 255, 136, 0.1)',
  onSecondaryContainer: VOLT.secondary,

  // Tertiary = Cyan
  tertiary: VOLT.tertiary,
  onTertiary: ONYX.black,
  tertiaryContainer: 'rgba(0, 229, 255, 0.1)',
  onTertiaryContainer: VOLT.tertiary,

  // Error = Danger Red
  error: ALERT.danger,
  onError: TEXT.primary,
  errorContainer: 'rgba(255, 23, 68, 0.15)',
  onErrorContainer: ALERT.danger,

  // Surfaces = Pure Black
  background: ONYX.black,
  onBackground: TEXT.primary,
  surface: ONYX.surface,
  onSurface: TEXT.primary,
  surfaceVariant: ONYX.surfaceElevated,
  onSurfaceVariant: TEXT.secondary,

  // Outlines
  outline: 'rgba(0, 136, 255, 0.15)',
  outlineVariant: 'rgba(255, 255, 255, 0.08)',

  // System
  surfaceDisabled: withOpacity(ONYX.surface, 0.12),
  onSurfaceDisabled: withOpacity(TEXT.primary, 0.25),
  inverseSurface: TEXT.primary,
  inverseOnSurface: ONYX.black,
  inversePrimary: VOLT.dim,
  inverseSecondary: VOLT.secondary,
  shadow: VOLT.primary,
  scrim: 'rgba(0, 0, 0, 0.6)',
  backdrop: 'rgba(0, 0, 0, 0.85)',
});

// ─── Semantic Colors (KUSMUS-specific) ───────────────────
const createOnyxVoltSemanticColors = (
  baseColors: MD3BaseColors,
): SemanticColors => ({
  // Surface container hierarchy — all near-black
  surfaceContainerHighest: ONYX.surfaceCard,
  surfaceContainerHigh: ONYX.surfaceElevated,
  surfaceContainer: ONYX.surface,
  surfaceContainerLow: ONYX.surfaceDim,
  surfaceContainerLowest: ONYX.black,
  surfaceDim: ONYX.surfaceDim,
  surfaceBright: ONYX.surfaceElevated,

  // Text
  border: GLASS.borderSubtle,
  placeholder: TEXT.tertiary,
  text: TEXT.primary,
  textSecondary: TEXT.secondary,
  inverseText: TEXT.inverse,
  inverseTextSecondary: 'rgba(0, 0, 0, 0.5)',

  // Interactive states
  stateLayerOpacity: 0.12,
  hoverStateOpacity: stateLayerOpacity.hover,
  pressedStateOpacity: stateLayerOpacity.pressed,
  draggedStateOpacity: stateLayerOpacity.dragged,
  focusStateOpacity: stateLayerOpacity.focus,

  // Menu — dark glass aesthetic
  menuBackground: ONYX.surfaceElevated,
  menuBackgroundDimmed: withOpacity(ONYX.surface, 0.95),
  menuBackgroundActive: withOpacity(VOLT.primary, 0.08),
  menuSeparator: withOpacity(VOLT.primary, 0.2),
  menuGroupSeparator: withOpacity(TEXT.primary, 0.06),
  menuText: TEXT.primary,
  menuDangerText: ALERT.danger,

  // Messages
  authorBubbleBackground: ONYX.surfaceElevated,
  receivedMessageDocumentIcon: VOLT.primary,
  sentMessageDocumentIcon: TEXT.primary,
  userAvatarImageBackground: 'transparent',
  userAvatarNameColors: [
    VOLT.primary,
    VOLT.secondary,
    VOLT.tertiary,
    ALERT.warning,
  ],
  searchBarBackground: 'rgba(20, 20, 20, 0.92)',

  // Thinking bubble — neutral glass
  thinkingBubbleBackground: 'rgba(255, 255, 255, 0.03)',
  thinkingBubbleText: TEXT.primary,
  thinkingBubbleBorder: 'rgba(255, 255, 255, 0.08)',
  thinkingBubbleShadow: 'transparent',
  thinkingBubbleChevronBackground: 'rgba(255, 255, 255, 0.05)',
  thinkingBubbleChevronBorder: 'rgba(255, 255, 255, 0.1)',

  // Status
  bgStatusActive: STATUS.active,
  bgStatusIdle: STATUS.idle,

  // Buttons — neon blue tinted
  btnPrimaryBg: 'rgba(0, 136, 255, 0.08)',
  btnPrimaryBorder: 'rgba(0, 136, 255, 0.3)',
  btnPrimaryText: VOLT.primary,

  btnReadyBg: 'rgba(0, 136, 255, 0.06)',
  btnReadyBorder: 'rgba(0, 136, 255, 0.25)',
  btnReadyText: VOLT.primary,

  btnDownloadBg: 'rgba(0, 229, 255, 0.06)',
  btnDownloadBorder: 'rgba(0, 229, 255, 0.25)',
  btnDownloadText: VOLT.tertiary,

  // Model type icons
  iconModelTypeText: VOLT.primary,
  iconModelTypeVision: VOLT.tertiary,
  iconModelTypeAudio: ALERT.warning,
});

// ─── Font Configuration ──────────────────────────────────
const baseFontVariants = configureFonts({
  config: {...fontStyles.regular},
});

const onyxVoltFonts = configureFonts({
  config: {
    ...baseFontVariants,
    displayMedium: {
      ...baseFontVariants.displayMedium,
      ...fontStyles.bold,
    },
    titleSmall: {
      ...baseFontVariants.titleSmall,
      ...fontStyles.medium,
    },
  },
});

// ─── Theme Export ────────────────────────────────────────
export const onyxVoltTheme: Theme = (() => {
  const baseColors = createOnyxVoltBaseColors();
  const semanticColors = createOnyxVoltSemanticColors(baseColors);

  return {
    ...MD3DarkTheme,
    dark: true,
    colors: {
      ...baseColors,
      ...semanticColors,
    },
    borders: {
      inputBorderRadius: 16,
      messageBorderRadius: 15,
      default: 12,
    },
    fonts: {
      ...MD3DarkTheme.fonts,
      ...onyxVoltFonts,
      titleMediumLight: {
        ...fontStyles.regular,
        fontSize: 16,
        lineHeight: 22,
      },
      dateDividerTextStyle: {
        ...fontStyles.extraBold,
        color: TEXT.secondary,
        fontSize: 12,
        lineHeight: 16,
        opacity: 0.4,
      },
      emptyChatPlaceholderTextStyle: {
        color: TEXT.secondary,
        fontSize: 16,
        lineHeight: 24,
        ...fontStyles.medium,
      },
      inputTextStyle: {
        fontSize: 16,
        lineHeight: 24,
        ...fontStyles.medium,
      },
      receivedMessageBodyTextStyle: {
        color: TEXT.primary,
        fontSize: 16,
        lineHeight: 24,
        ...fontStyles.medium,
      },
      receivedMessageCaptionTextStyle: {
        color: TEXT.secondary,
        fontSize: 12,
        lineHeight: 16,
        ...fontStyles.medium,
      },
      receivedMessageLinkDescriptionTextStyle: {
        color: TEXT.primary,
        fontSize: 14,
        lineHeight: 20,
        ...fontStyles.regular,
      },
      receivedMessageLinkTitleTextStyle: {
        color: TEXT.primary,
        fontSize: 16,
        lineHeight: 22,
        ...fontStyles.extraBold,
      },
      sentMessageBodyTextStyle: {
        color: TEXT.primary,
        fontSize: 16,
        lineHeight: 24,
        ...fontStyles.medium,
      },
      sentMessageCaptionTextStyle: {
        color: TEXT.secondary,
        fontSize: 12,
        lineHeight: 16,
        ...fontStyles.medium,
      },
      sentMessageLinkDescriptionTextStyle: {
        color: TEXT.primary,
        fontSize: 14,
        lineHeight: 20,
        ...fontStyles.regular,
      },
      sentMessageLinkTitleTextStyle: {
        color: TEXT.primary,
        fontSize: 16,
        lineHeight: 22,
        ...fontStyles.extraBold,
      },
      userAvatarTextStyle: {
        color: VOLT.primary,
        fontSize: 12,
        lineHeight: 16,
        ...fontStyles.extraBold,
      },
      userNameTextStyle: {
        fontSize: 12,
        lineHeight: 16,
        ...fontStyles.extraBold,
      },
    },
    insets: {
      messageInsetsHorizontal: 20,
      messageInsetsVertical: 10,
    },
    spacing: {
      default: 16,
    },
    icons: {},
  };
})();
