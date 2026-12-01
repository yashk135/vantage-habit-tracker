import type { Quote, QuoteCategory, QuoteFilter } from '../types';
import { LOCAL_SEEN_QUOTES_KEY } from './storage';

export const BUILTIN_QUOTES: Quote[] = [
  // NO MERCY
  {
    id: 'nm-01',
    text: 'Nobody is coming to rescue your routine. Either you execute today or you negotiate another excuse.',
    category: 'no_mercy',
  },
  {
    id: 'nm-02',
    text: 'Discipline is doing the exact rep you swore you would do when nobody is clapping and everything feels boring.',
    category: 'no_mercy',
  },
  {
    id: 'nm-03',
    text: 'Comfort is quiet poison. Every skipped hour collects interest from the person you could have become.',
    category: 'no_mercy',
  },
  {
    id: 'nm-04',
    text: 'Your mood is irrelevant. Check the box. Keep the promise you made to yourself.',
    category: 'no_mercy',
  },
  {
    id: 'nm-05',
    text: 'Do not negotiate with the voice asking for tomorrow. Tomorrow is how weak weeks are built.',
    category: 'no_mercy',
  },
  {
    id: 'nm-06',
    text: 'Talent watches from the sidelines while consistency quietly takes every single trophy.',
    category: 'no_mercy',
  },
  {
    id: 'nm-07',
    text: 'Zero days build zero leverage. Show up ugly, tired, or late — just never show up empty.',
    category: 'no_mercy',
  },
  {
    id: 'nm-08',
    text: 'If your standards only survive easy days, they are preferences, not standards.',
    category: 'no_mercy',
  },
  {
    id: 'nm-09',
    text: 'The calendar does not care how hard last week was. Today is still empty until you earn it.',
    category: 'no_mercy',
  },
  {
    id: 'nm-10',
    text: 'Stop calling hesitation recovery. Move your hands and finish the set.',
    category: 'no_mercy',
  },
  {
    id: 'nm-11',
    text: 'Self-respect is measured strictly by the promises you keep when quitting would leave zero witnesses.',
    category: 'no_mercy',
  },
  {
    id: 'nm-12',
    text: 'Every distraction you tolerate today extends the deadline on the life you say you want.',
    category: 'no_mercy',
  },

  // RAGE
  {
    id: 'rg-01',
    text: 'Turn every quiet doubt they ever whispered about your focus into forty consecutive days of undeniable proof.',
    category: 'rage',
  },
  {
    id: 'rg-02',
    text: 'Be offended by your own wasted potential. Use that anger as clean fuel for the next ninety minutes.',
    category: 'rage',
  },
  {
    id: 'rg-03',
    text: 'Never explain your work ethic to people who mistake endless planning for execution. Outlast all of them.',
    category: 'rage',
  },
  {
    id: 'rg-04',
    text: 'Let yesterday’s regret burn cleanly into today’s output. No speeches. Just completed squares.',
    category: 'rage',
  },
  {
    id: 'rg-05',
    text: 'While everyone else scrolls for permission to start Monday, bury your head in the work and vanish for 100 days.',
    category: 'rage',
  },
  {
    id: 'rg-06',
    text: 'Take every sleepless second you spent feeling behind and convert it into ferocious daily precision.',
    category: 'rage',
  },
  {
    id: 'rg-07',
    text: 'Outwork your past insecurity until the old version of you looks completely unrecognizable.',
    category: 'rage',
  },
  {
    id: 'rg-08',
    text: 'Refuse to die with unbuilt skill inside you because you chose ten minutes of cheap distraction.',
    category: 'rage',
  },
  {
    id: 'rg-09',
    text: 'Channel quiet fury into calm, mechanical execution. Anger unfocused is noise; anger harnessed is armor.',
    category: 'rage',
  },
  {
    id: 'rg-10',
    text: 'Make your discipline loud enough that nobody ever has to ask whether you were serious.',
    category: 'rage',
  },

  // BRUTAL
  {
    id: 'br-01',
    text: 'You already know what you are avoiding right now. The pain of doing it lasts an hour; avoiding it lasts years.',
    category: 'brutal',
  },
  {
    id: 'br-02',
    text: 'Your future is currently being built by what you repeat daily, not by the goals pinned in your notes app.',
    category: 'brutal',
  },
  {
    id: 'br-03',
    text: 'Motivation visits amateurs. Professionals work the exact same schedule whether they feel dead or unstoppable.',
    category: 'brutal',
  },
  {
    id: 'br-04',
    text: 'Half-effort gets full exhaustion and zero transformation. Either lock in or stop pretending.',
    category: 'brutal',
  },
  {
    id: 'br-05',
    text: 'If you keep breaking small promises to yourself, your brain stops believing you when you set big ones.',
    category: 'brutal',
  },
  {
    id: 'br-06',
    text: 'Nobody cares how tired you are. They only see what you finished and who you became.',
    category: 'brutal',
  },
  {
    id: 'br-07',
    text: 'You are one honest week away from respect, and one lazy weekend away from restarting at Day 1.',
    category: 'brutal',
  },
  {
    id: 'br-08',
    text: 'Hard choices, easy life. Easy choices, hard life. Every checkbox casts a vote.',
    category: 'brutal',
    author: 'Jerzy Gregorek',
  },
  {
    id: 'br-09',
    text: 'Most people fail not from lack of ability, but from endlessly negotiating with mild discomfort.',
    category: 'brutal',
  },
  {
    id: 'br-10',
    text: 'A calendar full of red misses is not bad luck. It is an honest mirror of your real priorities.',
    category: 'brutal',
  },
  {
    id: 'br-11',
    text: 'Stop collecting systems and start collecting completed days.',
    category: 'brutal',
  },

  // REVENGE
  {
    id: 'rv-01',
    text: 'The cleanest revenge is silent elevation: become so consistent that your former excuses look absurd.',
    category: 'revenge',
  },
  {
    id: 'rv-02',
    text: 'Do not argue with anyone who underestimated you. Let your 100-day heatmap answer in complete silence.',
    category: 'revenge',
  },
  {
    id: 'rv-03',
    text: 'Massive, unshakeable discipline is the only reply that never ages poorly.',
    category: 'revenge',
  },
  {
    id: 'rv-04',
    text: 'Build yourself in private until your results arrive in public like an inevitability.',
    category: 'revenge',
  },
  {
    id: 'rv-05',
    text: 'Every missed rep by your competition is a gift only if you show up to claim your own.',
    category: 'revenge',
  },
  {
    id: 'rv-06',
    text: 'They laughed at your starting line because they cannot fathom your endurance.',
    category: 'revenge',
  },
  {
    id: 'rv-07',
    text: 'Ghost the noise, stack the mornings, and return unrecognizable.',
    category: 'revenge',
  },
  {
    id: 'rv-08',
    text: 'Success after quiet rejection requires zero applause — only an empty scoreboard turned green.',
    category: 'revenge',
  },
  {
    id: 'rv-09',
    text: 'Prove yourself right. That is the only rivalry that actually settles anything.',
    category: 'revenge',
  },
  {
    id: 'rv-10',
    text: 'Keep receipts in silence. Pay them off with daily craft.',
    category: 'revenge',
  },

  // STOIC
  {
    id: 'st-01',
    text: 'Waste no more time arguing about what a disciplined person should be. Be one.',
    category: 'stoic',
    author: 'Marcus Aurelius',
  },
  {
    id: 'st-02',
    text: 'How long are you going to wait before you demand the best for yourself?',
    category: 'stoic',
    author: 'Epictetus',
  },
  {
    id: 'st-03',
    text: 'First say to yourself what you would be; and then do what you have to do.',
    category: 'stoic',
    author: 'Epictetus',
  },
  {
    id: 'st-04',
    text: 'It is not that we have a short time to live, but that we waste a great deal of it.',
    category: 'stoic',
    author: 'Seneca',
  },
  {
    id: 'st-05',
    text: 'You have power over your mind — not outside events. Realize this, and you will find strength.',
    category: 'stoic',
    author: 'Marcus Aurelius',
  },
  {
    id: 'st-06',
    text: 'No person is free who is not master of themselves.',
    category: 'stoic',
    author: 'Epictetus',
  },
  {
    id: 'st-07',
    text: 'The obstacle in the path becomes the path. Never forget, within every obstacle is an opportunity to improve.',
    category: 'stoic',
    author: 'Marcus Aurelius',
  },
  {
    id: 'st-08',
    text: 'Difficulties strengthen the mind, as labor does the body.',
    category: 'stoic',
    author: 'Seneca',
  },
  {
    id: 'st-09',
    text: 'Concentrate every minute like a Roman — on doing what is in front of you with precise and genuine seriousness.',
    category: 'stoic',
    author: 'Marcus Aurelius',
  },
  {
    id: 'st-10',
    text: 'Small daily victories accumulate into unbreakable quiet confidence.',
    category: 'stoic',
  },
  {
    id: 'st-11',
    text: 'Control your mornings cleanly and the rest of the day cannot easily break you.',
    category: 'stoic',
  },
  {
    id: 'st-12',
    text: 'True composure is forged through repetition under pressure, never by wishing for lighter loads.',
    category: 'stoic',
  },
  {
    id: 'st-13',
    text: 'Every single hour spent mastering impulse is an investment no market can erase.',
    category: 'stoic',
  },
  {
    id: 'st-14',
    text: 'What stands in the way becomes the training ground.',
    category: 'stoic',
  },
  {
    id: 'st-15',
    text: 'When you wake up reluctant, remember: you were made to act, not to hide beneath warm sheets.',
    category: 'stoic',
  },
];

export const CATEGORY_LABELS: Record<QuoteCategory, string> = {
  no_mercy: 'NO MERCY',
  rage: 'CONTROLLED RAGE',
  brutal: 'BRUTAL TRUTH',
  revenge: 'SILENT REVENGE',
  stoic: 'STOIC RESOLVE',
};

function readSeenState(): { seenIds: string[]; lastId: string | null } {
  try {
    const raw = localStorage.getItem(LOCAL_SEEN_QUOTES_KEY);
    if (!raw) return { seenIds: [], lastId: null };
    const parsed = JSON.parse(raw) as { seenIds?: string[]; lastId?: string | null };
    return {
      seenIds: Array.isArray(parsed.seenIds) ? parsed.seenIds : [],
      lastId: parsed.lastId ?? null,
    };
  } catch {
    return { seenIds: [], lastId: null };
  }
}

function writeSeenState(seenIds: string[], lastId: string): void {
  localStorage.setItem(LOCAL_SEEN_QUOTES_KEY, JSON.stringify({ seenIds, lastId }));
}

export function getNextQuote(
  filter: QuoteFilter = 'all',
  customQuotes: Quote[] = []
): Quote {
  const combined = [...customQuotes, ...BUILTIN_QUOTES];
  const pool =
    filter === 'all' ? combined : combined.filter((q) => q.category === filter);
  const effectivePool = pool.length > 0 ? pool : combined;

  const { seenIds, lastId } = readSeenState();
  const seenSet = new Set(seenIds);

  let candidates = effectivePool.filter((q) => !seenSet.has(q.id));
  if (candidates.length === 0) {
    // Pool exhausted: reset seen history, but strictly avoid repeating the exact last quote
    candidates = effectivePool.filter((q) => q.id !== lastId);
    if (candidates.length === 0) candidates = effectivePool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    writeSeenState([chosen.id], chosen.id);
    return chosen;
  }

  // Prefer not equal to lastId if multiple candidates exist
  const withoutLast = candidates.filter((q) => q.id !== lastId);
  const pickFrom = withoutLast.length > 0 ? withoutLast : candidates;
  const chosen = pickFrom[Math.floor(Math.random() * pickFrom.length)];
  writeSeenState([...seenIds, chosen.id], chosen.id);
  return chosen;
}
