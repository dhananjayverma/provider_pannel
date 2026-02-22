import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import theme from '../constants/theme';

// Only use icon names that exist in Ionicons (no "ambulance" – use "car" or "medkit")
const ROLE_ICONS = {
  doctor: 'medical',
  nurse: 'fitness',
  compounder: 'flask',
  massage_therapist: 'body',
  physiotherapist: 'barbell',
  ambulance: 'car',
};

const ROLES = [
  { id: 'doctor', label: 'Doctor', desc: 'Clinic appointments, token system' },
  { id: 'nurse', label: 'Nurse', desc: 'Home visit / facility care' },
  { id: 'compounder', label: 'Compounder', desc: 'Medicine & basic care' },
  { id: 'massage_therapist', label: 'Massager', desc: 'Massage & wellness' },
  { id: 'physiotherapist', label: 'Therapist', desc: 'Physiotherapy & rehab' },
  { id: 'ambulance', label: 'Ambulance', desc: 'Emergency transport' },
];

export default function RoleSelectionScreen() {
  const { selectProviderRole } = useAuth();
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const onSelect = async (roleId) => {
    setSelectedId(roleId);
    setLoading(true);
    try {
      await selectProviderRole(roleId);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to set role';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
      setSelectedId(null);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Who are you?</Text>
        <Text style={styles.subtitle}>Select your provider type (cannot be changed later without admin)</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {ROLES.map((r) => (
          <TouchableOpacity
            key={r.id}
            style={styles.card}
            onPress={() => onSelect(r.id)}
            disabled={loading}
            activeOpacity={theme.activeOpacity}
          >
            <View style={styles.cardIcon}>
              <Ionicons name={ROLE_ICONS[r.id] || 'person'} size={28} color={theme.primary} />
            </View>
            <View style={styles.cardBody}>
              <Text style={styles.cardLabel}>{r.label}</Text>
              <Text style={styles.cardDesc}>{r.desc}</Text>
            </View>
            {selectedId === r.id ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <Ionicons name="chevron-forward" size={22} color={theme.textSecondary} />
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background || '#f0fdf4' },
  header: { paddingHorizontal: 24, paddingTop: 48, paddingBottom: 20 },
  title: { fontSize: 26, fontWeight: '800', color: theme.text, marginBottom: 8 },
  subtitle: { fontSize: 14, color: theme.textSecondary, lineHeight: 20 },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 40 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: theme.radiusSm,
    padding: 20,
    marginBottom: 14,
    minHeight: theme.touchTargetMinHeight ? 72 : undefined,
    ...theme.shadow,
  },
  cardIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: theme.primaryFaded, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  cardBody: { flex: 1 },
  cardLabel: { fontSize: theme.fontHeadline, fontWeight: theme.fontWeightBold, color: theme.text },
  cardDesc: { fontSize: theme.fontCaption, color: theme.textSecondary, marginTop: 4, lineHeight: 18 },
});
