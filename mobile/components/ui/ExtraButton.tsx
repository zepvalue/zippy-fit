import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';

/** Opens the Extra camera. Styled as a small pill to sit under the dashboard's top pill. */
export default function ExtraButton() {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Extra"
            onPress={() => router.push('/extra')}
            activeOpacity={0.7}
            style={styles.pill}
        >
            <MaterialCommunityIcons name="camera-outline" size={16} color="#1F2937" />
            <Text style={styles.label}>Extra</Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(255,255,255,0.95)',
        borderRadius: 18,
        paddingHorizontal: 14,
        minHeight: 44,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    label: { fontSize: 12, fontWeight: '800', color: '#1F2937' },
});
