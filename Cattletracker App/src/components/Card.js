import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { colors, radii, shadows, spacing } from '../theme';

/**
 * Card
 *
 * Elevated white surface per DESIGN.md:
 *  - 16px (radii.lg) corner radius
 *  - 16px (spacing.md / layout.insetCard) interior padding by default
 *  - 1px hairline border (#E0E0E0) for bright-light legibility
 *  - Level-1 ambient shadow (or Level-2 when `elevated` is true)
 *
 * If `onPress` is provided the card becomes pressable and gets a subtle
 * press-opacity reaction and scale animation while still remaining a card visually.
 */
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function Card({
  children,
  onPress,
  elevated = false,
  padded = true,
  style,
  contentStyle,
  statusStripColor, // optional colored left strip, used by CattleCard but
                    // exposed here so ad-hoc cards can use it too.
}) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.98, { damping: 15, stiffness: 200 });
  };
  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 200 });
  };

  const Container = onPress ? AnimatedPressable : View;

  return (
    <Container
      onPress={onPress}
      onPressIn={onPress ? handlePressIn : undefined}
      onPressOut={onPress ? handlePressOut : undefined}
      style={[
        styles.card,
        elevated ? shadows.level2 : shadows.level1,
        style,
        onPress ? animStyle : null,
      ]}
    >
      {statusStripColor ? (
        <View style={[styles.statusStrip, { backgroundColor: statusStripColor }]} />
      ) : null}
      <View style={[padded && styles.padded, contentStyle]}>{children}</View>
    </Container>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.lg, // Cards = 16px per DESIGN.md.
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  padded: {
    padding: spacing.md, // layout.insetCard = 16.
  },
  pressed: {
    opacity: 0.9,
  },
  statusStrip: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    borderTopLeftRadius: radii.lg,
    borderBottomLeftRadius: radii.lg,
  },
});
