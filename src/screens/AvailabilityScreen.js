import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import api from '../api';
import { getCurrentPosition } from '../utils/location';
import theme from '../constants/theme';

export default function AvailabilityScreen({ navigation }) {
  const [online, setOnline] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const [autoAccept, setAutoAccept] = useState(false);
  const [blockedDates, setBlockedDates] = useState([]);
  const [newDateInput, setNewDateInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [serviceType, setServiceType] = useState('');
  const [providerId, setProviderId] = useState(null);
  const [doctorSlots, setDoctorSlots] = useState([]);
  const [slotDate, setSlotDate] = useState('');
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('17:00');
  const [slotMaxTokens, setSlotMaxTokens] = useState('10');
  const [slotDuration, setSlotDuration] = useState('15');
  const [creatingSlot, setCreatingSlot] = useState(false);
  const [heatmapZones, setHeatmapZones] = useState([]);

  const loadProfile = async () => {
    try {
      const { data } = await api.get('/providers/profile');
      setOnline(!!data.online);
      setEmergency(!!data.emergencyAvailability);
      setAutoAccept(!!data.autoAccept);
      setServiceType(data.serviceType || '');
      setProviderId(data._id || null);
      setBlockedDates((data.blockedDates || []).map((d) => (typeof d === 'string' ? d : d?.toISOString?.()?.slice(0, 10) || '')).filter(Boolean));
    } catch (e) {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const unsub = navigation.addListener('focus', loadProfile);
    return unsub;
  }, [navigation]);

  const updateAvailability = async (updates) => {
    setSaving(true);
    if (updates.online !== undefined) setOnline(updates.online);
    if (updates.emergencyAvailability !== undefined) setEmergency(updates.emergencyAvailability);
    if (updates.blockedDates !== undefined) setBlockedDates(updates.blockedDates.map((d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10))));
    try {
      await api.patch('/providers/availability', updates);
      if (updates.online === true) {
        const pos = await getCurrentPosition();
        if (pos) await api.patch('/providers/location', { lat: pos.lat, lng: pos.lng }).catch(() => {});
      }
    } catch (err) {
      if (updates.online !== undefined) setOnline((prev) => !prev);
      if (updates.emergencyAvailability !== undefined) setEmergency((prev) => !prev);
      Alert.alert('Error', err.response?.data?.message || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const toggleOnline = (v) => updateAvailability({ online: v });
  const toggleEmergency = (v) => updateAvailability({ emergencyAvailability: v });

  const addBlockedDate = () => {
    const raw = newDateInput.trim();
    if (!raw) return;
    const d = raw.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      Alert.alert('Invalid date', 'Use YYYY-MM-DD format');
      return;
    }
    if (blockedDates.includes(d)) {
      setNewDateInput('');
      return;
    }
    const next = [...blockedDates, d].sort();
    updateAvailability({ blockedDates: next });
    setNewDateInput('');
  };

  const removeBlockedDate = (dateStr) => {
    const next = blockedDates.filter((d) => d !== dateStr);
    updateAvailability({ blockedDates: next });
  };

  const loadDoctorSlots = async () => {
    if (serviceType !== 'doctor' || !providerId) return;
    try {
      const date = slotDate || new Date().toISOString().slice(0, 10);
      const res = await api.get(`/providers/${providerId}/slots?date=${date}`);
      setDoctorSlots(res.data?.slots || []);
    } catch (e) {
      setDoctorSlots([]);
    }
  };

  useEffect(() => {
    if (serviceType === 'doctor') loadDoctorSlots();
  }, [serviceType, slotDate]);

  const loadHeatmap = async () => {
    try {
      const { data } = await api.get('/providers/heatmap?days=30');
      setHeatmapZones(data.zones || []);
    } catch (_) {
      setHeatmapZones([]);
    }
  };

  useEffect(() => {
    loadHeatmap();
  }, []);

  const createDoctorSlot = async () => {
    const date = slotDate || new Date().toISOString().slice(0, 10);
    if (!date || !slotStart || !slotEnd) {
      Alert.alert('Required', 'Date, start time and end time are required.');
      return;
    }
    setCreatingSlot(true);
    try {
      await api.post('/providers/slots', {
        date,
        startTime: slotStart,
        endTime: slotEnd,
        maxTokens: parseInt(slotMaxTokens, 10) || 10,
        durationPerPatientMinutes: parseInt(slotDuration, 10) || 15,
      });
      Alert.alert('Created', 'Slot created.');
      setSlotDate('');
      setSlotStart('09:00');
      setSlotEnd('17:00');
      loadDoctorSlots();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to create slot');
    } finally {
      setCreatingSlot(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadProfile(); }} colors={[theme.primary]} />}
    >
      <Text style={styles.title}>Availability</Text>
      <Text style={styles.subtitle}>Control when you receive booking requests</Text>

      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>Go online</Text>
          <Switch value={online} onValueChange={toggleOnline} disabled={saving} trackColor={{ false: '#cbd5e1', true: theme.primary }} thumbColor="#fff" />
        </View>
        <Text style={styles.hint}>When on, you'll receive new booking requests in your coverage area.</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>Emergency availability</Text>
          <Switch value={emergency} onValueChange={toggleEmergency} disabled={saving} trackColor={{ false: '#cbd5e1', true: '#dc2626' }} thumbColor="#fff" />
        </View>
        <Text style={styles.hint}>Accept emergency priority bookings.</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>Auto-accept mode</Text>
          <Switch
            value={autoAccept}
            onValueChange={async (v) => {
              setAutoAccept(v);
              setSaving(true);
              try {
                await api.patch('/providers/profile', { autoAccept: v });
              } catch (err) {
                setAutoAccept(!v);
                Alert.alert('Error', err.response?.data?.message || 'Failed to update');
              } finally {
                setSaving(false);
              }
            }}
            disabled={saving}
            trackColor={{ false: '#cbd5e1', true: theme.primary }}
            thumbColor="#fff"
          />
        </View>
        <Text style={styles.hint}>When on, compatible bookings may be auto-assigned to you (when online).</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Blocked dates</Text>
        <Text style={styles.hint}>Dates when you won't receive bookings.</Text>
        <View style={styles.dateRow}>
          <TextInput
            style={styles.dateInput}
            placeholder="YYYY-MM-DD"
            value={newDateInput}
            onChangeText={setNewDateInput}
            placeholderTextColor="#94a3b8"
          />
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.addDateBtn} onPress={addBlockedDate} disabled={saving}>
            <Text style={styles.addDateBtnText}>Add</Text>
          </TouchableOpacity>
        </View>
        {blockedDates.length > 0 && (
          <View style={styles.blockedList}>
            {blockedDates.map((d) => (
              <View key={d} style={styles.blockedItem}>
                <Text style={styles.blockedDateText}>{d}</Text>
                <TouchableOpacity activeOpacity={theme.activeOpacity} onPress={() => removeBlockedDate(d)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                  <Text style={styles.removeDateText}>Remove</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      {serviceType === 'doctor' && (
        <View style={styles.card}>
          <Text style={styles.label}>Doctor slots (token system)</Text>
          <Text style={styles.hint}>Create slots for appointment dates. Patients book a token in the slot.</Text>
          <TextInput style={styles.dateInput} placeholder="Date YYYY-MM-DD" value={slotDate} onChangeText={setSlotDate} placeholderTextColor="#94a3b8" />
          <View style={styles.slotRow}>
            <TextInput style={[styles.dateInput, styles.slotTime]} placeholder="Start 09:00" value={slotStart} onChangeText={setSlotStart} placeholderTextColor="#94a3b8" />
            <TextInput style={[styles.dateInput, styles.slotTime]} placeholder="End 17:00" value={slotEnd} onChangeText={setSlotEnd} placeholderTextColor="#94a3b8" />
          </View>
          <View style={styles.slotRow}>
            <TextInput style={[styles.dateInput, styles.slotTime]} placeholder="Max tokens" value={slotMaxTokens} onChangeText={(t) => setSlotMaxTokens(t.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" placeholderTextColor="#94a3b8" />
            <TextInput style={[styles.dateInput, styles.slotTime]} placeholder="Mins/patient" value={slotDuration} onChangeText={(t) => setSlotDuration(t.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" placeholderTextColor="#94a3b8" />
          </View>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.addDateBtn} onPress={createDoctorSlot} disabled={creatingSlot}>
            {creatingSlot ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.addDateBtnText}>Create slot</Text>}
          </TouchableOpacity>
          {doctorSlots.length > 0 && (
            <View style={styles.slotList}>
              <Text style={styles.slotListTitle}>Slots for date</Text>
              {doctorSlots.map((s) => (
                <View key={s._id} style={styles.slotItem}>
                  <Text style={styles.slotItemText}>{s.startTime} – {s.endTime}</Text>
                  <Text style={styles.slotItemMeta}>Available: {s.availableTokens ?? 0} / {s.maxTokens ?? 10}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.label}>High-demand zones (last 30 days)</Text>
        <Text style={styles.hint}>Areas with most bookings for your service type. Consider covering these.</Text>
        {heatmapZones.length === 0 ? (
          <Text style={styles.hint}>No zone data yet.</Text>
        ) : (
          heatmapZones.slice(0, 15).map((z, i) => (
            <View key={i} style={styles.heatmapRow}>
              <Text style={styles.heatmapDistrict}>{typeof z._id === 'object' ? (z._id?.district || z._id?.state || '—') : (z._id || '—')}</Text>
              <Text style={styles.heatmapCount}>{z.count} bookings</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background || theme.backgroundAlt },
  content: { padding: 20, paddingBottom: 44 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: theme.text, marginBottom: 4, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, color: theme.textSecondary, marginBottom: 22 },
  card: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
    ...(theme.shadowMd || theme.shadow),
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  label: { fontSize: 17, fontWeight: '600', color: theme.text },
  hint: { fontSize: 13, color: theme.textSecondary, marginTop: 6 },
  dateRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  dateInput: { flex: 1, borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 14, fontSize: 15 },
  addDateBtn: { backgroundColor: theme.primary, paddingHorizontal: 24, paddingVertical: 16, justifyContent: 'center', borderRadius: theme.radiusSm, minHeight: theme.touchTargetMinHeight },
  addDateBtnText: { color: '#fff', fontWeight: theme.fontWeightSemi, fontSize: theme.fontBody },
  blockedList: { marginTop: 14 },
  blockedItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.borderLight },
  blockedDateText: { fontSize: 14, color: theme.text },
  removeDateText: { fontSize: 13, color: theme.error, fontWeight: '500' },
  slotRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  slotTime: { flex: 1 },
  slotList: { marginTop: 16 },
  slotListTitle: { fontSize: 14, fontWeight: '600', color: theme.text, marginBottom: 8 },
  slotItem: { paddingVertical: 10, paddingHorizontal: 12, backgroundColor: theme.backgroundAlt || '#f1f5f9', borderRadius: 8, marginBottom: 6 },
  slotItemText: { fontSize: 14, fontWeight: '600', color: theme.text },
  slotItemMeta: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  heatmapRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.border },
  heatmapDistrict: { fontSize: 15, color: theme.text, fontWeight: '500' },
  heatmapCount: { fontSize: 14, color: theme.primary, fontWeight: '600' },
});
