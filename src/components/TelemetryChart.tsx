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
  TooltipProps
} from 'recharts';
import { TelemetryPoint, ChartDataPoint } from '@/types/telemetry';

// Pengetikan Props untuk komponen
interface TelemetryChartProps {
  telemetryData: TelemetryPoint[];
}

export default function TelemetryChart({ telemetryData }: TelemetryChartProps) {
  
  // Transformasi data dengan kepastian tipe (Type Assertion)
  const normalizedData = useMemo<ChartDataPoint[]>(() => {
    if (!telemetryData || telemetryData.length === 0) return [];

    const startTime = telemetryData[0].timestamp;

    return telemetryData.map((dataPoint) => {
      const relativeTime = (dataPoint.timestamp - startTime) / 1000;
      
      return {
        timeSeconds: parseFloat(relativeTime.toFixed(2)),
        speed: parseFloat(dataPoint.speed_kmh.toString()), // Memastikan nilai bertipe number
      };
    });
  }, [telemetryData]);

  if (normalizedData.length === 0) {
    return <div className="text-gray-500">Tidak ada data telemetri yang tersedia.</div>;
  }

  return (
    <div className="w-full h-[400px] bg-slate-900 p-4 rounded-xl shadow-lg border border-slate-800">
      <h3 className="text-white text-lg font-semibold mb-4">Grafik Kecepatan vs Waktu</h3>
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
          {/* Implementasi kustom tipe Tooltip agar bebas galat saat build */}
          <Tooltip<number, string>
            contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff' }}
            itemStyle={{ color: '#38bdf8' }}
            formatter={(value: number) => [`${value} km/h`, 'Kecepatan']}
            labelFormatter={(label: number) => `Waktu: ${label}s`}
          />
          <Line 
            type="monotone" 
            dataKey="speed" 
            stroke="#38bdf8" 
            strokeWidth={3} 
            dot={false}
            activeDot={{ r: 6 }} 
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}