import React, { useEffect, useCallback } from 'react';
import { StyleSheet, View, Alert, Pressable, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  withRepeat,
  withTiming,
  useAnimatedStyle,
  withSequence,
  Easing,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { useTelemetry } from '@/hooks/use-telemetry';
import { useSessions } from '@/hooks/use-sessions';

export default function RecordingScreen() {
  const {
    isRecording,
    currentSpeed,
    gForce,
    countdown,
    falseStart,
    activeRun,
    completedRuns,
    startRun,
    cancelRun,
    stopRecording,
  } = useTelemetry();
  const { saveSession } = useSessions();

  // Animation values
  const pulseScale = useSharedValue(1);
  const dotOpacity = useSharedValue(1);

  useEffect(() => {
    if (isRecording) {
      // Pulse the record button
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.08, {
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
          }),
          withTiming(1, {
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
          }),
        ),
        -1,
        true,
      );

      // Blink the recording dot
      dotOpacity.value = withRepeat(
        withSequence(
          withTiming(0.2, { duration: 500 }),
          withTiming(1, { duration: 500 }),
        ),
        -1,
        true,
      );
    } else {
      pulseScale.value = withTiming(1, { duration: 200 });
      dotOpacity.value = withTiming(1, { duration: 200 });
    }
  }, [isRecording, pulseScale, dotOpacity]);

  const handlePrimaryPress = useCallback(async () => {
    if (countdown?.status === 'counting') {
      cancelRun();
      return;
    }
    try {
      await startRun();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to start run';
      Alert.alert('Error', message);
    }
  }, [countdown, cancelRun, startRun]);

  const handleEndSession = useCallback(async () => {
    const data = await stopRecording();
    if (data.length === 0) {
      Alert.alert('No Data', 'No telemetry data was recorded.');
      return;
    }
    Alert.alert(
      'Session Complete',
      `Recorded ${data.length} data points, ${completedRuns.length} run(s). Save this session?`,
      [
        { text: 'Discard', style: 'destructive' },
        {
          text: 'Save',
          onPress: async () => {
            const result = await saveSession(data, completedRuns);
            if (result.success) {
              Alert.alert(
                'Saved',
                `Session with ${data.length} points saved successfully.`,
              );
            } else {
              Alert.alert(
                'Error',
                result.error ?? 'Failed to save session.',
              );
            }
          },
        },
      ],
    );
  }, [stopRecording, saveSession, completedRuns]);

  const animatedButtonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  const animatedDotStyle = useAnimatedStyle(() => ({
    opacity: dotOpacity.value,
  }));

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <ThemedText style={styles.title}>RACEBOX</ThemedText>
          <View style={styles.statusContainer}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: activeRun
                    ? '#FF1744'
                    : isRecording
                      ? '#FFC107'
                      : '#00E676',
                },
              ]}
            />
            <ThemedText style={styles.statusText}>
              {activeRun ? 'RUN' : isRecording ? 'ARMED' : 'READY'}
            </ThemedText>
          </View>
        </View>

        {/* Countdown / False Start Banner */}
        {countdown && (
          <View style={styles.countdownBanner}>
            <ThemedText style={styles.countdownNumber}>
              {countdown.status === 'go' ? 'GO!' : countdown.secondsRemaining}
            </ThemedText>
          </View>
        )}
        {falseStart && !countdown && !activeRun && (
          <View style={styles.falseStartBanner}>
            <ThemedText style={styles.falseStartText}>
              FALSE START — {Math.abs(falseStart.reactionTimeSec).toFixed(2)}s lebih awal
            </ThemedText>
          </View>
        )}

        {/* Speed Display */}
        <View style={styles.mainDisplay}>
          <View style={styles.speedContainer}>
            <ThemedText style={styles.speedValue}>
              {Math.round(currentSpeed)}
            </ThemedText>
            <ThemedText style={styles.speedUnit}>km/h</ThemedText>
          </View>

          {/* G-Force Display */}
          <View style={styles.gForceContainer}>
            <View style={styles.gForceItem}>
              <ThemedText style={styles.gForceLabel}>LAT G</ThemedText>
              <ThemedText style={styles.gForceValue}>
                {gForce.y.toFixed(2)}
              </ThemedText>
            </View>
            <View style={styles.gForceDivider} />
            <View style={styles.gForceItem}>
              <ThemedText style={styles.gForceLabel}>LON G</ThemedText>
              <ThemedText style={styles.gForceValue}>
                {gForce.x.toFixed(2)}
              </ThemedText>
            </View>
            <View style={styles.gForceDivider} />
            <View style={styles.gForceItem}>
              <ThemedText style={styles.gForceLabel}>VERT G</ThemedText>
              <ThemedText style={styles.gForceValue}>
                {gForce.z.toFixed(2)}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* Live Drag Run Checkpoints */}
        {activeRun && (
          <View style={styles.runPanel}>
            <View style={styles.runPanelHeader}>
              <View style={styles.recordingDot} />
              <ThemedText style={styles.runPanelTitle}>
                RUN — RT {activeRun.reactionTimeSec.toFixed(2)}s — ET{' '}
                {activeRun.elapsedSec.toFixed(2)}s
              </ThemedText>
            </View>
            {activeRun.checkpointsReached.length === 0 ? (
              <ThemedText style={styles.runPanelHint}>
                Menunggu checkpoint pertama...
              </ThemedText>
            ) : (
              activeRun.checkpointsReached.map((cp) => (
                <View key={cp.id} style={styles.checkpointRow}>
                  <ThemedText style={styles.checkpointLabel}>
                    {cp.label}
                  </ThemedText>
                  <ThemedText style={styles.checkpointValue}>
                    {cp.timeFromLaunchSec.toFixed(2)}s
                  </ThemedText>
                  <ThemedText style={styles.checkpointSub}>
                    {Math.round(cp.speedAtCheckpointKmh)} km/h ·{' '}
                    {cp.maxForwardAccelG.toFixed(2)}g
                  </ThemedText>
                </View>
              ))
            )}
          </View>
        )}

        {/* Controls */}
        <View style={styles.controlsContainer}>
          {/* Timer / Status Indicator */}
          <View style={styles.timerContainer}>
            {activeRun ? (
              <>
                <Animated.View
                  style={[styles.recordingDot, animatedDotStyle]}
                />
                <ThemedText style={styles.timerText}>RUN IN PROGRESS</ThemedText>
              </>
            ) : countdown ? (
              <ThemedText style={styles.timerTextIdle}>
                {countdown.status === 'go' ? 'HOLD ON...' : 'GET READY'}
              </ThemedText>
            ) : isRecording ? (
              <ThemedText style={styles.timerTextIdle}>
                TAP FOR NEW RUN
              </ThemedText>
            ) : (
              <ThemedText style={styles.timerTextIdle}>
                TAP TO START
              </ThemedText>
            )}
          </View>

          {/* Primary Button */}
          <Pressable
            onPress={handlePrimaryPress}
            disabled={countdown?.status === 'go' || !!activeRun}>
            <Animated.View
              style={[
                styles.recordButton,
                {
                  backgroundColor: countdown?.status === 'counting' ? '#FF1744' : '#00E676',
                  shadowColor: countdown?.status === 'counting' ? '#FF1744' : '#00E676',
                  opacity: countdown?.status === 'go' || activeRun ? 0.4 : 1,
                },
                isRecording && animatedButtonStyle,
              ]}>
              <ThemedText style={styles.recordButtonText}>
                {countdown?.status === 'counting'
                  ? 'CANCEL'
                  : isRecording
                    ? 'NEW RUN'
                    : 'START'}
              </ThemedText>
            </Animated.View>
          </Pressable>

          {/* End Session */}
          {isRecording && !countdown && !activeRun && (
            <Pressable onPress={handleEndSession} style={styles.endSessionLink}>
              <ThemedText style={styles.endSessionText}>
                End Session & Save
              </ThemedText>
            </Pressable>
          )}
        </View>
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
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 0 : 20,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#333',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 4,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#AAA',
    letterSpacing: 1,
  },
  mainDisplay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 32,
  },
  speedContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedValue: {
    fontSize: 120,
    fontWeight: '900',
    color: '#00E676',
    includeFontPadding: false,
    lineHeight: 130,
    fontVariant: ['tabular-nums'],
  },
  speedUnit: {
    fontSize: 22,
    fontWeight: '700',
    color: '#666',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: -4,
  },
  gForceContainer: {
    flexDirection: 'row',
    backgroundColor: '#111111',
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 16,
    width: '100%',
    justifyContent: 'space-evenly',
    borderWidth: 1,
    borderColor: '#222',
  },
  gForceItem: {
    alignItems: 'center',
    flex: 1,
  },
  gForceLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 6,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  gForceValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  gForceDivider: {
    width: 1,
    backgroundColor: '#222',
  },
  countdownBanner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  countdownNumber: {
    fontSize: 64,
    fontWeight: '900',
    color: '#FFC107',
    fontVariant: ['tabular-nums'],
  },
  falseStartBanner: {
    backgroundColor: '#3A1010',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FF1744',
  },
  falseStartText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FF5252',
    letterSpacing: 0.5,
  },
  endSessionLink: {
    marginTop: 14,
    paddingVertical: 6,
  },
  endSessionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
    letterSpacing: 0.5,
    textDecorationLine: 'underline',
  },
  runPanel: {
    backgroundColor: '#111111',
    borderRadius: 16,
    padding: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    gap: 10,
  },
  runPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  runPanelTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FF1744',
    letterSpacing: 1.5,
  },
  runPanelHint: {
    fontSize: 12,
    color: '#666',
  },
  checkpointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkpointLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    flex: 1,
  },
  checkpointValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#00E676',
    fontVariant: ['tabular-nums'],
    marginRight: 10,
  },
  checkpointSub: {
    fontSize: 11,
    color: '#888',
    fontVariant: ['tabular-nums'],
  },
  controlsContainer: {
    alignItems: 'center',
    paddingTop: 16,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    height: 28,
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FF1744',
    marginRight: 10,
  },
  timerText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    letterSpacing: 2,
  },
  timerTextIdle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#555',
    letterSpacing: 2,
  },
  recordButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 12,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    marginBottom: 8,
  },
  recordButtonText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0A0A0A',
    letterSpacing: 3,
  },
});