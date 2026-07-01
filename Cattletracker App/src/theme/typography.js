/**
 * Typography tokens for GrazeGuard.
 *
 * The design system uses Manrope across the entire app. We map each
 * design-system font weight to the matching @expo-google-fonts/manrope family
 * name so React Native can resolve the right glyph file on both platforms.
 *
 * Letter-spacing is converted from `em` to absolute points using the token's
 * own font size (em * fontSize).
 */

export const fontFamilies = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semiBold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extraBold: 'Manrope_800ExtraBold',
};

export const fontWeights = {
  regular: '400',
  medium: '500',
  semiBold: '600',
  bold: '700',
  extraBold: '800',
};

/**
 * Ready-to-spread text styles. Each preset maps to a design-system token.
 *
 * Usage: <Text style={typography.headlineLg}>…</Text>
 */
export const typography = {
  headlineLg: {
    fontFamily: fontFamilies.bold,
    fontSize: 28,
    fontWeight: fontWeights.bold,
    lineHeight: 36,
    letterSpacing: -0.56, // -0.02em * 28px
  },
  headlineMd: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 22,
    fontWeight: fontWeights.semiBold,
    lineHeight: 28,
    letterSpacing: -0.22, // -0.01em * 22px
  },
  headlineSm: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 18,
    fontWeight: fontWeights.semiBold,
    lineHeight: 24,
    letterSpacing: 0,
  },
  bodyLg: {
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    fontWeight: fontWeights.regular,
    lineHeight: 24,
    letterSpacing: 0,
  },
  bodyMd: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    fontWeight: fontWeights.regular,
    lineHeight: 20,
    letterSpacing: 0,
  },
  labelMd: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
    fontWeight: fontWeights.semiBold,
    lineHeight: 16,
    letterSpacing: 0.6, // 0.05em * 12px
    textTransform: 'uppercase',
  },
  labelSm: {
    fontFamily: fontFamilies.medium,
    fontSize: 10,
    fontWeight: fontWeights.medium,
    lineHeight: 14,
    letterSpacing: 0,
  },

  // Convenience variants used inside reusable components -------------------
  buttonLabel: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 16,
    fontWeight: fontWeights.semiBold,
    lineHeight: 20,
    letterSpacing: 0.2,
  },
  inputValue: {
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    fontWeight: fontWeights.regular,
    lineHeight: 22,
  },
  inputLabel: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
    fontWeight: fontWeights.semiBold,
    lineHeight: 18,
  },
};

export default typography;
