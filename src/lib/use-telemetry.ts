import { useState, useRef, useEffect, useCallback } from 'react';
import { DeviceMotion } from 'expo-sensors';
import * as Location from 'expo-location';
import { SpeedFusionEngine } from '@/lib/sensor-fusion';

export interface TelemetryPoint {
  timestamp: number;
  latitude: number;
  longitude: number;
  speed_kmh: number; // speed HASIL FUSION (bukan lagi raw GPS speed)
  raw_gps_speed_kmh: number; // speed mentah dari GPS, disimpan untuk perbandingan/debug
  distance_m: number; // jarak kumulatif hasil integrasi fusion engine
  g_force_x: number; // forward accel (g) — akselerasi/pengereman
  g_force_y: number; // lateral accel (g) — menikung
  g_force_z: number; // masih raw device Z, belum dipetakan (lihat catatan di README)
}

interface GForce {
  x: number;
  y: number;
  z: number;
}

const MOTION_UPDATE_INTERVAL_MS = 50; // ~20Hz

export function useTelemetry() {
  const [isRecording, setIsRecording] = useState(false);
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const [gForce, setGForce] = useState<GForce>({ x: 0, y: 0, z: 0 });

  const bufferRef = useRef<TelemetryPoint[]>([]);
  const fusionRef = useRef(new SpeedFusionEngine());
  const lastGpsPointRef = useRef<{ lat: number; lng: number } | null>(null);
  const rawGpsSpeedRef = useRef(0);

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
    };
  }, []);

  const startRecording = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      throw new Error('Location permission not granted');
    }

    bufferRef.current = [];
    fusionRef.current.reset();
    lastGpsPointRef.current = null;
    rawGpsSpeedRef.current = 0;
    setIsRecording(true);
    setCurrentSpeed(0);

    DeviceMotion.setUpdateInterval(MOTION_UPDATE_INTERVAL_MS);
    motionSubscriptionRef.current = DeviceMotion.addListener((data) => {
      if (!data.acceleration || !data.rotation) return;

      const state = fusionRef.current.ingestMotion(
        data.timestamp ?? Date.now(),
        data.acceleration,
        data.rotation,
      );

      const fusedSpeedKmh = state.speedMps * 3.6;
      setCurrentSpeed(fusedSpeedKmh);
      setGForce({
        x: state.forwardAccelG,
        y: state.lateralAccelG,
        z: 0,
      });

      // Kita simpan point di setiap tick motion (bukan cuma tiap GPS fix) —
      // ini yang bikin resolusi data cukup rapat untuk interpolasi crossing nanti.
      const lastGps = lastGpsPointRef.current;
      bufferRef.current.push({
        timestamp: data.timestamp ?? Date.now(),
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

  const stopRecording = useCallback(async (): Promise<TelemetryPoint[]> => {
    motionSubscriptionRef.current?.remove();
    motionSubscriptionRef.current = null;
    locationSubscriptionRef.current?.remove();
    locationSubscriptionRef.current = null;

    setIsRecording(false);

    const data = [...bufferRef.current];
    bufferRef.current = [];
    return data;
  }, []);

  return {
    isRecording,
    currentSpeed,
    gForce,
    startRecording,
    stopRecording,
  };
}
