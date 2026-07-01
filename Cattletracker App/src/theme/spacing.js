/**
 * Spacing tokens for GrazeGuard.
 *
 * Everything is built on an 8px base unit (per DESIGN.md > Layout & Spacing).
 * `rem` values in the source design system are converted at 1rem = 16px.
 */

const BASE = 8;

/** Generic spacing scale (multiples of the 8px base, plus 4px micro-step). */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: BASE * 1, // 8
  md: BASE * 2, // 16
  lg: BASE * 3, // 24
  xl: BASE * 4, // 32
  xxl: BASE * 5, // 40
  xxxl: BASE * 6, // 48
};

/**
 * Layout-level spacing tokens mapped from DESIGN.md.
 * - marginMain  : 1.25rem safety margin on horizontal edges.
 * - gutterGrid  : 1rem gutter between side-by-side cards.
 * - stackSm/Md/Lg : vertical rhythm between elements.
 * - insetCard   : interior padding for cards and content containers.
 */
export const layout = {
  marginMain: 20, // 1.25rem
  gutterGrid: 16, // 1rem
  stackSm: 8, // 0.5rem
  stackMd: 16, // 1rem
  stackLg: 24, // 1.5rem
  insetCard: 16, // 1rem
};

/**
 * Corner radii per DESIGN.md > Shapes.
 * Cards = 16, Buttons = 12, Inputs = 8.
 */
export const radii = {
  sm: 4, // 0.25rem
  default: 8, // 0.5rem  — also used for inputs
  md: 12, // 0.75rem — used for buttons
  lg: 16, // 1rem    — used for cards and modals
  xl: 24, // 1.5rem
  pill: 9999,
};

/**
 * Elevation tokens per DESIGN.md > Elevation & Depth.
 * Each entry contains both iOS (shadow*) and Android (elevation) props.
 */
export const shadows = {
  // Level 0 - solid background, no shadow.
  level0: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  // Level 1 - cards, inputs. Soft diffused shadow.
  // 0 4px 12px rgba(0,0,0,0.05)
  level1: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  // Level 2 - FABs, active/floating surfaces. Green-tinted glow.
  // 0 8px 20px rgba(46,125,50,0.10)
  level2: {
    shadowColor: '#2E7D32',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 6,
  },
};

export default { spacing, layout, radii, shadows };
