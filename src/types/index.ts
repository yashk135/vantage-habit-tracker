// ─── VANTAGE Core Types ──────────────────────────────────────────────────────

export type ThemeMode = 'hybrid' | 'obsidian' | 'alabaster';
export type AccentTint = 'sage' | 'slate' | 'stone' | 'ochre';
export type QuoteCategory = 'rage' | 'no_mercy' | 'brutal' | 'revenge' | 'stoic';
export type QuoteFilter = 'all' | QuoteCategory;
export type AppTab =
  | 'dashboard'
  | 'challenge'
  | 'daily_challenge'
  | 'timer'
  | 'settings';
export type ChallengeSubTab = 'matrix' | 'heatmap';
export type TimerMode = 'ghost' | 'no_mercy' | 'overtime' | 'focus';
export type SoundscapeType = 'off' | 'rain' | 'brown_noise' | 'tick';

export type CategoryName = string;

export const PRESET_HABIT_CATEGORIES: string[] = [
  'Body',
  'Mind',
  'Skill',
  'Health',
  'Work',
  'Spirit',
];

export type DayStatus = 'won' | 'partial' | 'missed' | 'rest' | 'future' | 'today';

export interface Quote {
  id: string;
  text: string;
  category: QuoteCategory;
  author?: string;
  isCustom?: boolean;
}

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  handle: string;
  avatar_url?: string;
  bio: string;
  oath: string;
  subscription_tier: 'free' | 'pro';
  is_public: boolean;
  created_at: string;
}

export interface Habit {
  id: string;
  challenge_id: string;
  name: string;
  category: CategoryName;
  target_goal: number; // goal days within challenge
  exempt_rest_days: boolean;
  sort_order: number;
}

export interface DailyLog {
  id: string;
  challenge_id: string;
  habit_id: string;
  day_index: number; // 1-based day within challenge
  date: string; // YYYY-MM-DD
  completed: boolean;
  updated_at?: string;
}

export interface DailyTask {
  id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  title: string;
  completed: boolean;
  tag: string;
  created_at: string;
  updated_at?: string;
}

export interface Challenge {
  id: string;
  user_id: string;
  name: string;
  total_days: number;
  start_date: string; // YYYY-MM-DD
  win_threshold: number; // % e.g. 80
  strict_mode: boolean;
  rest_weekdays: number[]; // 0=Sun..6=Sat
  status: 'active' | 'completed' | 'archived';
  created_at: string;
  updated_at?: string;
  habits: Habit[];
}

export interface FocusSession {
  id: string;
  user_id: string;
  challenge_id?: string;
  habit_id?: string;
  habit_name?: string;
  mode: TimerMode;
  target_seconds: number;
  actual_seconds: number;
  overtime_seconds: number;
  status: 'conquered' | 'surrendered';
  date: string; // YYYY-MM-DD
  created_at: string;
}

export interface DayAnalysis {
  date: string;
  day_index: number; // 1-based
  weekday_short: string; // Mon, Tue...
  day_of_month: number;
  month_short: string;
  year: number;
  week_number: number; // 1-based within challenge
  is_rest_day: boolean;
  is_today: boolean;
  is_future: boolean;
  status: DayStatus;
  completion_pct: number;
  habits_done: number;
  habits_total: number;
}

export interface WeekSummary {
  week_number: number;
  label: string;
  days: DayAnalysis[];
  completion_pct: number;
  completed_count: number;
  target_count: number;
  color_token: number; // 0..4 cycling 5-week visual palette
}

export interface HeatmapTile {
  date: string;
  day_index: number;
  completion_pct: number;
  habits_done: number;
  habits_total: number;
  status: DayStatus;
  week_col: number;
  row: number; // 0=Mon...6=Sun
  month_label: string;
  year: number;
  weekday_short: string;
}

export interface HabitStats {
  habit: Habit;
  completed_count: number;
  goal: number;
  completion_pct: number;
  current_streak: number;
  longest_streak: number;
}

export interface CategoryBreakdown {
  category: CategoryName;
  completed: number;
  possible: number;
  pct: number;
  habit_count: number;
}

export interface ChallengeVerdict {
  grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
  overall_pct: number;
  wins: number;
  losses: number;
  rest_days: number;
  elapsed_days: number;
  longest_streak: number;
  current_streak: number;
  best_habit: string;
  worst_habit: string;
  total_focus_minutes: number;
  conquered_sessions: number;
  surrendered_sessions: number;
  message: string;
}

export interface GhostScore {
  today_pct: number;
  today_done: number;
  ghost_pct: number; // Personal best day or rolling average
  ghost_done: number;
  delta_pct: number;
  ghost_label: string;
  ghost_day_index: number | null;
}

export interface WidgetConfig {
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
}

export type ShortcutAction =
  | 'command_palette'
  | 'toggle_sidebar'
  | 'quick_check'
  | 'quick_timer'
  | 'trigger_quote'
  | 'toggle_widget';

export interface ReminderSettings {
  enabled: boolean;
  morning_enabled: boolean;
  morning_time: string; // HH:MM (24h)
  night_enabled: boolean;
  night_time: string; // HH:MM (24h)
  streak_alert_enabled: boolean;
  streak_alert_time: string; // HH:MM (24h)
}

export interface AppSettings {
  theme: ThemeMode;
  accent: AccentTint;
  quote_filter: QuoteFilter;
  custom_quotes: Quote[];
  widget: WidgetConfig;
  shortcuts: Record<ShortcutAction, string>;
  soundscape: SoundscapeType;
  show_quote_on_launch: boolean;
  reminders: ReminderSettings;
}
