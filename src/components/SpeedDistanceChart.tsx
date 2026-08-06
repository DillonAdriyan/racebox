'use client';

import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { TelemetryPoint, DistanceChartDataPoint } from '@/types/telemetry';
import { DEFAULT_DRAG_CHECKPOINTS } from '@/lib/drag-run';

interface SpeedDistanceChartProps {
  telemetryData: TelemetryPoint[];
}

// Garis referensi checkpoint drag run, diambil langsung dari definisi checkpoint
// (bukan di-hardcode di sini) supaya otomatis ikut kalau checkpoint diubah nanti.
const CHECKPOINT_LINES = DEFAULT_DRAG_CHECKPOINTS.filter((c) => c.type === 'distance').map(
  (c) => ({ distanceM: c.value, label: c.label }),
);

export default function SpeedDistanceChart({ telemetryData }: SpeedDistanceChartProps) {
  const normalizedData = useMemo<DistanceChartDataPoint[]>(() => {
    if (!telemetryData || telemetryData.length === 0) return [];

    return telemetryData.map((dataPoint) => ({
      distanceM: parseFloat(dataPoint.distance_m.toFixed(1)),
      speed: parseFloat(dataPoint.speed_kmh.toFixed(1)),
    }));
  }, [telemetryData]);

  const maxDistance = normalizedData.length > 0
    ? normalizedData[normalizedData.length - 1].distanceM
    : 0;

  if (normalizedData.length === 0) {
    return <div className="text-gray-500">Tidak ada data telemetri yang tersedia.</div>;
  }

  return (
    <div className="w-full h-[400px] bg-slate-900 p-4 rounded-xl shadow-lg border border-slate-800">
      <h3 className="text-white text-lg font-semibold mb-4">Kecepatan vs Jarak</h3>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={normalizedData}
          margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis
            dataKey="distanceM"
            stroke="#94a3b8"
            label={{ value: 'Jarak (meter)', position: 'insideBottomRight', offset: -5, fill: '#94a3b8' }}
          />
          <YAxis
            stroke="#94a3b8"
            label={{ value: 'Kecepatan (km/h)', angle: -90, position: 'insideLeft', fill: '#94a3b8' }}
          />
          <Tooltip
            contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff' }}
            formatter={(value: number) => [`${value} km/h`, 'Kecepatan']}
            labelFormatter={(label: number) => `Jarak: ${label}m`}
          />
          {CHECKPOINT_LINES.filter((c) => c.distanceM <= maxDistance).map((c) => (
            <ReferenceLine
              key={c.label}
              x={parseFloat(c.distanceM.toFixed(1))}
              stroke="#f59e0b"
              strokeDasharray="3 3"
              label={{ value: c.label, position: 'top', fill: '#f59e0b', fontSize: 11 }}
            />
          ))}
          <Line
            type="monotone"
            dataKey="speed"
            stroke="#00E676"
            strokeWidth={3}
            dot={false}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
