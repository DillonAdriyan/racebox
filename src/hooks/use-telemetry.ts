import { useState, useRef, useEffect, useCallback } from 'react';
import { Accelerometer } from 'expo-sensors';
import * as Location from 'expo-location';

export interface TelemetryPoint {
  timestamp: number;
  latitude: number;
  longitude: number;
  speed_kmh: number;
  g_force_x: number;
  g_force_y: number;
  g_force_z: number;
}

interface GForce {
  x: number;
  y: number;
  z: number;
}

export function useTelemetry() {
  const [isRecording, setIsRecording] = useState(false);
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const [gForce, setGForce] = useState<GForce>({ x: 0, y: 0, z: 0 });

  const bufferRef = useRef<TelemetryPoint[]>([]);
  const latestAccelRef = useRef<GForce>({ x: 0, y: 0, z: 0 });
  const accelSubscriptionRef = useRef<ReturnType<typeof Accelerometer.addListener> | null>(null);
  const locationSubscriptionRef = useRef<Location.LocationSubscription | null>(null);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (accelSubscriptionRef.current) {
        accelSubscriptionRef.current.remove();
        accelSubscriptionRef.current = null;
      }
      if (locationSubscriptionRef.current) {
        locationSubscriptionRef.current.remove();
        locationSubscriptionRef.current = null;
      }
    };
  }, []);

  const startRecording = useCallback(async () => {
    // Request location permission
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      throw new Error('Location permission not granted');
    }

    // Clear the buffer
    bufferRef.current = [];
    setIsRecording(true);
    setCurrentSpeed(0);

    // Set up Accelerometer at 20Hz (50ms interval)
    Accelerometer.setUpdateInterval(50);
    accelSubscriptionRef.current = Accelerometer.addListener((data) => {
      latestAccelRef.current = data;
      setGForce(data);
    });

    // Set up GPS watcher with highest accuracy
    locationSubscriptionRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 1000,
        distanceInterval: 1,
      },
      (location) => {
        const rawSpeed = location.coords.speed;
        const speedKmh =
          rawSpeed !== null && rawSpeed >= 0 ? rawSpeed * 3.6 : 0;
        setCurrentSpeed(speedKmh);

        const point: TelemetryPoint = {
          timestamp: location.timestamp,
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          speed_kmh: speedKmh,
          g_force_x: latestAccelRef.current.x,
          g_force_y: latestAccelRef.current.y,
          g_force_z: latestAccelRef.current.z,
        };

        bufferRef.current.push(point);
      },
    );
  }, []);

  const stopRecording = useCallback(async (): Promise<TelemetryPoint[]> => {
    // Stop accelerometer
    if (accelSubscriptionRef.current) {
      accelSubscriptionRef.current.remove();
      accelSubscriptionRef.current = null;
    }

    // Stop GPS
    if (locationSubscriptionRef.current) {
      locationSubscriptionRef.current.remove();
      locationSubscriptionRef.current = null;
    }

    setIsRecording(false);

    // Return a copy of the buffered data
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
