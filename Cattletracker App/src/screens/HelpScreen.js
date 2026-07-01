import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Header } from '../components';
import { colors, spacing, typography } from '../theme';

export default function HelpScreen({ navigation }) {
  const items = [
    {
      id: 'fence',
      title: 'Drawing a pasture boundary',
      body:
        'Open Map, tap Edit Mode, choose Polygon, Rectangle, or Circle, then Save Geofence. Drag corner handles to adjust.',
    },
    {
      id: 'alerts',
      title: 'Alerts',
      body:
        'Alerts appear when cattle breach the saved boundary. Resolve alerts from the admin portal if you use an admin account.',
    },
    {
      id: 'support',
      title: 'Contact support',
      body: 'Email your ranch administrator or IT contact for account issues.',
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="GrazeGuard" onBackPress={() => navigation.goBack()} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[typography.headlineLg, styles.title]}>Help</Text>
        <Text style={[typography.bodyMd, styles.subtitle]}>
          Quick answers for using Cattle Safety & Tracking.
        </Text>

        {items.map((item) => (
          <Card key={item.id} padded style={styles.card}>
            <Text style={[typography.headlineSm, styles.cardTitle]}>
              {item.title}
            </Text>
            <Text style={[typography.bodyMd, styles.cardBody]}>{item.body}</Text>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  title: {
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  card: {
    marginBottom: spacing.md,
  },
  cardTitle: {
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  cardBody: {
    color: colors.textSecondary,
  },
});
