import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { TelemetryPoint } from '@/types/telemetry';
import type { DragRunResult } from '@/lib/drag-run';

export interface RaceSession {
  id: string;
  created_at: string;
  telemetry_data: TelemetryPoint[];
  drag_runs: DragRunResult[];
}

export function useSessions() {
  const [sessions, setSessions] = useState<RaceSession[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('race_sessions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) {
        console.error('Error fetching sessions:', error);
        return;
      }

      if (data) {
        setSessions(data as RaceSession[]);
      }
    } catch (err) {
      console.error('Error fetching sessions:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const saveSession = useCallback(
    async (
      telemetryData: TelemetryPoint[],
      dragRuns: DragRunResult[] = [],
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        const { error } = await supabase
          .from('race_sessions')
          .insert([{ telemetry_data: telemetryData, drag_runs: dragRuns }]);

        if (error) {
          return { success: false, error: error.message };
        }

        await fetchSessions();
        return { success: true };
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Unknown error occurred';
        return { success: false, error: message };
      }
    },
    [fetchSessions],
  );

  const deleteSession = useCallback(
    async (id: string) => {
      try {
        const { error } = await supabase
          .from('race_sessions')
          .delete()
          .eq('id', id);

        if (error) {
          console.error('Error deleting session:', error);
          return;
        }

        await fetchSessions();
      } catch (err) {
        console.error('Error deleting session:', err);
      }
    },
    [fetchSessions],
  );

  return {
    sessions,
    loading,
    fetchSessions,
    saveSession,
    deleteSession,
  };
}
