import React, { useMemo } from 'react';
import { View, StyleSheet, ActivityIndicator, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/themed-text';
import { useSessions } from '@/hooks/use-sessions';

// Conditionally import TelemetryChart so it doesn't crash on native
let TelemetryChart: any = null;
if (Platform.OS === 'web') {
  TelemetryChart = require('@/components/TelemetryChart').default;
}

export default function DashboardScreen() {
  const { sessions, loading } = useSessions();
  const latestSession = useMemo(() => sessions[0], [sessions]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#00E676" />
        </View>
      </SafeAreaView>
    );
  }

  if (!latestSession) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ThemedText style={styles.noData}>No test sessions found.</ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <ThemedText style={styles.title}>Vehicle Telemetry Analysis</ThemedText>
          <ThemedText style={styles.subtitle}>
            Time: {new Date(latestSession.created_at).toLocaleString('id-ID')}
          </ThemedText>
        </View>

        <View style={styles.chartContainer}>
          {Platform.OS === 'web' && TelemetryChart ? (
            <TelemetryChart telemetryData={latestSession.telemetry_data} />
          ) : (
            <View style={styles.webOnly}>
              <ThemedText style={styles.webOnlyText}>
                Charts are only available on the web version.
              </ThemedText>
              <ThemedText style={styles.webOnlySub}>
                To view telemetry graphs, press 'w' in the terminal to open the web version.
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
    marginBottom: 24,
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
  chartContainer: {
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
    width: '100%',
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
  }
});
