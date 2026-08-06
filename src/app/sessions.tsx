import React, { useCallback } from 'react';
import {
  StyleSheet,
  View,
  FlatList,
  Alert,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { useSessions, type RaceSession } from '@/hooks/use-sessions';
import type { TelemetryPoint } from '@/types/telemetry';
import type { DragRunResult } from '@/lib/drag-run';

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDuration(telemetry: TelemetryPoint[]): string {
  if (telemetry.length < 2) return '0:00';
  const durationMs = telemetry[telemetry.length - 1].timestamp - telemetry[0].timestamp;
  const totalSeconds = Math.round(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function getMaxSpeed(telemetry: TelemetryPoint[]): number {
  if (telemetry.length === 0) return 0;
  return Math.round(Math.max(...telemetry.map((p) => p.speed_kmh)));
}

function getMaxGForce(telemetry: TelemetryPoint[]): string {
  if (telemetry.length === 0) return '0.00';
  const maxG = Math.max(
    ...telemetry.map((p) =>
      Math.sqrt(p.g_force_x ** 2 + p.g_force_y ** 2),
    ),
  );
  return maxG.toFixed(2);
}

function getBestQuarterMileEt(dragRuns: DragRunResult[]): string {
  const times = dragRuns
    .flatMap((run) => run.checkpoints)
    .filter((cp) => cp.id === 'dist_402m')
    .map((cp) => cp.timeFromLaunchSec);
  if (times.length === 0) return '--';
  return `${Math.min(...times).toFixed(2)}s`;
}

function SessionCard({
  session,
  onDelete,
}: {
  session: RaceSession;
  onDelete: (id: string) => void;
}) {
  const telemetry = session.telemetry_data ?? [];

  const handleDelete = useCallback(() => {
    Alert.alert(
      'Delete Session',
      'Are you sure you want to delete this session?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDelete(session.id),
        },
      ],
    );
  }, [session.id, onDelete]);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <ThemedText style={styles.cardDate}>
          {formatDate(session.created_at)}
        </ThemedText>
        <Pressable
          onPress={handleDelete}
          style={({ pressed }) => [
            styles.deleteButton,
            pressed && styles.deleteButtonPressed,
          ]}>
          <ThemedText style={styles.deleteText}>✕</ThemedText>
        </Pressable>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <ThemedText style={styles.statValue}>
            {getMaxSpeed(telemetry)}
          </ThemedText>
          <ThemedText style={styles.statLabel}>MAX km/h</ThemedText>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <ThemedText style={styles.statValue}>
            {formatDuration(telemetry)}
          </ThemedText>
          <ThemedText style={styles.statLabel}>DURATION</ThemedText>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <ThemedText style={styles.statValue}>
            {getMaxGForce(telemetry)}
          </ThemedText>
          <ThemedText style={styles.statLabel}>MAX G</ThemedText>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <ThemedText style={styles.statValue}>
            {getBestQuarterMileEt(session.drag_runs ?? [])}
          </ThemedText>
          <ThemedText style={styles.statLabel}>BEST 1/4 MI</ThemedText>
        </View>
      </View>
    </View>
  );
}

export default function SessionsScreen() {
  const { sessions, loading, fetchSessions, deleteSession } = useSessions();

  const renderItem = useCallback(
    ({ item }: { item: RaceSession }) => (
      <SessionCard session={item} onDelete={deleteSession} />
    ),
    [deleteSession],
  );

  const renderEmpty = useCallback(() => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <ThemedText style={styles.emptyIcon}>🏁</ThemedText>
        <ThemedText style={styles.emptyTitle}>No sessions yet</ThemedText>
        <ThemedText style={styles.emptySubtitle}>
          Record your first session from the Record tab
        </ThemedText>
      </View>
    );
  }, [loading]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <ThemedText style={styles.title}>SESSIONS</ThemedText>
          <ThemedText style={styles.count}>
            {sessions.length} recorded
          </ThemedText>
        </View>

        {loading && sessions.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#00E676" />
          </View>
        ) : (
          <FlatList
            data={sessions}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={renderEmpty}
            refreshControl={
              <RefreshControl
                refreshing={loading}
                onRefresh={fetchSessions}
                tintColor="#00E676"
                colors={['#00E676']}
              />
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: 8,
    paddingBottom: 16,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#333',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 4,
  },
  count: {
    fontSize: 13,
    fontWeight: '600',
    color: '#555',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingTop: 16,
    paddingBottom: 32,
    gap: 12,
  },
  card: {
    backgroundColor: '#111111',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#222',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardDate: {
    fontSize: 14,
    fontWeight: '600',
    color: '#AAA',
  },
  deleteButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1A1A1A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteButtonPressed: {
    backgroundColor: '#FF1744',
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#555',
    letterSpacing: 1,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#222',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 120,
    gap: 12,
  },
  emptyIcon: {
    fontSize: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#666',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#444',
    textAlign: 'center',
  },
});
