import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, radii, spacing, typography } from '../theme';

/**
 * CustomButton
 *
 * Variants:
 *  - primary  : solid green fill, white label (default).
 *  - secondary: white fill with primary-green outline and label.
 *  - ghost    : transparent, used for "Skip" style links.
 *  - danger   : solid red fill, used for destructive actions.
 *
 * Sizes:
 *  - md (default, 48px min-height per DESIGN.md).
 *  - lg (56px for hero CTAs like "Get Started").
 */
export default function CustomButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  leftIcon = null,
  rightIcon = null,
  disabled = false,
  loading = false,
  fullWidth = true,
  style,
  labelStyle,
}) {
  const variantStyle = VARIANT_STYLES[variant] ?? VARIANT_STYLES.primary;
  const sizeStyle = SIZE_STYLES[size] ?? SIZE_STYLES.md;
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        sizeStyle.container,
        variantStyle.container,
        fullWidth && styles.fullWidth,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variantStyle.label.color} />
      ) : (
        <View style={styles.content}>
          {leftIcon ? <View style={styles.iconLeft}>{leftIcon}</View> : null}
          <Text
            numberOfLines={1}
            style={[typography.buttonLabel, variantStyle.label, labelStyle]}
          >
            {label}
          </Text>
          {rightIcon ? <View style={styles.iconRight}>{rightIcon}</View> : null}
        </View>
      )}
    </Pressable>
  );
}

const VARIANT_STYLES = {
  primary: {
    container: {
      backgroundColor: colors.primary,
      borderWidth: 0,
    },
    label: { color: colors.onPrimary },
  },
  secondary: {
    container: {
      backgroundColor: colors.white,
      borderWidth: 1.5,
      borderColor: colors.primary,
    },
    label: { color: colors.primary },
  },
  ghost: {
    container: {
      backgroundColor: colors.transparent,
      borderWidth: 0,
    },
    label: { color: colors.primary },
  },
  danger: {
    container: {
      backgroundColor: colors.danger,
      borderWidth: 0,
    },
    label: { color: colors.white },
  },
};

const SIZE_STYLES = {
  md: {
    container: {
      minHeight: 48,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm + 2,
    },
  },
  lg: {
    container: {
      minHeight: 56,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.md,
    },
  },
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.md, // Buttons = 12px per DESIGN.md.
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLeft: {
    marginRight: spacing.sm,
  },
  iconRight: {
    marginLeft: spacing.sm,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.5,
  },
});
