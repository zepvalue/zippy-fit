import type { DayStatus } from '../../components/game/mapDays';

export type Mood = 'happy' | 'worried' | 'sleepy' | 'sad' | 'proud' | 'cheering' | 'frozen';

export type Situation =
  | 'invite'
  | 'done'
  | 'doneDayOne'
  | 'milestone'
  | 'freezeEarned'
  | 'partnerAsleep'
  | 'spotForTwo'
  | 'spotAsked'
  | 'nudged'
  | 'partnerDone'
  | 'lostHeart'
  | 'reset'
  | 'freezeSaved'
  | 'greeting';

/** Everything Zippy says about the duo's day. `{streak}` becomes the streak. Keep 3 to 5 lines each. */
export const SITUATION_LINES: Record<Situation, string[]> = {
  invite: ['I need two of you!', 'Bring a friend!', 'A duo needs two!'],
  done: ['{streak} days! High five!', '{streak} days in a row!', 'Both done! {streak} days!', 'Day {streak}. Nailed it!'],
  doneDayOne: ['Day 1! High five!', 'Day 1 is done!', 'We have a streak!'],
  milestone: ['{streak} days! Legends!', '{streak} days! Look at us!', 'Wow! {streak} days!'],
  freezeEarned: ['{streak} days! We won a freeze!', 'A new freeze! {streak} days!', 'Freeze earned on day {streak}!'],
  partnerAsleep: ['Partner is asleep!', 'Wake up your partner!', 'One done. One to go!'],
  spotForTwo: ['Train for two today!', 'Your partner needs a spot!', 'Double duty today!'],
  spotAsked: ['I asked your partner!', 'Your partner got the call!', 'Spot requested!'],
  nudged: ['Your partner is waiting!', 'Your partner poked you!', 'Psst! Your partner says go!'],
  partnerDone: ['Your partner is done. Your turn!', 'Your partner trained. Go go go!', 'One done! Now you!'],
  lostHeart: ['We lost a heart!', 'Ouch! One heart gone.', 'A heart is gone. Stay close!'],
  reset: ["Let's start again!", 'Back to day one. Together!', 'New streak, same team!'],
  freezeSaved: ['A freeze saved us!', 'Brr! The freeze worked!', 'Saved by a freeze!'],
  greeting: ["Let's go!", 'Ready?', 'You got this!', "Let's move!"],
};

/** What Zippy says when you tap him. */
export const TAP_LINES: Record<Mood, string[]> = {
  happy: ['Boing!', 'Go team!', 'That tickles!', 'Zip zip!'],
  worried: ['We can do this!', 'Stay with me!'],
  sleepy: ['Zzz...', 'Five more minutes...'],
  sad: ['I missed you!', 'Today is a new day!'],
  proud: ['Look at this medal!', 'We are on fire!'],
  cheering: ['Go go go!', 'Your turn!'],
  frozen: ['Brr!', 'So cold!'],
};

/** What Zippy says when you tap a day on the map. */
export const DAY_LINES: Record<DayStatus, string> = {
  empty: 'No workout that day.',
  next: 'Not yet! One day at a time.',
  today: 'Today is the day!',
  todayDone: 'You did this one!',
  trained: 'One of us trained.',
  complete: 'We both trained!',
};

type DuoDay = { today: string; team_id: string | null };

/** The line changes each day. It comes from the duo's own day, so both partners read the same one. */
export function zippyLine(situation: Situation, { today, team_id }: DuoDay, streak = 0): string {
  const lines = SITUATION_LINES[situation];
  const seed = [...`${today}${team_id ?? ''}`].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return lines[seed % lines.length].replace('{streak}', String(streak));
}
