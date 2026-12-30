import { useMemo, useState } from 'react';
import { DAY_LINES, TAP_LINES, type Mood } from '../../features/zippy/lines';
import DrawnMap from './DrawnMap';
import { mapDays, type MapDay } from './mapDays';
import TrackMap from './track/TrackMap';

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
  // A tap line never hides real news for long: new news replaces it.
  const talk = {
    days,
    mood,
    // One for your own workout, one more when the day is complete.
    cheers: Number(todayDone) + Number(todayDone && partnerDone),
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
