import { DAYS_PER_FREEZE } from '../../convex/gameRules';

const FIRST_MILESTONES = [3, 7, 14, 30, 50];

/** Close together at the start, then every 100 days. */
export const isMilestone = (streak: number) =>
  FIRST_MILESTONES.includes(streak) || (streak > 0 && streak % 100 === 0);

export const earnsFreeze = (streak: number) => streak > 0 && streak % DAYS_PER_FREEZE === 0;
