import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { Image } from 'expo-image';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

export type MascotStatus = 'SAFE' | 'AT_RISK' | 'SLEEPING';
type Mood = 'happy' | 'worried' | 'sleepy' | 'celebrate' | 'tap';

export const CELEBRATE_MS = 3042;
export const TAP_MS = 2042;

const MOOD_FOR_STATUS: Record<MascotStatus, Mood> = {
    SAFE: 'happy',
    AT_RISK: 'worried',
    SLEEPING: 'sleepy',
};

const LABEL: Record<Mood, string> = {
    happy: 'Zippy is happy',
    worried: 'Zippy is worried',
    sleepy: 'Zippy is sleepy',
    celebrate: 'Zippy is celebrating',
    tap: 'Zippy is waving',
};

const SOURCE: Record<Mood, ImageSourcePropType> = {
    happy: require('../../assets/mascot/zippy_happy.webp'),
    worried: require('../../assets/mascot/zippy_worried.webp'),
    sleepy: require('../../assets/mascot/zippy_sleepy.webp'),
    celebrate: require('../../assets/mascot/zippy_celebrate.webp'),
    tap: require('../../assets/mascot/zippy_tap.webp'),
};

const CONFETTI_COLORS = ['#58CC02', '#FFC800', '#1CB0F6', '#FF4B4B', '#CE82FF', '#FF9600'];

type MascotProps = {
    status: MascotStatus;
    completed: boolean;
    size?: number;
};

export default function Mascot({ status, completed, size = 100 }: MascotProps) {
    const [oneShot, setOneShot] = useState<{ mood: 'celebrate' | 'tap'; id: number } | null>(null);
    const wasCompleted = useRef(completed);
    const shotId = useRef(0);

    const play = (mood: 'celebrate' | 'tap') => {
        shotId.current += 1;
        setOneShot({ mood, id: shotId.current });
    };

    useEffect(() => {
        const justCompleted = completed && !wasCompleted.current;
        wasCompleted.current = completed;
        if (justCompleted) play('celebrate');
    }, [completed]);

    useEffect(() => {
        if (!oneShot) return;
        const timer = setTimeout(() => setOneShot(null), oneShot.mood === 'celebrate' ? CELEBRATE_MS : TAP_MS);
        return () => clearTimeout(timer);
    }, [oneShot]);

    const mood: Mood = oneShot?.mood ?? MOOD_FOR_STATUS[status];
    const onPress = () => {
        if (oneShot?.mood !== 'celebrate') play('tap');
    };

    return (
        <Pressable
            accessibilityRole="imagebutton"
            accessibilityLabel={LABEL[mood]}
            onPress={onPress}
            style={{ width: size, height: size }}
        >
            {mood === 'celebrate' && <Confetti key={oneShot?.id} size={size} />}
            <Image
                key={oneShot ? `${oneShot.mood}-${oneShot.id}` : mood}
                source={SOURCE[mood]}
                style={styles.fill}
                contentFit="contain"
            />
        </Pressable>
    );
}

function Confetti({ size }: { size: number }) {
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {CONFETTI_COLORS.flatMap((color, i) => [0, 1].map((j) => {
                const angle = ((i * 2 + j) / (CONFETTI_COLORS.length * 2)) * Math.PI * 2;
                return <ConfettiPiece key={`${i}-${j}`} color={color} dx={Math.cos(angle) * size * 0.8} dy={Math.sin(angle) * size * 0.8 - size * 0.3} size={size} />;
            }))}
        </View>
    );
}

function ConfettiPiece({ color, dx, dy, size }: { color: string; dx: number; dy: number; size: number }) {
    const t = useSharedValue(0);

    useEffect(() => {
        t.value = withTiming(1, { duration: CELEBRATE_MS * 0.8, easing: Easing.out(Easing.cubic) });
    }, [t]);

    const style = useAnimatedStyle(() => ({
        opacity: 1 - t.value,
        transform: [
            { translateX: dx * t.value },
            { translateY: dy * t.value + size * 0.4 * t.value * t.value },
            { rotate: `${t.value * 540}deg` },
        ],
    }));

    return <Animated.View style={[styles.confetti, { backgroundColor: color, left: size / 2 - 4, top: size / 2 - 4 }, style]} />;
}

const styles = StyleSheet.create({
    fill: {
        width: '100%',
        height: '100%',
    },
    confetti: {
        position: 'absolute',
        width: 8,
        height: 8,
        borderRadius: 2,
    },
});
