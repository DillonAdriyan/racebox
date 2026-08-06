export type ChristmasTreeEvent =
  | { type: 'tick'; secondsRemaining: number }
  | { type: 'go'; timestamp: number };

export type ChristmasTreeListener = (event: ChristmasTreeEvent) => void;

const TICK_INTERVAL_MS = 100;

/**
 * Timer hitung mundur sebelum run dimulai (analog "Christmas Tree" di drag strip asli).
 * start() mengembalikan goTimestamp SECARA SYNCHRONOUS, supaya caller bisa langsung
 * arm DragRunRecorder dengan timestamp yang identik -- tidak perlu nunggu event 'go'
 * buat mulai memantau false start.
 */
export class ChristmasTreeTimer {
  private durationSec: number;
  private listener: ChristmasTreeListener;
  private tickIntervalId: ReturnType<typeof setInterval> | null = null;
  private goTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private goTimestamp: number | null = null;

  constructor(durationSec: number, listener: ChristmasTreeListener) {
    this.durationSec = durationSec;
    this.listener = listener;
  }

  start(): number {
    this.cancel();

    const goTimestamp = Date.now() + this.durationSec * 1000;
    this.goTimestamp = goTimestamp;

    this.tickIntervalId = setInterval(() => {
      const remainingMs = Math.max(0, goTimestamp - Date.now());
      this.listener({ type: 'tick', secondsRemaining: Math.ceil(remainingMs / 1000) });
    }, TICK_INTERVAL_MS);

    this.goTimeoutId = setTimeout(() => {
      this.stopTicking();
      this.listener({ type: 'go', timestamp: goTimestamp });
    }, this.durationSec * 1000);

    return goTimestamp;
  }

  cancel(): void {
    if (this.goTimeoutId) clearTimeout(this.goTimeoutId);
    this.stopTicking();
    this.goTimeoutId = null;
    this.goTimestamp = null;
  }

  private stopTicking(): void {
    if (this.tickIntervalId) clearInterval(this.tickIntervalId);
    this.tickIntervalId = null;
  }
}
