import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import LottieView from 'lottie-react-native';

import { CustomButton } from '../components';
import { ONBOARDING_SLIDES } from '../data/constants';
import { setOnboardingComplete } from '../services/session';
import { colors, radii, spacing, typography } from '../theme';

const { width } = Dimensions.get('window');

/**
 * OnboardingScreen
 *
 * Animations:
 *  1. Scroll-driven parallax/fade: illustration scale + opacity + translation
 *     are interpolated against the FlatList's scroll offset so each slide
 *     drifts in as the user swipes.
 *  2. Animated page dots: the dot corresponding to the focused slide expands
 *     and brightens; all dots animate continuously, not via discrete state.
 *  3. Continuous icon pulse: a background ring behind each illustration breathes
 *     on a loop to give the screen a sense of "live" status monitoring.
 *  4. CTA entrance: button slides up + fades in once on mount.
 *
 * All animations use the native driver so they run on the UI thread and stay
 * smooth during scroll.
 */
export default function OnboardingScreen({ navigation }) {
  const listRef = useRef(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const ctaAnim = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const [index, setIndex] = useState(0);
  const [navigating, setNavigating] = useState(false);

  const isLast = index === ONBOARDING_SLIDES.length - 1;

  // CTA entrance — plays once on mount.
  useEffect(() => {
    Animated.timing(ctaAnim, {
      toValue: 1,
      duration: 500,
      delay: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [ctaAnim]);

  // Continuous breathing pulse behind the illustration.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const completeOnboarding = useCallback(async () => {
    if (navigating) return;
    setNavigating(true);
    try {
      // Do not block user flow on storage write errors.
      await setOnboardingComplete();
    } catch (_) {
      // no-op
    } finally {
      navigation.replace('Login');
      setNavigating(false);
    }
  }, [navigation, navigating]);

  const goNext = useCallback(() => {
    if (isLast) {
      completeOnboarding();
      return;
    }
    listRef.current?.scrollToIndex({ index: index + 1, animated: true });
  }, [completeOnboarding, index, isLast]);

  const goBack = useCallback(() => {
    if (index === 0) return;
    listRef.current?.scrollToIndex({ index: index - 1, animated: true });
  }, [index]);

  const skip = useCallback(() => {
    completeOnboarding();
  }, [completeOnboarding]);

  const ctaTranslateY = ctaAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [28, 0],
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={goBack}
          hitSlop={8}
          style={[styles.topBtn, index === 0 && styles.topBtnHidden]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
        </Pressable>
        <Pressable onPress={skip} hitSlop={8} disabled={navigating}>
          <Text style={[typography.bodyMd, styles.skipText]}>Skip</Text>
        </Pressable>
      </View>

      <Animated.FlatList
        ref={listRef}
        data={ONBOARDING_SLIDES}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item, index: slideIndex }) => (
          <Slide
            slide={item}
            index={slideIndex}
            scrollX={scrollX}
            pulse={pulse}
          />
        )}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: true },
        )}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => {
          const newIndex = Math.round(
            e.nativeEvent.contentOffset.x / width,
          );
          setIndex(newIndex);
        }}
      />

      <View style={styles.dots}>
        {ONBOARDING_SLIDES.map((slide, i) => (
          <AnimatedDot key={slide.id} index={i} scrollX={scrollX} />
        ))}
      </View>

      <Animated.View
        style={[
          styles.cta,
          { opacity: ctaAnim, transform: [{ translateY: ctaTranslateY }] },
        ]}
      >
        <CustomButton
          label={isLast ? 'Get Started' : 'Next'}
          size="lg"
          onPress={goNext}
          disabled={navigating}
          rightIcon={
            <Ionicons name="arrow-forward" size={18} color={colors.white} />
          }
          labelStyle={isLast ? styles.ctaLabelUpper : null}
        />
      </Animated.View>
    </SafeAreaView>
  );
}

function Slide({ slide, index, scrollX, pulse }) {
  // Range of scrollX values over which this slide is on screen.
  const inputRange = [
    (index - 1) * width,
    index * width,
    (index + 1) * width,
  ];

  // Illustration: scales from 0.82 -> 1 -> 0.82 as the slide enters/leaves.
  const illoScale = scrollX.interpolate({
    inputRange,
    outputRange: [0.82, 1, 0.82],
    extrapolate: 'clamp',
  });
  const illoOpacity = scrollX.interpolate({
    inputRange,
    outputRange: [0.35, 1, 0.35],
    extrapolate: 'clamp',
  });
  // Parallax: illustration shifts opposite to swipe for depth.
  const illoTranslateX = scrollX.interpolate({
    inputRange,
    outputRange: [width * 0.3, 0, -width * 0.3],
    extrapolate: 'clamp',
  });

  // Text: rises into place as the slide settles.
  const textTranslateY = scrollX.interpolate({
    inputRange,
    outputRange: [40, 0, 40],
    extrapolate: 'clamp',
  });
  const textOpacity = scrollX.interpolate({
    inputRange,
    outputRange: [0, 1, 0],
    extrapolate: 'clamp',
  });

  // Breathing pulse ring behind the icon.
  const pulseScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.15],
  });
  const pulseOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.4, 0],
  });

  return (
    <View style={[styles.slide, { width }]}>
      <Animated.View
        style={[
          styles.illustration,
          { backgroundColor: slide.accent },
          {
            opacity: illoOpacity,
            transform: [
              { translateX: illoTranslateX },
              { scale: illoScale },
            ],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.pulseRing,
            {
              opacity: pulseOpacity,
              transform: [{ scale: pulseScale }],
            },
          ]}
        />
        <LottieView
          source={slide.lottie}
          autoPlay
          loop
          resizeMode="contain"
          style={styles.lottie}
        />
      </Animated.View>

      <Animated.View
        style={{
          opacity: textOpacity,
          transform: [{ translateY: textTranslateY }],
        }}
      >
        <Text style={[typography.headlineLg, styles.title]}>{slide.title}</Text>
        <Text style={[typography.bodyLg, styles.description]}>
          {slide.description}
        </Text>
      </Animated.View>
    </View>
  );
}

function AnimatedDot({ index, scrollX }) {
  const inputRange = [
    (index - 1) * width,
    index * width,
    (index + 1) * width,
  ];

  // The native animated module only supports `transform` and `opacity`
  // (not `width` or `backgroundColor`), so we crossfade two static dots
  // instead of tweening size/color. Both layers share the same center via
  // absolute positioning inside a fixed-width container.
  const activeOpacity = scrollX.interpolate({
    inputRange,
    outputRange: [0, 1, 0],
    extrapolate: 'clamp',
  });
  const inactiveOpacity = scrollX.interpolate({
    inputRange,
    outputRange: [1, 0, 1],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.dotOuter}>
      <Animated.View
        style={[styles.dotInactive, { opacity: inactiveOpacity }]}
      />
      <Animated.View
        style={[
          styles.dotActive,
          styles.dotOverlay,
          { opacity: activeOpacity },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  topBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBtnHidden: {
    opacity: 0,
  },
  skipText: {
    color: colors.primary,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  slide: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    alignItems: 'center',
  },
  illustration: {
    width: width - spacing.lg * 2,
    height: width - spacing.lg * 2,
    maxHeight: 340,
    borderRadius: radii.lg + 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
    overflow: 'hidden',
  },
  pulseRing: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  lottie: {
    width: '80%',
    height: '80%',
  },
  title: {
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
  },
  description: {
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  dotOuter: {
    width: 32,
    height: 8,
    marginHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotInactive: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.outlineVariant,
  },
  dotActive: {
    width: 32,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  dotOverlay: {
    position: 'absolute',
  },
  cta: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  ctaLabelUpper: {
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
