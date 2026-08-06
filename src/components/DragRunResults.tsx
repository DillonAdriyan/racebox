import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import type { DragRunResult } from '@/lib/drag-run';

interface DragRunResultsProps {
  runs: DragRunResult[];
}

function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function DragRunResults({ runs }: DragRunResultsProps) {
  if (runs.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <ThemedText style={styles.emptyText}>
          Tidak ada drag run terdeteksi di sesi ini.
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {runs.map((run, index) => (
        <View key={run.launchTimestamp} style={styles.runCard}>
          <View style={styles.runHeader}>
            <View>
              <ThemedText style={styles.runTitle}>RUN {index + 1}</ThemedText>
              <ThemedText style={styles.runMeta}>
                Launch {formatClock(run.launchTimestamp)} · RT {run.reactionTimeSec.toFixed(2)}s
              </ThemedText>
            </View>
            <View style={styles.runTopSpeed}>
              <ThemedText style={styles.runTopSpeedValue}>
                {Math.round(run.topSpeedKmh)}
              </ThemedText>
              <ThemedText style={styles.runTopSpeedLabel}>TOP KM/H</ThemedText>
            </View>
            {!run.valid && (
              <View style={styles.invalidBadge}>
                <ThemedText style={styles.invalidBadgeText}>INVALID</ThemedText>
              </View>
            )}
          </View>

          {run.checkpoints.length === 0 ? (
            <ThemedText style={styles.noCheckpointText}>
              {run.invalidReason ?? 'Tidak ada checkpoint tercapai sebelum run berhenti.'}
            </ThemedText>
          ) : (
            <View style={styles.table}>
              <View style={styles.tableHeaderRow}>
                <ThemedText style={[styles.th, styles.colLabel]}>CHECKPOINT</ThemedText>
                <ThemedText style={[styles.th, styles.colValue]}>ET</ThemedText>
                <ThemedText style={[styles.th, styles.colValue]}>SPEED</ThemedText>
                <ThemedText style={[styles.th, styles.colValue]}>ACCEL</ThemedText>
              </View>
              {run.checkpoints.map((cp) => (
                <View key={cp.id} style={styles.tableRow}>
                  <ThemedText style={[styles.td, styles.colLabel]}>{cp.label}</ThemedText>
                  <ThemedText style={[styles.td, styles.colValue, styles.tdHighlight]}>
                    {cp.timeFromLaunchSec.toFixed(2)}s
                  </ThemedText>
                  <ThemedText style={[styles.td, styles.colValue]}>
                    {Math.round(cp.speedAtCheckpointKmh)} km/h
                  </ThemedText>
                  <ThemedText style={[styles.td, styles.colValue]}>
                    {cp.maxForwardAccelG.toFixed(2)}g
                  </ThemedText>
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    width: '100%',
  },
  emptyBox: {
    padding: 20,
    backgroundColor: '#111',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222',
    alignItems: 'center',
  },
  emptyText: {
    color: '#666',
    fontSize: 13,
  },
  runCard: {
    backgroundColor: '#111111',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#222',
  },
  runHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  runTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  runMeta: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  runTopSpeed: {
    alignItems: 'flex-end',
  },
  runTopSpeedValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#00E676',
    fontVariant: ['tabular-nums'],
  },
  runTopSpeedLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#555',
    letterSpacing: 1,
  },
  invalidBadge: {
    backgroundColor: '#3A1010',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    position: 'absolute',
    right: 0,
    top: -4,
  },
  invalidBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FF5252',
    letterSpacing: 0.5,
  },
  noCheckpointText: {
    fontSize: 12,
    color: '#888',
  },
  table: {
    gap: 8,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
    paddingBottom: 6,
  },
  th: {
    fontSize: 10,
    fontWeight: '700',
    color: '#555',
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  td: {
    fontSize: 13,
    fontWeight: '600',
    color: '#DDD',
  },
  tdHighlight: {
    color: '#38bdf8',
    fontWeight: '800',
  },
  colLabel: {
    flex: 1.2,
  },
  colValue: {
    flex: 1,
    textAlign: 'right',
  },
});
