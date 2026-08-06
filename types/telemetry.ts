// Mendefinisikan struktur satu titik data yang direkam oleh sensor
export interface TelemetryPoint {
  timestamp: number;
  latitude: number;
  longitude: number;
  speed_kmh: number; // speed hasil sensor fusion (GPS Doppler + integrasi accel)
  raw_gps_speed_kmh: number; // speed mentah dari GPS, buat perbandingan/debug
  distance_m: number; // jarak kumulatif hasil integrasi fusion, bukan haversine lat/lng
  g_force_x: number; // forward accel (g) -- akselerasi/pengereman
  g_force_y: number; // lateral accel (g) -- menikung
  g_force_z: number; // belum dipetakan, masih 0
}

// Mendefinisikan struktur tabel sesi dari Supabase
export interface RaceSession {
  id: string;
  track_name: string;
  created_at: string;
  telemetry_data: TelemetryPoint[]; // Array dari JSONB
}

// Mendefinisikan struktur data yang telah dinormalisasi untuk grafik
export interface ChartDataPoint {
  timeSeconds: number;
  speed: number;
}