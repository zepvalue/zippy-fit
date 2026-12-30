import { useMemo, useState } from 'react';
import type { Mood } from '../../features/home/homeState';
import DrawnMap from './DrawnMap';
import { mapDays, type DayStatus, type MapDay } from './mapDays';
import TrackMap from './track/TrackMap';

// What Zippy says when you tap. It never hides real news for long: new news replaces it.
const TAP_LINES: Record<Mood, string[]> = {
  happy: ['Boing!', 'Go team!', 'That tickles!', 'Zip zip!'],
  worried: ['We can do this!', 'Stay with me!'],
  sleepy: ['Zzz...', 'Five more minutes...'],
};

const DAY_LINES: Record<DayStatus, string> = {
  empty: 'No workout that day.',
  next: 'Not yet! One day at a time.',
  today: 'Today is the day!',
  todayDone: 'You did this one!',
  trained: 'One of us trained.',
  complete: 'We both trained!',
};

type Props = {
  today: string;
  days: { date: string; complete: boolean }[];
  todayDone: boolean;
  partnerDone: boolean;
  mood: Mood;
  says: string;
};

export default function JourneyMap({ today, days: history, todayDone, partnerDone, mood, says }: Props) {
  const [canDraw3D, setCanDraw3D] = useState(true);
  const [reply, setReply] = useState({ to: says, line: says, taps: 0 });
  const days = useMemo(() => mapDays(today, history, todayDone), [today, history, todayDone]);
  const talk = {
    days,
    mood,
    line: reply.to === says ? reply.line : says,
    onZippy: () => {
      const taps = reply.to === says ? reply.taps : 0;
      setReply({ to: says, line: TAP_LINES[mood][taps % TAP_LINES[mood].length], taps: taps + 1 });
    },
    onDay: ({ status }: MapDay) =>
      setReply((r) => ({ to: says, line: DAY_LINES[status], taps: r.to === says ? r.taps : 0 })),
  };

  if (!canDraw3D) return <DrawnMap {...talk} />;
  return (
    <TrackMap {...talk} today={today} todayDone={todayDone} partnerDone={partnerDone} onFail={() => setCanDraw3D(false)} />
  );
}
