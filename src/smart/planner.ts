/** Occasion planner: every function, its date, the outfit and the running total. Pure date and money logic, unit-tested. */
import { byRank } from './rank';
import type { Product } from '@/data/mock';
import { OccasionKey, suits } from './search';

/** date is a plain local day, YYYY-MM-DD, so it never shifts with the time zone. */
export interface PlanEvent { id: string; name: string; kind: OccasionKey; date: string; productId?: string }
export interface Plan { title: string; budget: number; events: PlanEvent[] }
export const EMPTY_PLAN: Plan = { title: '', budget: 0, events: [] };

type Row = [name: string, kind: OccasionKey, offset: number];
export const PRESETS: Record<'classic' | 'genz', { id: string; name: string; sub: string; icon: string; rows: Row[] }[]> = {
  classic: [
    { id: 'wedding', name: 'Full wedding', sub: 'Mehendi to reception', icon: 'favorite', rows: [['Mehendi', 'mehendi', -2], ['Haldi', 'haldi', -1], ['Sangeet', 'sangeet', -1], ['Wedding', 'wedding', 0], ['Reception', 'reception', 1]] },
    { id: 'guest', name: 'Wedding guest', sub: 'Sangeet, wedding, reception', icon: 'groups', rows: [['Sangeet', 'sangeet', -1], ['Wedding', 'wedding', 0], ['Reception', 'reception', 1]] },
    { id: 'festive', name: 'Festival', sub: 'Puja and the evening', icon: 'celebration', rows: [['Morning puja', 'festive', 0], ['Evening party', 'party', 0]] },
  ],
  genz: [
    { id: 'fest', name: 'College fest', sub: 'Day, concert, after-party', icon: 'celebration', rows: [['Fest day', 'daily', 0], ['Concert night', 'festival', 1], ['After-party', 'party', 1]] },
    { id: 'friend', name: "Bestie's wedding", sub: 'Haldi, sangeet, big day', icon: 'favorite', rows: [['Haldi', 'haldi', -1], ['Sangeet', 'sangeet', -1], ['Wedding', 'wedding', 0]] },
    { id: 'birthday', name: 'Birthday week', sub: 'Brunch, dinner, party', icon: 'cake', rows: [['Brunch', 'date', 0], ['Dinner', 'date', 1], ['Party', 'party', 2]] },
  ],
};

const two = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export function parseDay(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : null;
}
export function addDays(s: string, n: number): string { const d = parseDay(s)!; return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); }
/** Whole days from today; negative once it has passed. */
export function daysUntil(s: string, now = new Date()): number {
  const d = parseDay(s);
  return d ? Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5) : 0;
}
export const countdown = (s: string, now = new Date()) => { const n = daysUntil(s, now); return n < 0 ? 'Done' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days to go`; };

export const fromPreset = (rows: Row[], date: string): PlanEvent[] => rows.map(([name, kind, o], i) => ({ id: `e${i}-${date}-${kind}`, name, kind, date: addDays(date, o) }));
export const sorted = (e: PlanEvent[]) => [...e].sort((a, b) => a.date.localeCompare(b.date));

export function planTotal(plan: Plan, price: (id: string) => number | undefined) {
  const spent = plan.events.reduce((s, e) => s + ((e.productId && price(e.productId)) || 0), 0);
  const done = plan.events.filter((e) => e.productId && price(e.productId) !== undefined).length;
  return { spent, done, left: plan.budget ? plan.budget - spent : null };
}

/** Pieces for one function: they suit it, are not already used on another day, and stay inside what is left of the budget when they can. */
export function suggestFor(e: PlanEvent, plan: Plan, list: Product[], n = 12): Product[] {
  const used = new Set(plan.events.filter((x) => x.id !== e.id).map((x) => x.productId));
  const price = (id: string) => list.find((p) => p.id === id)?.price;
  const others = planTotal({ ...plan, events: plan.events.filter((x) => x.id !== e.id) }, price).spent;
  const open = Math.max(1, plan.events.filter((x) => !x.productId || x.id === e.id).length);
  const share = plan.budget ? Math.max(0, plan.budget - others) / open : Infinity;
  return list.filter((p) => !used.has(p.id) && suits(p, e.kind)).sort((a, b) => Number((b.price ?? Infinity) <= share) - Number((a.price ?? Infinity) <= share) || b.rating - a.rating || byRank(a, b)).slice(0, n);
}

/** A calendar file (all-day events, with a reminder a week before) that any calendar app opens. */
export function toIcs(plan: Plan, titleOf: (id: string) => string | undefined, now = new Date()): string {
  const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = plan.events.flatMap((e) => {
    const outfit = e.productId ? titleOf(e.productId) : undefined;
    return ['BEGIN:VEVENT', `UID:${e.id}@dressmate`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(e.date, 1).replace(/-/g, '')}`,
      `SUMMARY:${text(e.name)}`, `DESCRIPTION:${text(outfit ? `Outfit: ${outfit}` : 'Outfit not chosen yet')}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(`${e.name} is a week away`)}`, 'TRIGGER:-P7D', 'END:VALARM', 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dressmate//Planner//EN', ...ev, 'END:VCALENDAR', ''].join('\r\n');
}
