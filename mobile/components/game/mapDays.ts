import { addDays } from '../../convex/gameRules';

export type DayStatus = 'empty' | 'next' | 'today' | 'todayDone' | 'trained' | 'complete';
/** `day` counts from today: -1 is yesterday. `number` is the day of the month. */
export type MapDay = { date: string; day: number; number: number; status: DayStatus };

export const DAYS_AHEAD = 2;
const DAYS_BACK = 27;

const MEANING: Record<DayStatus, string> = {
  empty: '',
  next: ', coming up',
  today: ', today',
  todayDone: ', today, you trained',
  trained: ', one of you trained',
  complete: ', you both trained',
};

export const dayLabel = ({ number, status }: Pick<MapDay, 'number' | 'status'>) => `Day ${number}${MEANING[status]}`;

/** Oldest first. The map begins at the first training day, so a new duo has no missed days behind it. */
export function mapDays(today: string, history: { date: string; complete: boolean }[], todayDone: boolean): MapDay[] {
  const trained = new Map(history.map((d) => [d.date, d.complete]));
  const statusOf = (date: string, day: number): DayStatus => {
    if (day > 0) return 'next';
    if (day === 0) return todayDone ? 'todayDone' : 'today';
    const complete = trained.get(date);
    if (complete === undefined) return 'empty';
    return complete ? 'complete' : 'trained';
  };
  const days = Array.from({ length: DAYS_BACK + 1 + DAYS_AHEAD }, (_, i) => {
    const day = i - DAYS_BACK;
    const date = addDays(today, day);
    return { date, day, number: Number(date.slice(-2)), status: statusOf(date, day) };
  });
  const firstTraining = history.reduce((first, { date }) => (date < first ? date : first), today);
  return days.filter(({ date }) => date >= firstTraining);
}
