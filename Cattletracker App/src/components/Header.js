import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { getImageUrl } from '../services/apiCore';
import { colors, spacing, typography } from '../theme';

/**
 * Header
 *
 * Top app bar used on most screens. Matches the GrazeGuard wordmark header from the
 * design (menu / brand / avatar layout). All slots are optional so this
 * component can also be used for simple back-button headers.
 */
export default function Header({
  title = 'GrazeGuard',
  onMenuPress,
  onAvatarPress,
  onBackPress,
  avatarUri,
  rightIconName,
  onRightPress,
  unreadCount = 0,
}) {
  return (
    <View style={styles.container}>
      <View style={styles.side}>
        {onBackPress ? (
          <IconButton iconName="arrow-back" onPress={onBackPress} />
        ) : onMenuPress ? (
          <IconButton iconName="menu" onPress={onMenuPress} />
        ) : null}
      </View>

      <View style={styles.titleWrap}>
        <Image source={require('../../assets/icon.png')} style={{ width: 28, height: 28, resizeMode: 'contain', marginRight: 8, borderRadius: 6 }} />
        <Text style={[typography.headlineSm, styles.title]} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={[styles.side, styles.sideRight]}>
        {rightIconName ? (
          <View>
            <IconButton iconName={rightIconName} onPress={onRightPress} />
            {unreadCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadCount > 99 ? '99+' : String(unreadCount)}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
        {avatarUri || onAvatarPress ? (
          <Pressable
            onPress={onAvatarPress}
            style={styles.avatarWrap}
            hitSlop={6}
          >
            {avatarUri ? (
              <Image source={{ uri: getImageUrl(avatarUri) }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Ionicons name="person" size={18} color={colors.textSecondary} />
              </View>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function IconButton({ iconName, onPress }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={styles.iconButton}>
      <Ionicons name={iconName} size={24} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md + 4,
    paddingVertical: spacing.sm + 4,
    backgroundColor: colors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  side: {
    width: 88,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sideRight: {
    justifyContent: 'flex-end',
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    textAlign: 'center',
    color: colors.primary,
    letterSpacing: 1.2,
    fontWeight: '700',
  },
  iconButton: {
    padding: 4,
  },
  avatarWrap: {
    marginLeft: spacing.sm,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceContainerHigh,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: colors.danger,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: colors.white,
  },
  badgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
});
