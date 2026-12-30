import { useAuthActions } from '@convex-dev/auth/react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery } from 'convex/react';
import { useState, type ComponentProps } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DebugMenu from '../components/game/DebugMenu';
import Zippy, { ZIPPY_SHAPE } from '../components/game/Zippy';
import { api } from '../convex/_generated/api';
import { homeState } from '../features/home/homeState';
import { shareInvite } from '../features/home/shareInvite';
import { colors } from '../lib/colors';
import { userMessage } from '../lib/userMessage';
import TutorialScreen from './TutorialScreen';

const ZIPPY_HEIGHT = 96;

export default function MeScreen() {
  const insets = useSafeAreaInsets();
  const { signOut } = useAuthActions();
  const user = useQuery(api.users.current);
  const dashboard = useQuery(api.dashboard.get);
  const nudge = useMutation(api.teams.nudge);
  const deleteAccount = useMutation(api.users.deleteAccount);
  const [nudgedOn, setNudgedOn] = useState<string | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const nudged = dashboard !== undefined && dashboard !== null && nudgedOn === dashboard.today;
  const canNudge = dashboard?.member_count === 2 && !dashboard.partner_completed_today && !nudged;

  const sendNudge = async () => {
    if (!dashboard) return;
    try {
      await nudge({});
      setNudgedOn(dashboard.today);
    } catch (e) {
      Alert.alert("Couldn't send the nudge", userMessage(e));
    }
  };

  const performDeletion = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteAccount();
      await signOut();
    } catch {
      setDeleting(false);
      Alert.alert("Couldn't delete account", 'Something went wrong. Please check your connection and try again.');
    }
  };

  const confirmDelete = () => {
    if (deleting) return;
    Alert.alert(
      'Delete account?',
      'This permanently deletes your account, your workout history and your unlocked facts. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: performDeletion },
      ],
    );
  };

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text accessibilityRole="header" style={styles.title}>Me</Text>
            {user?.email && <Text style={styles.email}>{user.email}</Text>}
          </View>
          <Zippy
            mood={dashboard ? homeState(dashboard).mood : 'happy'}
            width={ZIPPY_HEIGHT * ZIPPY_SHAPE.width}
            height={ZIPPY_HEIGHT}
          />
        </View>

        <Row icon="account-group" title="Invite code" value={dashboard?.code ?? ''} onPress={() => shareInvite(dashboard?.code ?? null)} />
        {(canNudge || nudged) && (
          <Row icon="bell-ring" title="Nudge partner" value={nudged ? 'Sent' : ''} onPress={canNudge ? sendNudge : undefined} />
        )}
        <Row icon="snowflake" title="Streak freezes" value={String(dashboard?.freezes_available ?? 0)} />
        <Row icon="help-circle" title="How to play" onPress={() => setTutorialOpen(true)} />
        <Row icon="logout" title="Sign out" onPress={() => void signOut()} />
        {__DEV__ && <Row icon="bug" title="Debug menu" onPress={() => setDebugOpen(true)} />}
        {deleting ? (
          <ActivityIndicator accessibilityLabel="Deleting account" style={styles.row} color={colors.danger} />
        ) : (
          <Row icon="delete-outline" title="Delete account" color={colors.danger} onPress={confirmDelete} />
        )}
      </ScrollView>

      <Modal visible={tutorialOpen} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setTutorialOpen(false)}>
        <TutorialScreen asCard onComplete={() => setTutorialOpen(false)} />
      </Modal>
      {__DEV__ && (
        <DebugMenu
          visible={debugOpen}
          onClose={() => setDebugOpen(false)}
          onReset={async () => {
            await AsyncStorage.clear();
            await signOut();
          }}
          token=""
        />
      )}
    </View>
  );
}

type RowProps = {
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  title: string;
  value?: string;
  color?: string;
  onPress?(): void;
};

function Row({ icon, title, value = '', color = colors.ink, onPress }: RowProps) {
  return (
    <Pressable
      accessible
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={value ? `${title}: ${value}` : title}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name={icon} size={22} color={color} />
      <Text style={[styles.rowTitle, { color }]}>{title}</Text>
      <Text style={styles.value}>{value}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff' },
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1 },
  title: { fontSize: 24, fontWeight: '900', color: colors.ink },
  email: { fontSize: 14, color: colors.muted, marginTop: 4 },
  row: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  pressed: { opacity: 0.6 },
  rowTitle: { flex: 1, fontSize: 16, fontWeight: '700' },
  value: { fontSize: 16, fontWeight: '900', color: colors.ink },
});
