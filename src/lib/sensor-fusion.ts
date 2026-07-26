import { rotateDeviceToWorld, projectToHeading, type Vector3 } from './orientation';

export interface FusedState {
  timestamp: number;
  speedMps: number; // kecepatan hasil fusion
  distanceM: number; // jarak kumulatif hasil integrasi speedMps (bukan dari lat/lng)
  forwardAccelG: number; // akselerasi searah gerak, dalam satuan g
  lateralAccelG: number; // akselerasi menikung, dalam satuan g
}

interface GpsFix {
  timestamp: number;
  speedMps: number | null; // dari location.coords.speed (Doppler-based)
  headingDeg: number | null; // dari location.coords.heading
}

const G = 9.80665;

// Seberapa besar tiap fix GPS baru "menarik" kembali estimasi speed kita.
// 0 = abaikan GPS sepenuhnya (full dead-reckoning), 1 = ikuti GPS speed 100% (abaikan integrasi accel).
const GPS_CORRECTION_WEIGHT = 0.7;

// Kalau GPS fix terakhir lebih lama dari ini, heading dianggap tidak reliable
// (mis. kendaraan hampir diam) — accel forward tidak diproyeksikan, dianggap 0.
const MAX_HEADING_AGE_MS = 3000;
const MIN_SPEED_FOR_HEADING_MPS = 1.5; // ~5.4 km/h; di bawah ini heading GPS goyang-goyang

/**
 * SpeedFusionEngine: dipanggil dengan sample accelerometer/gyroscope
 * rate tinggi (mis. via DeviceMotion, ~20-60Hz) DAN fix GPS rate rendah (~1Hz).
 * Murni logic, tidak ada dependency React/native module -> gampang ditest unit.
 */
export class SpeedFusionEngine {
  private speedMps = 0;
  private distanceM = 0;
  private lastTimestamp: number | null = null;
  private lastHeadingDeg: number | null = null;
  private lastHeadingTimestamp = 0;
  private lastForwardAccelG = 0;
  private lastLateralAccelG = 0;

  /**
   * Panggil setiap ada sample DeviceMotion baru.
   * accel: acceleration (gravity-compensated) dari DeviceMotion, dalam m/s^2
   * rotation: alpha/beta/gamma dari DeviceMotion, dalam radian
   */
  ingestMotion(
    timestamp: number,
    accel: Vector3,
    rotation: { alpha: number; beta: number; gamma: number },
  ): FusedState {
    const worldAccel = rotateDeviceToWorld(accel, rotation);

    const headingIsFresh =
      this.lastHeadingDeg !== null &&
      timestamp - this.lastHeadingTimestamp <= MAX_HEADING_AGE_MS;

    let forward = 0;
    let lateral = 0;
    if (headingIsFresh) {
      const projected = projectToHeading(worldAccel, this.lastHeadingDeg!);
      forward = projected.forward;
      lateral = projected.lateral;
    }

    this.lastForwardAccelG = forward / G;
    this.lastLateralAccelG = lateral / G;

    if (this.lastTimestamp !== null) {
      const dtSec = (timestamp - this.lastTimestamp) / 1000;
      if (dtSec > 0 && dtSec < 1) {
        // Dead-reckoning: integrasikan akselerasi maju ke speed
        this.speedMps = Math.max(0, this.speedMps + forward * dtSec);
        this.distanceM += this.speedMps * dtSec;
      }
    }
    this.lastTimestamp = timestamp;

    return this.getState(timestamp);
  }

  /**
   * Panggil setiap ada fix GPS baru (dari Location.watchPositionAsync).
   * Mengoreksi drift dari integrasi accel dengan speed GPS (Doppler-based, lebih presisi).
   */
  ingestGps(fix: GpsFix): void {
    if (fix.headingDeg !== null) {
      // GPS heading cuma reliable kalau kendaraan cukup cepat
      if (
        fix.speedMps === null ||
        fix.speedMps >= MIN_SPEED_FOR_HEADING_MPS
      ) {
        this.lastHeadingDeg = fix.headingDeg;
        this.lastHeadingTimestamp = fix.timestamp;
      }
    }

    if (fix.speedMps !== null && fix.speedMps >= 0) {
      this.speedMps =
        GPS_CORRECTION_WEIGHT * fix.speedMps +
        (1 - GPS_CORRECTION_WEIGHT) * this.speedMps;
    }
  }

  getState(timestamp: number): FusedState {
    return {
      timestamp,
      speedMps: this.speedMps,
      distanceM: this.distanceM,
      forwardAccelG: this.lastForwardAccelG,
      lateralAccelG: this.lastLateralAccelG,
    };
  }

  reset(): void {
    this.speedMps = 0;
    this.distanceM = 0;
    this.lastTimestamp = null;
    this.lastHeadingDeg = null;
    this.lastHeadingTimestamp = 0;
    this.lastForwardAccelG = 0;
    this.lastLateralAccelG = 0;
  }
}
