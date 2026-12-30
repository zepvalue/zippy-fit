import type { FunctionReturnType } from 'convex/server';
import type { api } from '../../convex/_generated/api';

export type Dashboard = NonNullable<FunctionReturnType<typeof api.dashboard.get>>;
export type Mood = 'happy' | 'worried' | 'sleepy';

export type HomeState = {
  action: 'slide' | 'nudge' | 'invite' | 'done';
  mood: Mood;
  says: string;
};

const GREETINGS = ["Let's go!", 'Ready?', 'You got this!', "Let's move!"];

const greeting = (today: string) => GREETINGS[Number(today.slice(-2)) % GREETINGS.length];

type HomeInput = Pick<
  Dashboard,
  | 'member_count'
  | 'status'
  | 'streak'
  | 'user_completed_today'
  | 'spot_requested_by'
  | 'nudged_by_partner'
  | 'last_miss'
  | 'today'
>;

/** One message and one action for the home screen. Earlier checks win. */
export function homeState(d: HomeInput): HomeState {
  if (d.member_count < 2) return { action: 'invite', mood: 'happy', says: 'I need two of you!' };
  if (d.status === 'SAFE') {
    return { action: 'done', mood: 'happy', says: d.streak === 1 ? 'Day 1! High five!' : `${d.streak} days! High five!` };
  }
  if (d.user_completed_today) return { action: 'nudge', mood: 'sleepy', says: 'Partner is asleep!' };

  const slide = (says: string, mood: Mood = 'happy'): HomeState => ({ action: 'slide', mood, says });
  if (d.spot_requested_by === 'partner') return slide('Train for two today!');
  if (d.spot_requested_by === 'me') return slide('I asked your partner!');
  if (d.nudged_by_partner) return slide('Your partner is waiting!');
  switch (d.last_miss?.outcome) {
    case 'heart':
      return slide('We lost a heart!', 'worried');
    case 'reset':
      return slide("Let's start again!", 'worried');
    case 'freeze':
      return slide('A freeze saved us!');
    default:
      return slide(greeting(d.today));
  }
}
