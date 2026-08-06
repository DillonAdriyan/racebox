import { useState, useRef, useEffect, useCallback } from 'react';
import { DeviceMotion } from 'expo-sensors';
import * as Location from 'expo-location';
import { SpeedFusionEngine } from '@/lib/sensor-fusion';
import { ChristmasTreeTimer } from '@/lib/christmas-tree';
import {
  DragRunRecorder,
  DEFAULT_DRAG_CHECKPOINTS,
  type DragCheckpointResult,
  type DragRunResult,
} from '@/lib/drag-run';
import type { TelemetryPoint } from '@/types/telemetry';

interface GForce {
  x: number;
  y: number;
  z: number;
}

export interface ActiveRunState {
  launchTimestamp: number;
  reactionTimeSec: number;
  elapsedSec: number;
  checkpointsReached: DragCheckpointResult[];
}

export interface CountdownState {
  secondsRemaining: number;
  status: 'counting' | 'go';
}

export interface FalseStartInfo {
  reactionTimeSec: number; // negatif = berapa detik lebih cepat dari lampu hijau
}

const MOTION_UPDATE_INTERVAL_MS = 50; // ~20Hz
const COUNTDOWN_DURATION_SEC = 5; // durasi hitung mundur sebelum lampu hijau

export function useTelemetry() {
  const [isRecording, setIsRecording] = useState(false);
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const [gForce, setGForce] = useState<GForce>({ x: 0, y: 0, z: 0 });

  const [countdown, setCountdown] = useState<CountdownState | null>(null);
  const [falseStart, setFalseStart] = useState<FalseStartInfo | null>(null);
  const [activeRun, setActiveRun] = useState<ActiveRunState | null>(null);
  const [completedRuns, setCompletedRuns] = useState<DragRunResult[]>([]);

  const bufferRef = useRef<TelemetryPoint[]>([]);
  const fusionRef = useRef(new SpeedFusionEngine());
  const lastGpsPointRef = useRef<{ lat: number; lng: number } | null>(null);
  const rawGpsSpeedRef = useRef(0);

  const treeRef = useRef(
    new ChristmasTreeTimer(COUNTDOWN_DURATION_SEC, (event) => {
      if (event.type === 'tick') {
        setCountdown({ secondsRemaining: event.secondsRemaining, status: 'counting' });
      } else if (event.type === 'go') {
        setCountdown({ secondsRemaining: 0, status: 'go' });
      }
    }),
  );

  const dragRunRef = useRef(
    new DragRunRecorder(DEFAULT_DRAG_CHECKPOINTS, (event) => {
      if (event.type === 'false_start') {
        treeRef.current.cancel();
        setCountdown(null);
        setFalseStart({ reactionTimeSec: event.reactionTimeSec });
      } else if (event.type === 'run_timeout') {
        setCountdown(null);
      } else if (event.type === 'launch') {
        setCountdown(null);
        setFalseStart(null);
        setActiveRun({
          launchTimestamp: event.timestamp,
          reactionTimeSec: event.reactionTimeSec,
          elapsedSec: 0,
          checkpointsReached: [],
        });
      } else if (event.type === 'checkpoint') {
        setActiveRun((prev) =>
          prev
            ? { ...prev, checkpointsReached: [...prev.checkpointsReached, event.result] }
            : prev,
        );
      } else if (event.type === 'run_complete') {
        setActiveRun(null);
        setCompletedRuns((prev) => [...prev, event.result]);
      }
    }),
  );

  const motionSubscriptionRef = useRef<ReturnType<
    typeof DeviceMotion.addListener
  > | null>(null);
  const locationSubscriptionRef = useRef<Location.LocationSubscription | null>(
    null,
  );

  useEffect(() => {
    return () => {
      motionSubscriptionRef.current?.remove();
      motionSubscriptionRef.current = null;
      locationSubscriptionRef.current?.remove();
      locationSubscriptionRef.current = null;
      treeRef.current.cancel();
    };
  }, []);

  // "Arm" sesi: nyalakan GPS + motion sensor dan biarkan jalan terus.
  const startRecording = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      throw new Error('Location permission not granted');
    }

    bufferRef.current = [];
    fusionRef.current.reset();
    dragRunRef.current.reset();
    lastGpsPointRef.current = null;
    rawGpsSpeedRef.current = 0;
    setActiveRun(null);
    setCompletedRuns([]);
    setCountdown(null);
    setFalseStart(null);
    setIsRecording(true);
    setCurrentSpeed(0);

    DeviceMotion.setUpdateInterval(MOTION_UPDATE_INTERVAL_MS);
    motionSubscriptionRef.current = DeviceMotion.addListener((data) => {
      if (!data.acceleration || !data.rotation) return;

      const timestamp = data.timestamp ?? Date.now();
      const state = fusionRef.current.ingestMotion(
        timestamp,
        data.acceleration,
        data.rotation,
      );

      const fusedSpeedKmh = state.speedMps * 3.6;
      setCurrentSpeed(fusedSpeedKmh);
      setGForce({ x: state.forwardAccelG, y: state.lateralAccelG, z: 0 });

      setActiveRun((prev) =>
        prev ? { ...prev, elapsedSec: (timestamp - prev.launchTimestamp) / 1000 } : prev,
      );

      dragRunRef.current.ingestTick({
        timestamp,
        speedKmh: fusedSpeedKmh,
        distanceM: state.distanceM,
        forwardAccelG: state.forwardAccelG,
      });

      const lastGps = lastGpsPointRef.current;
      bufferRef.current.push({
        timestamp,
        latitude: lastGps?.lat ?? 0,
        longitude: lastGps?.lng ?? 0,
        speed_kmh: fusedSpeedKmh,
        raw_gps_speed_kmh: rawGpsSpeedRef.current,
        distance_m: state.distanceM,
        g_force_x: state.forwardAccelG,
        g_force_y: state.lateralAccelG,
        g_force_z: 0,
      });
    });

    locationSubscriptionRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 1000,
        distanceInterval: 1,
      },
      (location) => {
        lastGpsPointRef.current = {
          lat: location.coords.latitude,
          lng: location.coords.longitude,
        };

        const speedMps =
          location.coords.speed !== null && location.coords.speed >= 0
            ? location.coords.speed
            : null;
        rawGpsSpeedRef.current = speedMps !== null ? speedMps * 3.6 : 0;

        fusionRef.current.ingestGps({
          timestamp: location.timestamp,
          speedMps,
          headingDeg:
            location.coords.heading !== null && location.coords.heading >= 0
              ? location.coords.heading
              : null,
        });
      },
    );
  }, []);

  // Mulai satu run: kalau sesi belum di-arm, arm dulu -- lalu jalankan countdown.
  // goTimestamp dipakai untuk arm DragRunRecorder SEBELUM lampu hijau, supaya
  // gerakan selama hitung mundur kedetect sebagai false start.
  const startRun = useCallback(async () => {
    if (!isRecording) {
      await startRecording();
    }
    setFalseStart(null);
    const goTimestamp = treeRef.current.start();
    dragRunRef.current.arm(goTimestamp);
  }, [isRecording, startRecording]);

  const cancelRun = useCallback(() => {
    treeRef.current.cancel();
    dragRunRef.current.disarm();
    setCountdown(null);
  }, []);

  const stopRecording = useCallback(async (): Promise<TelemetryPoint[]> => {
    motionSubscriptionRef.current?.remove();
    motionSubscriptionRef.current = null;
    locationSubscriptionRef.current?.remove();
    locationSubscriptionRef.current = null;
    treeRef.current.cancel();
    dragRunRef.current.disarm();

    setIsRecording(false);
    setActiveRun(null);
    setCountdown(null);

    const data = [...bufferRef.current];
    bufferRef.current = [];
    return data;
  }, []);

  return {
    isRecording,
    currentSpeed,
    gForce,
    countdown, // status hitung mundur (null = nggak lagi countdown)
    falseStart, // info false start terakhir (null kalau nggak ada)
    activeRun, // run yang lagi berjalan sekarang
    completedRuns, // semua run yang sudah selesai dalam sesi ini
    startRecording,
    startRun, // mulai countdown + drag run baru
    cancelRun, // batalkan countdown yang lagi jalan
    stopRecording,
  };
}
