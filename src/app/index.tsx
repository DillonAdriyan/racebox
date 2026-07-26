import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  const { isRecording, currentSpeed, gForce, startRecording, stopRecording } =
    useTelemetry();
  const { saveSession } = useSessions();

  const [elapsedTime, setElapsedTime] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Animation values
  const pulseScale = useSharedValue(1);
  const dotOpacity = useSharedValue(1);

  useEffect(() => {
    if (isRecording) {
      setElapsedTime(0);
      timerRef.current = setInterval(() => {
        setElapsedTime((prev) => prev + 1);
      }, 1000);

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
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      pulseScale.value = withTiming(1, { duration: 200 });
      dotOpacity.value = withTiming(1, { duration: 200 });
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isRecording, pulseScale, dotOpacity]);

  const formatTime = useCallback((seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }, []);

  const handleToggleRecording = useCallback(async () => {
    if (isRecording) {
      const data = await stopRecording();
      if (data.length === 0) {
        Alert.alert('No Data', 'No telemetry data was recorded.');
        return;
      }
      Alert.alert(
        'Session Complete',
        `Recorded ${data.length} data points. Save this session?`,
        [
          { text: 'Discard', style: 'destructive' },
          {
            text: 'Save',
            onPress: async () => {
              const result = await saveSession(data);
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
    } else {
      try {
        await startRecording();
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Failed to start recording';
        Alert.alert('Error', message);
      }
    }
  }, [isRecording, startRecording, stopRecording, saveSession]);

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
                  backgroundColor: isRecording ? '#FF1744' : '#00E676',
                },
              ]}
            />
            <ThemedText style={styles.statusText}>
              {isRecording ? 'REC' : 'READY'}
            </ThemedText>
          </View>
        </View>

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
                {gForce.x.toFixed(2)}
              </ThemedText>
            </View>
            <View style={styles.gForceDivider} />
            <View style={styles.gForceItem}>
              <ThemedText style={styles.gForceLabel}>LON G</ThemedText>
              <ThemedText style={styles.gForceValue}>
                {gForce.y.toFixed(2)}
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

        {/* Controls */}
        <View style={styles.controlsContainer}>
          {/* Timer / Recording Indicator */}
          <View style={styles.timerContainer}>
            {isRecording ? (
              <>
                <Animated.View
                  style={[styles.recordingDot, animatedDotStyle]}
                />
                <ThemedText style={styles.timerText}>
                  {formatTime(elapsedTime)}
                </ThemedText>
              </>
            ) : (
              <ThemedText style={styles.timerTextIdle}>
                TAP TO START
              </ThemedText>
            )}
          </View>

          {/* Record Button */}
          <Pressable onPress={handleToggleRecording}>
            <Animated.View
              style={[
                styles.recordButton,
                {
                  backgroundColor: isRecording ? '#FF1744' : '#00E676',
                  shadowColor: isRecording ? '#FF1744' : '#00E676',
                },
                isRecording && animatedButtonStyle,
              ]}>
              <ThemedText style={styles.recordButtonText}>
                {isRecording ? 'STOP' : 'START'}
              </ThemedText>
            </Animated.View>
          </Pressable>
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
