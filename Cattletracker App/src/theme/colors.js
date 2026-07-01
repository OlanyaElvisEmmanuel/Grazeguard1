/**
 * Color tokens for GrazeGuard.
 * Sourced verbatim from the design system (inspire/DESIGN.md).
 *
 * NOTE: hex values here are treated as the single source of truth. Do not
 * introduce new colors without updating the design system first.
 */

export const palette = {
  // --- Surface layers --------------------------------------------------------
  surface: '#F7FBF0',
  surfaceDim: '#D7DBD2',
  surfaceBright: '#F7FBF0',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F1F5EB',
  surfaceContainer: '#EBEFE5',
  surfaceContainerHigh: '#E5EADF',
  surfaceContainerHighest: '#E0E4DA',
  surfaceVariant: '#E0E4DA',

  // --- On-surface (text/icons) ----------------------------------------------
  onSurface: '#181D17',
  onSurfaceVariant: '#40493D',
  inverseSurface: '#2D322B',
  inverseOnSurface: '#EEF2E8',

  // --- Outlines --------------------------------------------------------------
  outline: '#707A6C',
  outlineVariant: '#BFCABA',
  // Component-level hairline used for cards and inputs per DESIGN.md (#E0E0E0).
  hairline: '#E0E0E0',

  // --- Primary (brand green) -------------------------------------------------
  surfaceTint: '#1B6D24',
  primary: '#2E7D32', // Brand primary per DESIGN.md "Primary Green".
  primaryDark: '#0D631B',
  onPrimary: '#FFFFFF',
  primaryContainer: '#2E7D32',
  onPrimaryContainer: '#CBFFC2',
  inversePrimary: '#88D982',

  // --- Secondary (soft green) ------------------------------------------------
  secondary: '#3C6842',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#BDEFBE',
  onSecondaryContainer: '#426E47',
  // Light green chip background from DESIGN.md.
  secondaryLight: '#A5D6A7',

  // --- Tertiary (earthy brown) ----------------------------------------------
  tertiary: '#8D6E63',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#85675C',
  onTertiaryContainer: '#FFEEE8',

  // --- Status colors ---------------------------------------------------------
  // Functional accents per DESIGN.md "Functional Accents".
  warning: '#FB8C00', // orange (stray warning / low battery)
  danger: '#E53935', // red (critical / geofence breach)
  success: '#2E7D32', // reuse primary for safe/success states

  // --- Error (Material) ------------------------------------------------------
  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#93000A',

  // --- Fixed tonal pairs -----------------------------------------------------
  primaryFixed: '#A3F69C',
  primaryFixedDim: '#88D982',
  onPrimaryFixed: '#002204',
  onPrimaryFixedVariant: '#005312',
  secondaryFixed: '#BDEFBE',
  secondaryFixedDim: '#A2D3A4',
  onSecondaryFixed: '#002109',
  onSecondaryFixedVariant: '#24502C',
  tertiaryFixed: '#FFDBCE',
  tertiaryFixedDim: '#E4BEB2',
  onTertiaryFixed: '#2B160F',
  onTertiaryFixedVariant: '#5B4137',

  // --- Background ------------------------------------------------------------
  background: '#F7FBF0',
  onBackground: '#181D17',

  // --- Utility ---------------------------------------------------------------
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
};

/**
 * Semantic aliases used by components. Prefer these over raw palette values
 * in component code so future palette changes are painless.
 */
export const colors = {
  ...palette,

  // Backgrounds
  appBackground: palette.surface,
  cardBackground: palette.surfaceContainerLowest,
  inputBackground: palette.surfaceContainerLowest,

  // Text
  textPrimary: palette.onSurface,
  textSecondary: palette.onSurfaceVariant,
  textMuted: palette.outline,
  textOnPrimary: palette.onPrimary,

  // Borders
  border: palette.hairline,
  borderFocused: palette.primary,

  // Status strip / pills used on CattleCard.
  statusSafe: palette.primary,
  statusWarning: palette.warning,
  statusStray: palette.danger,
  statusCritical: palette.danger,
};

export default colors;
