import { DAYS_PER_FREEZE, milestoneReached } from '../../convex/gameRules';

export const isMilestone = (streak: number) => streak > 0 && milestoneReached(streak) === streak;

export const earnsFreeze = (streak: number) => streak > 0 && streak % DAYS_PER_FREEZE === 0;
