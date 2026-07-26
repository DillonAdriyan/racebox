import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://tcmapzuxwuzlyndiesjd.supabase.co';
const supabaseAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRjbWFwenV4d3V6bHluZGllc2pkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ2MTQ5NTQsImV4cCI6MjEwMDE5MDk1NH0.5G26HimtKMNsBVzcUkSCzvc0DloPXpFTthDGXm3aWDw';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
