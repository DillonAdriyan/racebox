// Mendefinisikan struktur satu titik data yang direkam oleh sensor
export interface TelemetryPoint {
  timestamp: number;
  latitude: number;
  longitude: number;
  speed_kmh: number;
  raw_gps_speed_kmh: number;
  distance_m: number;
  g_force_x: number;
  g_force_y: number;
  g_force_z: number;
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