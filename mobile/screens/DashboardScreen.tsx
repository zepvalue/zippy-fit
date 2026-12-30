import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery } from 'convex/react';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Confetti from '../components/game/Confetti';
import JourneyMap from '../components/game/JourneyMap';
import MilestoneMoment from '../components/game/MilestoneMoment';
import SlideToComplete from '../components/game/SlideToComplete';
import SpotSheet from '../components/game/SpotSheet';
import { BigButton, DoneBadge } from '../components/ui/BigButton';
import Beat from '../components/ui/Beat';
import { api } from '../convex/_generated/api';
import { MAX_HEARTS } from '../convex/gameRules';
import { homeState, type Dashboard } from '../features/home/homeState';
import { shareInvite } from '../features/home/shareInvite';
import { zippyLine } from '../features/zippy/lines';
import { colors } from '../lib/colors';
import { phoneTimeZone } from '../lib/phoneTimeZone';
import { useScale } from '../lib/scale';
import { userMessage } from '../lib/userMessage';

const WORKOUT_MINUTES = 30;

export default function DashboardScreen() {
  const dashboard = useQuery(api.dashboard.get);
  return dashboard ? <Home dashboard={dashboard} /> : null;
}

function Home({ dashboard }: { dashboard: Dashboard }) {
  const insets = useSafeAreaInsets();
  const s = useScale();
  const challenge = useQuery(api.challenges.get);
  const history = useQuery(api.workouts.history) ?? [];
  const logWorkout = useMutation(api.workouts.log);
  const nudge = useMutation(api.teams.nudge);
  const askForSpot = useMutation(api.teams.spot);
  const ensureTimeZone = useMutation(api.teams.ensureTimeZone);
  const seeMilestone = useMutation(api.users.seeMilestone);

  const [saving, setSaving] = useState(false);
  const [spotOpen, setSpotOpen] = useState(false);
  // Days, not flags, so these choices expire at midnight.
  const [nudgedOn, setNudgedOn] = useState<string | null>(null);
  const [aloneOn, setAloneOn] = useState<string | null>(null);
  const [closed, setClosed] = useState<{ milestone: number; day: string } | null>(null);

  const { today, hearts, streak, user_completed_today: userDone } = dashboard;
  const state = homeState(dashboard);
  const trainingAlone = state.action === 'invite' && aloneOn === today && !userDone;
  const action = trainingAlone ? 'slide' : state.action;

  const needsTimeZone = dashboard.needs_time_zone;
  useEffect(() => {
    if (!needsTimeZone) return;
    ensureTimeZone({ time_zone: phoneTimeZone() }).catch((e) => console.warn('Time zone not saved', e));
  }, [needsTimeZone, ensureTimeZone]);

  const complete = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await logWorkout({ duration_minutes: WORKOUT_MINUTES });
    } catch (e) {
      Alert.alert("Couldn't save your workout", userMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const wakePartner = async () => {
    try {
      await nudge({});
      setNudgedOn(today);
    } catch (e) {
      Alert.alert("Couldn't send the nudge", userMessage(e));
    }
  };

  const closedToday = closed?.day === today ? closed.milestone : null;
  const milestone = dashboard.milestone_to_show === closedToday ? null : dashboard.milestone_to_show;
  // The screen closes at once. If the save fails, it shows again the next time the app opens.
  const closeMilestone = () => {
    if (milestone !== null) setClosed({ milestone, day: today });
    seeMilestone({}).catch((e) => console.warn('Milestone not saved', e));
  };

  const requestSpot = async () => {
    setSpotOpen(false);
    try {
      await askForSpot({});
    } catch (e) {
      Alert.alert("Couldn't ask for a spot", userMessage(e));
    }
  };

  const titles = {
    slide: challenge?.text ?? ' ',
    nudge: 'You did it!',
    invite: `Invite code: ${dashboard.code}`,
    done: 'See you tomorrow',
  };

  return (
    <GestureHandlerRootView style={styles.fill}>
      <View style={styles.fill}>
        <View style={styles.map}>
          <JourneyMap
            today={today}
            days={history}
            todayDone={userDone}
            partnerDone={dashboard.partner_completed_today}
            mood={state.mood}
            says={state.says}
          />
        </View>
        <LinearGradient
          colors={['rgba(196,62,10,0.9)', 'rgba(196,62,10,0.55)', 'rgba(196,62,10,0)']}
          style={[styles.header, { paddingTop: insets.top + 8 }]}
        >
          <View accessible accessibilityLabel={`Streak: ${streak} days`} style={styles.row}>
            <MaterialCommunityIcons name="fire" size={s(26)} color="#fff" />
            <Text style={[styles.streak, { fontSize: s(24) }]}>{streak}</Text>
          </View>
          <View accessible accessibilityLabel={`Hearts: ${hearts} of ${MAX_HEARTS}`} style={styles.row}>
            {Array.from({ length: MAX_HEARTS }, (_, i) => {
              const heart = <MaterialCommunityIcons name={i < hearts ? 'heart' : 'heart-outline'} size={s(20)} color="#fff" />;
              return i === hearts - 1 ? <Beat key={i}>{heart}</Beat> : <View key={i}>{heart}</View>;
            })}
          </View>
        </LinearGradient>

        <View style={[styles.panel, { paddingTop: s(18), paddingBottom: s(12) }]}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { fontSize: s(21), lineHeight: s(26), marginBottom: s(14) }]}
          >
            {titles[action]}
          </Text>
          {action === 'slide' && <SlideToComplete busy={saving} onComplete={complete} />}
          {action === 'nudge' &&
            (nudgedOn === today ? (
              <DoneBadge icon="check-bold" title="Nudge sent" />
            ) : (
              <BigButton icon="bell-ring" title="Wake them up" onPress={wakePartner} />
            ))}
          {action === 'invite' && (
            <BigButton icon="share-variant" title="Invite my partner" onPress={() => shareInvite(dashboard.code)} />
          )}
          {action === 'done' && <DoneBadge icon="check-bold" title="Done for today" />}
          {action === 'slide' && dashboard.can_request_spot && (
            <TextLink title="Can't today?" onPress={() => setSpotOpen(true)} />
          )}
          {action === 'invite' && !userDone && (
            <TextLink title="Train alone today" onPress={() => setAloneOn(today)} />
          )}
        </View>

        {action === 'done' && milestone === null && closedToday !== streak && <Confetti />}
      </View>
      {spotOpen && <SpotSheet onAsk={requestSpot} onClose={() => setSpotOpen(false)} />}
      {milestone !== null && (
        <MilestoneMoment days={milestone} says={zippyLine('milestone', dashboard, milestone)} onDone={closeMilestone} />
      )}
    </GestureHandlerRootView>
  );
}

function TextLink({ title, onPress }: { title: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={styles.link}>
      <Text style={styles.linkText}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // The panel's round corners sit on top of the map.
  map: { flex: 1, marginBottom: -24 },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    pointerEvents: 'none',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 36,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  streak: { fontWeight: '900', color: '#fff' },
  panel: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  title: { fontWeight: '900', color: colors.ink, textAlign: 'center' },
  link: { marginBottom: -8, minHeight: 44, paddingHorizontal: 20, justifyContent: 'center' },
  linkText: { fontSize: 14, fontWeight: '700', color: colors.link },
});
