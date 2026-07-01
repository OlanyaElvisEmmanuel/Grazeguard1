import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radii, spacing, typography } from '../theme';

/**
 * Chip - filter/selector pill used on list screens (e.g. herd filters).
 *
 * Follows DESIGN.md > Components > Chips:
 *   "secondary light green (#A5D6A7) background with dark green text" for
 *   active chips. Inactive chips use the neutral surface-container background.
 */
export default function Chip({
  label,
  selected = false,
  onPress,
  size = 'md',
  style,
  textStyle,
}) {
  const sizeStyle = size === 'sm' ? styles.sizeSm : styles.sizeMd;
  const labelStyle = size === 'sm' ? typography.labelMd : typography.bodyMd;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        sizeStyle,
        selected ? styles.selected : styles.unselected,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text
        style={[
          labelStyle,
          selected ? styles.labelSelected : styles.labelUnselected,
          textStyle,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeMd: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 2,
    minHeight: 34,
  },
  sizeSm: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs,
    minHeight: 26,
  },
  selected: {
    backgroundColor: colors.secondaryLight,
    borderColor: colors.secondaryLight,
  },
  unselected: {
    backgroundColor: colors.surfaceContainerHigh,
    borderColor: colors.surfaceContainerHigh,
  },
  labelSelected: {
    color: colors.primaryDark,
    fontWeight: '600',
  },
  labelUnselected: {
    color: colors.textPrimary,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.85,
  },
});
