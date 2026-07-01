import React from 'react';
import { StyleSheet, View } from 'react-native';
import SkeletonLoader from './SkeletonLoader';
import Card from './Card';
import { spacing, radii } from '../theme';

export default function SkeletonList({ count = 4, type = 'card' }) {
  const items = Array.from({ length: count }, (_, i) => i);

  if (type === 'card') {
    return (
      <View style={styles.container}>
        {items.map((i) => (
          <Card key={i} style={styles.card}>
            <View style={styles.row}>
              <SkeletonLoader width={56} height={56} borderRadius={28} />
              <View style={styles.content}>
                <SkeletonLoader width="60%" height={20} style={styles.mb} />
                <SkeletonLoader width="80%" height={16} style={styles.mb} />
                <SkeletonLoader width="40%" height={12} />
              </View>
            </View>
          </Card>
        ))}
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  card: {
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    marginLeft: spacing.md,
  },
  mb: {
    marginBottom: spacing.sm,
  },
});
