'use client';

import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { TelemetryPoint, ChartDataPoint } from '@/types/telemetry';

interface TelemetryChartProps {
  telemetryData: TelemetryPoint[];
}

export default function TelemetryChart({ telemetryData }: TelemetryChartProps) {
  const normalizedData = useMemo<ChartDataPoint[]>(() => {
    if (!telemetryData || telemetryData.length === 0) return [];

    const startTime = telemetryData[0].timestamp;

    return telemetryData.map((dataPoint) => {
      const relativeTime = (dataPoint.timestamp - startTime) / 1000;

      return {
        timeSeconds: parseFloat(relativeTime.toFixed(2)),
        speed: parseFloat(dataPoint.speed_kmh.toFixed(1)),
        rawSpeed: parseFloat((dataPoint.raw_gps_speed_kmh ?? 0).toFixed(1)),
      };
    });
  }, [telemetryData]);

  if (normalizedData.length === 0) {
    return <div className="text-gray-500">Tidak ada data telemetri yang tersedia.</div>;
  }

  return (
    <div className="w-full h-[400px] bg-slate-900 p-4 rounded-xl shadow-lg border border-slate-800">
      <h3 className="text-white text-lg font-semibold mb-4">Kecepatan vs Waktu</h3>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={normalizedData}
          margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis
            dataKey="timeSeconds"
            stroke="#94a3b8"
            label={{ value: 'Waktu (Detik)', position: 'insideBottomRight', offset: -5, fill: '#94a3b8' }}
          />
          <YAxis
            stroke="#94a3b8"
            label={{ value: 'Kecepatan (km/h)', angle: -90, position: 'insideLeft', fill: '#94a3b8' }}
          />
          <Tooltip
            contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff' }}
            labelFormatter={(label: number) => `Waktu: ${label}s`}
          />
          <Legend wrapperStyle={{ color: '#94a3b8', fontSize: 12 }} />
          <Line
            type="monotone"
            dataKey="speed"
            name="Fusion (GPS+Accel)"
            stroke="#38bdf8"
            strokeWidth={3}
            dot={false}
            activeDot={{ r: 6 }}
          />
          <Line
            type="monotone"
            dataKey="rawSpeed"
            name="Raw GPS"
            stroke="#64748b"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
