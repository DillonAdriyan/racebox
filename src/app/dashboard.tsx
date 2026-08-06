import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Platform,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/themed-text';
import DragRunResults from '@/components/DragRunResults';
import { useSessions, type RaceSession } from '@/hooks/use-sessions';
import type { TelemetryPoint } from '@/types/telemetry';

// Chart pakai recharts -> cuma jalan di web, sama seperti sebelumnya
let TelemetryChart: any = null;
let SpeedDistanceChart: any = null;
if (Platform.OS === 'web') {
  TelemetryChart = require('@/components/TelemetryChart').default;
  SpeedDistanceChart = require('@/components/SpeedDistanceChart').default;
}

function formatDuration(telemetry: TelemetryPoint[]): string {
  if (telemetry.length < 2) return '0:00';
  const durationMs = telemetry[telemetry.length - 1].timestamp - telemetry[0].timestamp;
  const totalSeconds = Math.round(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function getTopSpeed(telemetry: TelemetryPoint[]): number {
  if (telemetry.length === 0) return 0;
  return Math.round(Math.max(...telemetry.map((p) => p.speed_kmh)));
}

function getTotalDistanceKm(telemetry: TelemetryPoint[]): string {
  if (telemetry.length === 0) return '0.00';
  return (telemetry[telemetry.length - 1].distance_m / 1000).toFixed(2);
}

function formatSessionLabel(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function DashboardScreen() {
  const { sessions, loading } = useSessions();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId && sessions.length > 0) {
      setSelectedId(sessions[0].id);
    }
  }, [sessions, selectedId]);

  const selectedSession = useMemo<RaceSession | undefined>(
    () => sessions.find((s) => s.id === selectedId) ?? sessions[0],
    [sessions, selectedId],
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#00E676" />
        </View>
      </SafeAreaView>
    );
  }

  if (!selectedSession) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ThemedText style={styles.noData}>Belum ada sesi yang tersimpan.</ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  const telemetry = selectedSession.telemetry_data ?? [];
  const dragRuns = selectedSession.drag_runs ?? [];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <ThemedText style={styles.title}>Analisis Sesi</ThemedText>
          <ThemedText style={styles.subtitle}>
            {new Date(selectedSession.created_at).toLocaleString('id-ID')}
          </ThemedText>
        </View>

        {/* Pemilih sesi */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.pickerRow}
          contentContainerStyle={styles.pickerContent}
        >
          {sessions.map((s) => {
            const active = s.id === selectedSession.id;
            return (
              <Pressable
                key={s.id}
                onPress={() => setSelectedId(s.id)}
                style={[styles.pickerPill, active && styles.pickerPillActive]}
              >
                <ThemedText
                  style={[styles.pickerPillText, active && styles.pickerPillTextActive]}
                >
                  {formatSessionLabel(s.created_at)}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Ringkasan statistik sesi */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <ThemedText style={styles.statValue}>{getTopSpeed(telemetry)}</ThemedText>
            <ThemedText style={styles.statLabel}>TOP KM/H</ThemedText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <ThemedText style={styles.statValue}>{getTotalDistanceKm(telemetry)}</ThemedText>
            <ThemedText style={styles.statLabel}>KM</ThemedText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <ThemedText style={styles.statValue}>{formatDuration(telemetry)}</ThemedText>
            <ThemedText style={styles.statLabel}>DURASI</ThemedText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <ThemedText style={styles.statValue}>{dragRuns.length}</ThemedText>
            <ThemedText style={styles.statLabel}>RUNS</ThemedText>
          </View>
        </View>

        {/* Hasil drag run -- ini yang dianalisis, sama seperti history RaceBox asli */}
        <View style={styles.sectionBlock}>
          <ThemedText style={styles.sectionTitle}>DRAG RUN RESULTS</ThemedText>
          <DragRunResults runs={dragRuns} />
        </View>

        {/* Grafik -- web only, sama seperti sebelumnya */}
        <View style={styles.sectionBlock}>
          <ThemedText style={styles.sectionTitle}>GRAFIK</ThemedText>
          {Platform.OS === 'web' && TelemetryChart && SpeedDistanceChart ? (
            <View style={styles.chartStack}>
              <TelemetryChart telemetryData={telemetry} />
              <SpeedDistanceChart telemetryData={telemetry} />
            </View>
          ) : (
            <View style={styles.webOnly}>
              <ThemedText style={styles.webOnlyText}>
                Grafik hanya tersedia di versi web.
              </ThemedText>
              <ThemedText style={styles.webOnlySub}>
                Tekan 'w' di terminal untuk membuka versi web.
              </ThemedText>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  container: {
    padding: 24,
    paddingBottom: 40,
    gap: 24,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A0A0A',
  },
  noData: {
    color: '#888',
    fontSize: 16,
  },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#333',
    paddingBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1,
    marginBottom: 8,
  },
  subtitle: {
    color: '#AAA',
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  pickerRow: {
    flexGrow: 0,
  },
  pickerContent: {
    gap: 8,
    paddingRight: 8,
  },
  pickerPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: '#222',
  },
  pickerPillActive: {
    backgroundColor: '#00E676',
    borderColor: '#00E676',
  },
  pickerPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#888',
  },
  pickerPillTextActive: {
    color: '#0A0A0A',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#111111',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#222',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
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
  sectionBlock: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#666',
    letterSpacing: 2,
  },
  chartStack: {
    gap: 16,
  },
  webOnly: {
    padding: 20,
    backgroundColor: '#111',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  webOnlyText: {
    color: '#00E676',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  webOnlySub: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
  },
});
