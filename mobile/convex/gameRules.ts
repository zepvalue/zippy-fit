export const MAX_HEARTS = 3;
export const DUO_SIZE = 2;
export const DAYS_PER_FREEZE = 10;
const SPOT_COOLDOWN_DAYS = 7;
const FIRST_MILESTONES = [3, 7, 14, 30, 50];
const DAYS_PER_LATER_MILESTONE = 100;

export type Score = { streak: number; hearts: number; freezes: number };

export function isValidTimeZone(timeZone: string): boolean {
    try {
        new Intl.DateTimeFormat("en-US", { timeZone });
        return true;
    } catch {
        return false;
    }
}

export function localDay(ms: number, timeZone: string): string {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date(ms));
    const part = (type: "year" | "month" | "day") => parts.find((p) => p.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addDays(day: string, count: number): string {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + count);
    return date.toISOString().slice(0, 10);
}

export function completeDay({ streak, hearts, freezes }: Score): Score {
    const newStreak = streak + 1;
    const earned = newStreak % DAYS_PER_FREEZE === 0 ? 1 : 0;
    return { streak: newStreak, hearts, freezes: freezes + earned };
}

export function closeMissedDay({ streak, hearts, freezes }: Score): Score {
    if (streak === 0) return { streak, hearts, freezes };
    if (freezes > 0) return { streak, hearts, freezes: freezes - 1 };
    if (hearts > 1) return { streak, hearts: hearts - 1, freezes };
    return { streak: 0, hearts: MAX_HEARTS, freezes };
}

/** Close together at the start, then every 100 days. 0 means none yet. */
export function milestoneReached(streak: number): number {
    if (streak >= DAYS_PER_LATER_MILESTONE) return streak - (streak % DAYS_PER_LATER_MILESTONE);
    return Math.max(0, ...FIRST_MILESTONES.filter((milestone) => milestone <= streak));
}

export function isDayComplete(args: {
    memberIds: string[];
    trainedIds: string[];
    spotRequesterId?: string;
}): boolean {
    if (args.memberIds.length < DUO_SIZE) return false;
    const trained = new Set(args.trainedIds);
    const someoneTrained = args.memberIds.some((id) => trained.has(id));
    return someoneTrained && args.memberIds.every((id) => trained.has(id) || id === args.spotRequesterId);
}

export function canRequestSpot(lastSpotDay: string | undefined, today: string): boolean {
    return lastSpotDay === undefined || addDays(lastSpotDay, SPOT_COOLDOWN_DAYS) <= today;
}
