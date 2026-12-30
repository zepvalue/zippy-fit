import type { FunctionReturnType } from 'convex/server';
import type { api } from '../../convex/_generated/api';
import { zippyLine, type Mood, type Situation } from '../zippy/lines';
import { earnsFreeze, isMilestone } from '../zippy/milestones';

export type Dashboard = NonNullable<FunctionReturnType<typeof api.dashboard.get>>;

export type HomeState = {
  action: 'slide' | 'nudge' | 'invite' | 'done';
  mood: Mood;
  says: string;
};

type HomeInput = Pick<
  Dashboard,
  | 'member_count'
  | 'team_id'
  | 'status'
  | 'streak'
  | 'user_completed_today'
  | 'partner_completed_today'
  | 'spot_requested_by'
  | 'nudged_by_partner'
  | 'last_miss'
  | 'today'
>;

const MISSED: Record<NonNullable<HomeInput['last_miss']>['outcome'], [Situation, Mood]> = {
  heart: ['lostHeart', 'worried'],
  reset: ['reset', 'sad'],
  freeze: ['freezeSaved', 'frozen'],
};

/** One message and one action for the home screen. Earlier checks win. */
export function homeState(d: HomeInput): HomeState {
  const state = (action: HomeState['action'], situation: Situation, mood: Mood = 'happy'): HomeState => ({
    action,
    mood,
    says: zippyLine(situation, d, d.streak),
  });

  if (d.member_count < 2) return state('invite', 'invite');
  if (d.status === 'SAFE') {
    if (isMilestone(d.streak)) return state('done', 'milestone', 'proud');
    if (earnsFreeze(d.streak)) return state('done', 'freezeEarned', 'proud');
    return state('done', d.streak === 1 ? 'doneDayOne' : 'done');
  }
  if (d.user_completed_today) return state('nudge', 'partnerAsleep', 'sleepy');

  if (d.spot_requested_by === 'partner') return state('slide', 'spotForTwo');
  if (d.spot_requested_by === 'me') return state('slide', 'spotAsked');
  if (d.nudged_by_partner) return state('slide', 'nudged', 'cheering');
  if (d.partner_completed_today) return state('slide', 'partnerDone', 'cheering');
  if (d.last_miss) return state('slide', ...MISSED[d.last_miss.outcome]);
  return state('slide', 'greeting');
}
