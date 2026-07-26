/**
 * Fungsi interpolasi crossing — dipakai untuk drag meter (interval speed/distance)
 * dan lap timer (start/finish, split). Semua murni & testable, tidak bergantung
 * ke React ataupun native module.
 */

export interface ValueSample {
  timestamp: number; // ms epoch
  value: number; // speedMps ATAU distanceM, tergantung pemakaian
}

/**
 * Mencari waktu (interpolasi linear) di mana `value` melewati `threshold` menaik.
 * Dipakai untuk: kapan speed tepat lewat 60mph, atau kapan distance tepat lewat 60ft.
 *
 * Mengembalikan null kalau tidak ada crossing menaik di data ini.
 */
export function findRisingCrossing(
  samples: ValueSample[],
  threshold: number,
): { timestamp: number; index: number } | null {
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const curr = samples[i];

    if (prev.value < threshold && curr.value >= threshold) {
      const span = curr.value - prev.value;
      // Hindari div by zero kalau dua sample kebetulan sama persis
      const fraction = span === 0 ? 0 : (threshold - prev.value) / span;
      const timestamp =
        prev.timestamp + fraction * (curr.timestamp - prev.timestamp);
      return { timestamp, index: i };
    }
  }
  return null;
}

/**
 * Menghitung selisih waktu (detik) antara dua crossing — inilah "interval time"
 * drag meter, mis. waktu dari 0 (rolling start) sampai speed=60mph.
 */
export function timeBetweenCrossings(
  startCrossingMs: number,
  endCrossingMs: number,
): number {
  return (endCrossingMs - startCrossingMs) / 1000;
}

/**
 * Deteksi garis start/finish atau split lap timer: dipetakan sebagai crossing
 * pada "jarak sepanjang lintasan proyeksi" — versi awal (sederhana) di sini
 * pakai jarak ke titik garis (geofence radius), bukan proyeksi vektor penuh.
 * Cukup untuk MVP; bisa ditingkatkan ke line-segment crossing kalau perlu presisi lebih.
 */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
