import { findRisingCrossing } from './crossing';

export type CheckpointType = 'distance' | 'speed';

export interface DragCheckpointDef {
  id: string;
  label: string;
  type: CheckpointType;
  value: number; // meter (kalau type='distance') atau km/h (kalau type='speed')
}

// Checkpoint sesuai spesifikasi: speed interval 0-60 & 0-100 km/h,
// distance interval 100m, 201m, 402m, 502m.
export const DEFAULT_DRAG_CHECKPOINTS: DragCheckpointDef[] = [
  { id: '0_60kph', label: '0-60 km/h', type: 'speed', value: 60 },
  { id: '0_100kph', label: '0-100 km/h', type: 'speed', value: 100 },
  { id: 'dist_100m', label: '100 m', type: 'distance', value: 100 },
  { id: 'dist_201m', label: '201 m', type: 'distance', value: 201 },
  { id: 'dist_402m', label: '402 m', type: 'distance', value: 402 },
  { id: 'dist_502m', label: '502 m', type: 'distance', value: 502 },
];

export interface DragCheckpointResult {
  id: string;
  label: string;
  timeFromLaunchSec: number;
  speedAtCheckpointKmh: number;
  topSpeedSoFarKmh: number;
  maxForwardAccelG: number;
}

export interface DragRunResult {
  goTimestamp: number;
  launchTimestamp: number;
  endedTimestamp: number;
  reactionTimeSec: number; // selisih launch - goTimestamp (selalu >= 0 untuk run valid)
  checkpoints: DragCheckpointResult[];
  topSpeedKmh: number;
  valid: boolean;
  invalidReason?: string;
}

export interface DragRunTick {
  timestamp: number;
  speedKmh: number;
  distanceM: number; // kumulatif dari awal sesi (bukan dari launch)
  forwardAccelG: number;
}

export type DragRunEvent =
  | { type: 'staged' } // countdown mulai, sensor mulai memantau false start
  | { type: 'false_start'; reactionTimeSec: number } // gerak sebelum goTimestamp
  | { type: 'launch'; timestamp: number; reactionTimeSec: number }
  | { type: 'checkpoint'; result: DragCheckpointResult }
  | { type: 'run_complete'; result: DragRunResult }
  | { type: 'run_timeout' }; // nggak ada gerakan sama sekali setelah lampu hijau

export type DragRunListener = (event: DragRunEvent) => void;

// Ambang kecepatan buat mendeteksi "mulai bergerak dari diam" -> jadi t0 (launch/false start)
const LAUNCH_SPEED_THRESHOLD_KMH = 1.0;
// Di bawah ini dianggap diam (dipakai buat auto-selesai run pas mobil berhenti)
const STATIONARY_SPEED_THRESHOLD_KMH = 0.5;
// Syarat tambahan: launch (setelah hijau) harus dibarengi akselerasi minimum,
// biar noise GPS nggak salah kedeteksi. Tidak dipakai untuk false start --
// gerak sedikit pun sebelum hijau tetap dihitung false start, sama seperti tree asli.
const MIN_LAUNCH_ACCEL_G = 0.08;
// Safety: kalau udah di-hijau tapi nggak ada gerakan sama sekali dalam sekian detik
const STAGED_TIMEOUT_SEC = 60;
// Safety: kalau run kelamaan (macet di tengah jalan, dll) auto-selesai
const RUN_TIMEOUT_SEC = 120;
// Harus diam minimal sekian detik supaya run dianggap selesai
const STOP_CONFIRM_SEC = 3;

type State = 'idle' | 'staged' | 'running';

/**
 * DragRunRecorder v2: state machine murni (tidak ada dependency React/native).
 *
 * Alur: arm(goTimestamp) dipanggil begitu countdown mulai (bukan pas selesai) --
 * dari titik ini sampai goTimestamp, gerakan apapun = FALSE START. Begitu
 * goTimestamp lewat, gerakan pertama = LAUNCH valid, reactionTimeSec dihitung
 * dari situ, lalu checkpoint di-stamp otomatis sama seperti sebelumnya.
 */
export class DragRunRecorder {
  private state: State = 'idle';
  private checkpointDefs: DragCheckpointDef[];
  private listener: DragRunListener;

  private prevTick: DragRunTick | null = null;
  private stationarySinceMs: number | null = null;

  private goTimestamp = 0;
  private launchTimestamp = 0;
  private launchDistanceM = 0;
  private pendingCheckpoints: DragCheckpointDef[] = [];
  private topSpeedKmh = 0;
  private maxForwardAccelG = 0;
  private checkpointResults: DragCheckpointResult[] = [];

  constructor(
    checkpointDefs: DragCheckpointDef[] = DEFAULT_DRAG_CHECKPOINTS,
    listener: DragRunListener = () => {},
  ) {
    this.checkpointDefs = checkpointDefs;
    this.listener = listener;
  }

  get currentState(): State {
    return this.state;
  }

  /** Dipanggil begitu countdown mulai jalan -- goTimestamp = kapan lampu hijau nyala. */
  arm(goTimestamp: number): void {
    this.state = 'staged';
    this.goTimestamp = goTimestamp;
    this.stationarySinceMs = null;
    this.pendingCheckpoints = [...this.checkpointDefs];
    this.checkpointResults = [];
    this.topSpeedKmh = 0;
    this.maxForwardAccelG = 0;
  }

  /** Batalkan sebelum sempat launch (mis. user cancel manual). */
  disarm(): void {
    this.state = 'idle';
  }

  ingestTick(tick: DragRunTick): void {
    const prev = this.prevTick;
    this.prevTick = tick;
    if (!prev) return;

    if (tick.speedKmh <= STATIONARY_SPEED_THRESHOLD_KMH) {
      if (this.stationarySinceMs === null) this.stationarySinceMs = tick.timestamp;
    } else {
      this.stationarySinceMs = null;
    }

    if (this.state === 'staged') {
      this.progressStaged(prev, tick);
      return;
    }

    if (this.state === 'running') {
      this.progressRun(prev, tick);
    }
  }

  private progressStaged(prev: DragRunTick, curr: DragRunTick): void {
    const crossed = findRisingCrossing(
      [
        { timestamp: prev.timestamp, value: prev.speedKmh },
        { timestamp: curr.timestamp, value: curr.speedKmh },
      ],
      LAUNCH_SPEED_THRESHOLD_KMH,
    );

    if (crossed && crossed.timestamp < this.goTimestamp) {
      // Gerak sebelum lampu hijau -> false start
      const reactionTimeSec = (crossed.timestamp - this.goTimestamp) / 1000;
      this.state = 'idle';
      this.listener({ type: 'false_start', reactionTimeSec });
      return;
    }

    if (crossed && curr.timestamp >= this.goTimestamp) {
      const accelOk =
        curr.forwardAccelG >= MIN_LAUNCH_ACCEL_G || prev.forwardAccelG >= MIN_LAUNCH_ACCEL_G;
      if (accelOk) {
        this.beginRun(crossed.timestamp, prev, curr);
        return;
      }
    }

    // Belum ada gerakan sama sekali dan udah kelamaan sejak hijau -> timeout
    if (
      curr.timestamp >= this.goTimestamp &&
      (curr.timestamp - this.goTimestamp) / 1000 > STAGED_TIMEOUT_SEC
    ) {
      this.state = 'idle';
      this.listener({ type: 'run_timeout' });
    }
  }

  private beginRun(launchTimestamp: number, prev: DragRunTick, curr: DragRunTick): void {
    this.state = 'running';
    this.launchTimestamp = launchTimestamp;

    const span = curr.timestamp - prev.timestamp;
    const fraction = span === 0 ? 0 : (launchTimestamp - prev.timestamp) / span;
    this.launchDistanceM = prev.distanceM + fraction * (curr.distanceM - prev.distanceM);

    this.topSpeedKmh = curr.speedKmh;
    this.maxForwardAccelG = curr.forwardAccelG;

    const reactionTimeSec = (launchTimestamp - this.goTimestamp) / 1000;
    this.listener({ type: 'launch', timestamp: launchTimestamp, reactionTimeSec });
  }

  private progressRun(prev: DragRunTick, curr: DragRunTick): void {
    this.topSpeedKmh = Math.max(this.topSpeedKmh, curr.speedKmh);
    this.maxForwardAccelG = Math.max(this.maxForwardAccelG, curr.forwardAccelG);

    for (const def of [...this.pendingCheckpoints]) {
      const prevValue =
        def.type === 'distance' ? prev.distanceM - this.launchDistanceM : prev.speedKmh;
      const currValue =
        def.type === 'distance' ? curr.distanceM - this.launchDistanceM : curr.speedKmh;

      const crossing = findRisingCrossing(
        [
          { timestamp: prev.timestamp, value: prevValue },
          { timestamp: curr.timestamp, value: currValue },
        ],
        def.value,
      );
      if (!crossing) continue;

      const span = curr.timestamp - prev.timestamp;
      const fraction = span === 0 ? 0 : (crossing.timestamp - prev.timestamp) / span;
      const speedAtCheckpoint = prev.speedKmh + fraction * (curr.speedKmh - prev.speedKmh);

      const result: DragCheckpointResult = {
        id: def.id,
        label: def.label,
        timeFromLaunchSec: (crossing.timestamp - this.launchTimestamp) / 1000,
        speedAtCheckpointKmh: speedAtCheckpoint,
        topSpeedSoFarKmh: this.topSpeedKmh,
        maxForwardAccelG: this.maxForwardAccelG,
      };
      this.checkpointResults.push(result);
      this.pendingCheckpoints = this.pendingCheckpoints.filter((c) => c.id !== def.id);
      this.listener({ type: 'checkpoint', result });
    }

    const elapsedSec = (curr.timestamp - this.launchTimestamp) / 1000;
    const allCheckpointsDone = this.pendingCheckpoints.length === 0;
    const timedOut = elapsedSec > RUN_TIMEOUT_SEC;
    const stoppedLongEnough =
      curr.speedKmh <= STATIONARY_SPEED_THRESHOLD_KMH &&
      this.stationarySinceMs !== null &&
      (curr.timestamp - this.stationarySinceMs) / 1000 >= STOP_CONFIRM_SEC;

    if (allCheckpointsDone || timedOut || stoppedLongEnough) {
      this.completeRun(curr.timestamp);
    }
  }

  private completeRun(endedTimestamp: number): void {
    const result: DragRunResult = {
      goTimestamp: this.goTimestamp,
      launchTimestamp: this.launchTimestamp,
      endedTimestamp,
      reactionTimeSec: (this.launchTimestamp - this.goTimestamp) / 1000,
      checkpoints: this.checkpointResults,
      topSpeedKmh: this.topSpeedKmh,
      valid: this.checkpointResults.length > 0,
      invalidReason:
        this.checkpointResults.length === 0
          ? 'Run berhenti sebelum checkpoint pertama tercapai'
          : undefined,
    };
    this.state = 'idle';
    this.stationarySinceMs = null;
    this.listener({ type: 'run_complete', result });
  }

  reset(): void {
    this.state = 'idle';
    this.prevTick = null;
    this.stationarySinceMs = null;
    this.pendingCheckpoints = [];
    this.checkpointResults = [];
    this.topSpeedKmh = 0;
    this.maxForwardAccelG = 0;
  }
}
