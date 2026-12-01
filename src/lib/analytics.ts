import type {
  CategoryBreakdown,
  CategoryName,
  Challenge,
  ChallengeVerdict,
  DailyLog,
  DayAnalysis,
  DayStatus,
  FocusSession,
  GhostScore,
  HabitStats,
  HeatmapTile,
  WeekSummary,
} from '../types';
import { addDaysISO, formatDateISO } from './storage';

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Build a fast lookup set `"habitId_dayIndex"` for completed logs. */
export function buildCompletedSet(logs: DailyLog[]): Set<string> {
  const set = new Set<string>();
  for (const log of logs) {
    if (log.completed) {
      set.add(`${log.habit_id}_${log.day_index}`);
    }
  }
  return set;
}

/** Analyze every day 1..N of a challenge. */
export function analyzeChallengeDays(
  challenge: Challenge,
  logs: DailyLog[],
  todayISO = formatDateISO(new Date())
): DayAnalysis[] {
  const completed = buildCompletedSet(logs);
  const habits = challenge.habits;
  const days: DayAnalysis[] = [];

  for (let i = 0; i < challenge.total_days; i++) {
    const dayIndex = i + 1;
    const dateISO = addDaysISO(challenge.start_date, i);
    const dt = parseISO(dateISO);
    const weekdayIdx = dt.getDay();
    const isRest = challenge.rest_weekdays.includes(weekdayIdx);
    const isToday = dateISO === todayISO;
    const isFuture = dateISO > todayISO;

    const applicableHabits = isRest
      ? habits.filter((h) => !h.exempt_rest_days)
      : habits;

    const total = applicableHabits.length;
    let done = 0;
    for (const h of applicableHabits) {
      if (completed.has(`${h.id}_${dayIndex}`)) {
        done++;
      }
    }

    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    let status: DayStatus = 'future';
    if (isFuture) {
      status = 'future';
    } else if (isToday) {
      if (total > 0 && pct >= challenge.win_threshold) status = 'won';
      else status = 'today';
    } else if (isRest && total === 0) {
      status = 'rest';
    } else if (total > 0 && pct >= challenge.win_threshold) {
      status = 'won';
    } else if (done > 0) {
      status = 'partial';
    } else {
      status = isRest ? 'rest' : 'missed';
    }

    days.push({
      date: dateISO,
      day_index: dayIndex,
      weekday_short: WEEKDAYS_SHORT[weekdayIdx],
      day_of_month: dt.getDate(),
      month_short: MONTHS_SHORT[dt.getMonth()],
      year: dt.getFullYear(),
      week_number: Math.floor(i / 7) + 1,
      is_rest_day: isRest,
      is_today: isToday,
      is_future: isFuture,
      status,
      completion_pct: pct,
      habits_done: done,
      habits_total: total,
    });
  }

  return days;
}

/** Group days into 7-day challenge weeks with 5-week color cycling like the spreadsheet. */
export function buildWeekSummaries(
  challenge: Challenge,
  dayAnalyses: DayAnalysis[]
): WeekSummary[] {
  const weeks: WeekSummary[] = [];
  const totalWeeks = Math.ceil(challenge.total_days / 7);

  for (let w = 0; w < totalWeeks; w++) {
    const slice = dayAnalyses.slice(w * 7, (w + 1) * 7);
    let done = 0;
    let target = 0;
    for (const d of slice) {
      if (!d.is_future) {
        done += d.habits_done;
        target += d.habits_total;
      } else {
        target += d.habits_total;
      }
    }
    const elapsedDays = slice.filter((d) => !d.is_future);
    const elapsedTarget = elapsedDays.reduce((acc, d) => acc + d.habits_total, 0);
    const pct =
      elapsedTarget > 0
        ? Math.round((done / elapsedTarget) * 100)
        : target > 0
        ? 0
        : 0;

    weeks.push({
      week_number: w + 1,
      label: `Week ${w + 1}`,
      days: slice,
      completion_pct: pct,
      completed_count: done,
      target_count: elapsedTarget || target,
      color_token: w % 5,
    });
  }

  return weeks;
}

/** Build GitHub-style Heatmap tiles aligned Mon=0 .. Sun=6 columns. */
export function buildHeatmapTiles(dayAnalyses: DayAnalysis[]): HeatmapTile[] {
  if (dayAnalyses.length === 0) return [];
  const firstDate = parseISO(dayAnalyses[0].date);
  // Convert JS Sun=0..Sat=6 -> Mon=0..Sun=6
  const startMonOffset = (firstDate.getDay() + 6) % 7;

  return dayAnalyses.map((d, idx) => {
    const dt = parseISO(d.date);
    const row = (dt.getDay() + 6) % 7;
    const weekCol = Math.floor((startMonOffset + idx) / 7);
    return {
      date: d.date,
      day_index: d.day_index,
      completion_pct: d.completion_pct,
      habits_done: d.habits_done,
      habits_total: d.habits_total,
      status: d.status,
      week_col: weekCol,
      row,
      month_label: d.month_short,
      year: d.year,
      weekday_short: d.weekday_short,
    };
  });
}

/** Per-habit completion %, longest streak, and current streak. */
export function computeHabitStats(
  challenge: Challenge,
  logs: DailyLog[],
  dayAnalyses: DayAnalysis[]
): HabitStats[] {
  const completed = buildCompletedSet(logs);
  const elapsedDays = dayAnalyses.filter((d) => !d.is_future);

  return challenge.habits
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((habit) => {
      let count = 0;
      let longest = 0;
      let running = 0;

      for (const day of elapsedDays) {
        if (day.is_rest_day && habit.exempt_rest_days) {
          continue;
        }
        const hit = completed.has(`${habit.id}_${day.day_index}`);
        if (hit) {
          count++;
          running++;
          if (running > longest) longest = running;
        } else if (!day.is_today) {
          // Today not yet finished doesn't break yesterday's streak until tomorrow
          running = 0;
        }
      }

      // Compute active streak backward from last elapsed day (allowing today to be pending)
      let current = 0;
      for (let i = elapsedDays.length - 1; i >= 0; i--) {
        const day = elapsedDays[i];
        if (day.is_rest_day && habit.exempt_rest_days) continue;
        const hit = completed.has(`${habit.id}_${day.day_index}`);
        if (hit) {
          current++;
        } else if (day.is_today) {
          continue;
        } else {
          break;
        }
      }

      const goal = Math.max(1, habit.target_goal);
      const pct = Math.min(100, Math.round((count / goal) * 100));

      return {
        habit,
        completed_count: count,
        goal,
        completion_pct: pct,
        current_streak: current,
        longest_streak: longest,
      };
    });
}

/** Category breakdown bar data. */
export function computeCategoryBreakdown(
  challenge: Challenge,
  logs: DailyLog[],
  dayAnalyses: DayAnalysis[]
): CategoryBreakdown[] {
  const completed = buildCompletedSet(logs);
  const elapsedDays = dayAnalyses.filter((d) => !d.is_future);
  const map = new Map<CategoryName, { completed: number; possible: number; habitIds: Set<string> }>();

  for (const h of challenge.habits) {
    if (!map.has(h.category)) {
      map.set(h.category, { completed: 0, possible: 0, habitIds: new Set() });
    }
    const bucket = map.get(h.category)!;
    bucket.habitIds.add(h.id);

    for (const day of elapsedDays) {
      if (day.is_rest_day && h.exempt_rest_days) continue;
      bucket.possible += 1;
      if (completed.has(`${h.id}_${day.day_index}`)) {
        bucket.completed += 1;
      }
    }
  }

  return Array.from(map.entries())
    .map(([category, v]) => ({
      category,
      completed: v.completed,
      possible: v.possible,
      pct: v.possible > 0 ? Math.round((v.completed / v.possible) * 100) : 0,
      habit_count: v.habitIds.size,
    }))
    .sort((a, b) => b.pct - a.pct);
}

/** You vs Past-You Ghost Duel Scoreboard. */
export function computeGhostScore(dayAnalyses: DayAnalysis[]): GhostScore {
  const today =
    dayAnalyses.find((d) => d.is_today) ??
    dayAnalyses.filter((d) => !d.is_future).slice(-1)[0] ??
    dayAnalyses[0];

  if (!today) {
    return {
      today_pct: 0,
      today_done: 0,
      ghost_pct: 0,
      ghost_done: 0,
      delta_pct: 0,
      ghost_label: 'No previous days yet',
      ghost_day_index: null,
    };
  }

  const pastDays = dayAnalyses.filter(
    (d) => !d.is_future && d.day_index < today.day_index && d.habits_total > 0
  );

  if (pastDays.length === 0) {
    return {
      today_pct: today.completion_pct,
      today_done: today.habits_done,
      ghost_pct: 0,
      ghost_done: 0,
      delta_pct: today.completion_pct,
      ghost_label: 'Day 1 baseline — set the mark to beat',
      ghost_day_index: null,
    };
  }

  // Personal Best Ghost (highest completed previous day; ties pick latest)
  let best = pastDays[0];
  for (const d of pastDays) {
    if (d.completion_pct >= best.completion_pct) {
      best = d;
    }
  }

  return {
    today_pct: today.completion_pct,
    today_done: today.habits_done,
    ghost_pct: best.completion_pct,
    ghost_done: best.habits_done,
    delta_pct: today.completion_pct - best.completion_pct,
    ghost_label: `Best Ghost: Day ${best.day_index} (${best.completion_pct}%)`,
    ghost_day_index: best.day_index,
  };
}

/** Compute overall Win/Loss, streaks, verdict grade, and focus metrics. */
export function computeVerdict(
  challenge: Challenge,
  dayAnalyses: DayAnalysis[],
  habitStats: HabitStats[],
  sessions: FocusSession[]
): ChallengeVerdict {
  const elapsed = dayAnalyses.filter((d) => !d.is_future);
  let wins = 0;
  let losses = 0;
  let restDays = 0;
  let totalDone = 0;
  let totalTarget = 0;
  let longestStreak = 0;
  let running = 0;

  for (const d of elapsed) {
    if (d.status === 'rest') {
      restDays++;
      continue;
    }
    totalDone += d.habits_done;
    totalTarget += d.habits_total;

    if (d.status === 'won') {
      wins++;
      running++;
      if (running > longestStreak) longestStreak = running;
    } else if (!d.is_today) {
      losses++;
      running = 0;
    }
  }

  // Current challenge-wide win streak
  let currentStreak = 0;
  for (let i = elapsed.length - 1; i >= 0; i--) {
    const d = elapsed[i];
    if (d.status === 'rest') continue;
    if (d.status === 'won') {
      currentStreak++;
    } else if (d.is_today) {
      continue;
    } else {
      break;
    }
  }

  const overallPct =
    totalTarget > 0 ? Math.round((totalDone / totalTarget) * 100) : 0;

  let grade: ChallengeVerdict['grade'] = 'F';
  let message = 'Unfinished execution. Rebuild tomorrow without excuses.';
  if (overallPct >= 95) {
    grade = 'S';
    message = 'Relentless precision. You dominated nearly every single mark.';
  } else if (overallPct >= 85) {
    grade = 'A';
    message = 'High-caliber consistency. You kept your oath when it mattered.';
  } else if (overallPct >= 75) {
    grade = 'B';
    message = 'Solid proof of discipline. Tighten the weak links next cycle.';
  } else if (overallPct >= 60) {
    grade = 'C';
    message = 'Passing, but comfort stole too many days. Raise the bar.';
  } else if (overallPct >= 40) {
    grade = 'D';
    message = 'Inconsistent output. Fewer negotiations next challenge.';
  }

  const sortedHabits = habitStats.slice().sort((a, b) => b.completion_pct - a.completion_pct);
  const bestHabit = sortedHabits[0]?.habit.name ?? '—';
  const worstHabit = sortedHabits[sortedHabits.length - 1]?.habit.name ?? '—';

  const challengeSessions = sessions.filter(
    (s) => !s.challenge_id || s.challenge_id === challenge.id
  );
  const totalFocusMinutes = Math.round(
    challengeSessions.reduce((acc, s) => acc + s.actual_seconds, 0) / 60
  );
  const conquered = challengeSessions.filter((s) => s.status === 'conquered').length;
  const surrendered = challengeSessions.filter((s) => s.status === 'surrendered').length;

  return {
    grade,
    overall_pct: overallPct,
    wins,
    losses,
    rest_days: restDays,
    elapsed_days: elapsed.length,
    longest_streak: longestStreak,
    current_streak: currentStreak,
    best_habit: bestHabit,
    worst_habit: worstHabit,
    total_focus_minutes: totalFocusMinutes,
    conquered_sessions: conquered,
    surrendered_sessions: surrendered,
    message,
  };
}

export function getActiveChallengeDayIndex(challenge: Challenge): number {
  const today = formatDateISO(new Date());
  const start = parseISO(challenge.start_date);
  const now = parseISO(today);
  const diffDays = Math.floor((now.getTime() - start.getTime()) / 86400000) + 1;
  return Math.max(1, Math.min(challenge.total_days, diffDays));
}
