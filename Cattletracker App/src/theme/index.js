import colors, { palette } from './colors';
import typography, { fontFamilies, fontWeights } from './typography';
import { spacing, layout, radii, shadows } from './spacing';

/**
 * Single entry-point for the GrazeGuard design system.
 *
 * Usage:
 *   import { theme } from '../theme';
 *   <View style={{ padding: theme.spacing.md, backgroundColor: theme.colors.surface }} />
 */
export const theme = {
  colors,
  palette,
  typography,
  fontFamilies,
  fontWeights,
  spacing,
  layout,
  radii,
  shadows,
};

export {
  colors,
  palette,
  typography,
  fontFamilies,
  fontWeights,
  spacing,
  layout,
  radii,
  shadows,
};

export default theme;
