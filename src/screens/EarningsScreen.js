import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import api from '../api';
import theme from '../constants/theme';

export default function EarningsScreen({ navigation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [requesting, setRequesting] = useState(false);

  const loadEarnings = async () => {
    try {
      const [{ data: earnings }, { data: profile }] = await Promise.all([
        api.get('/providers/earnings'),
        api.get('/providers/profile').catch(() => ({ data: null })),
      ]);
      setData({ ...earnings, rating: profile?.rating, totalBookings: profile?.totalBookings });
    } catch (e) {
      setData({ totalEarnings: 0, walletBalance: 0, payouts: [] });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const unsub = navigation.addListener('focus', loadEarnings);
    return unsub;
  }, [navigation]);

  const requestPayout = async () => {
    const amt = Math.round(parseFloat(payoutAmount) || 0);
    if (amt <= 0) {
      Alert.alert('Invalid amount', 'Enter a valid amount.');
      return;
    }
    if (data && amt > data.walletBalance) {
      Alert.alert('Insufficient balance', `Available: ₹${data.walletBalance}`);
      return;
    }
    setRequesting(true);
    try {
      await api.post('/providers/payout-request', { amount: amt });
      setPayoutAmount('');
      Alert.alert('Success', 'Payout request submitted.');
      loadEarnings();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed');
    } finally {
      setRequesting(false);
    }
  };

  if (loading && !data) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  const d = data || {};
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadEarnings(); }} colors={[theme.primary]} />
      }
    >
      <Text style={styles.title}>Earnings</Text>
      <Text style={styles.subtitle}>Wallet, payouts and summary</Text>

      {(d.rating != null || d.totalBookings != null) && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Profile stats</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Rating</Text>
            <Text style={styles.value}>★ {d.rating?.toFixed(1) || '—'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Total jobs</Text>
            <Text style={styles.value}>{d.totalBookings ?? '—'}</Text>
          </View>
        </View>
      )}

      <View style={[styles.card, styles.balanceCard]}>
        <Text style={styles.balanceLabel}>Wallet balance</Text>
        <Text style={styles.balanceValue}>₹{(d.walletBalance || 0).toLocaleString('en-IN')}</Text>
        <Text style={styles.paymentNote}>Paid via Razorpay • Request payout when ready</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Summary</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Total earnings</Text>
          <Text style={styles.value}>₹{(d.totalEarnings || 0).toLocaleString('en-IN')}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Completed visits</Text>
          <Text style={styles.value}>{d.totalCompleted ?? 0}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Today</Text>
          <Text style={styles.value}>₹{(d.todayEarnings || 0).toLocaleString('en-IN')} ({d.todayCount ?? 0})</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>This month</Text>
          <Text style={styles.value}>₹{(d.monthEarnings || 0).toLocaleString('en-IN')} ({d.monthCount ?? 0})</Text>
        </View>
        {d.responseRatePercent != null && (
          <View style={styles.row}>
            <Text style={styles.label}>Response rate</Text>
            <Text style={styles.value}>{d.responseRatePercent}%</Text>
          </View>
        )}
      </View>

      {(d.upcomingCount > 0 || (d.upcomingBookings && d.upcomingBookings.length > 0)) && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Upcoming visits ({d.upcomingCount ?? 0})</Text>
          {(d.upcomingBookings || []).slice(0, 5).map((b) => (
            <View key={b._id} style={styles.payoutRow}>
              <Text style={styles.payoutAmount}>{b.userId?.name || 'Patient'}</Text>
              <Text style={styles.payoutDate}>{b.date ? new Date(b.date).toLocaleDateString() : ''} {b.time || ''}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Request payout</Text>
        <TextInput
          style={styles.input}
          placeholder="Amount (₹)"
          keyboardType="numeric"
          value={payoutAmount}
          onChangeText={setPayoutAmount}
          placeholderTextColor="#94a3b8"
        />
        <TouchableOpacity
          activeOpacity={theme.activeOpacity}
          style={[styles.btn, requesting && styles.btnDisabled]}
          onPress={requestPayout}
          disabled={requesting}
        >
          {requesting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnText}>Submit request</Text>}
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Recent payouts</Text>
        {(d.payouts || []).length === 0 ? (
          <Text style={styles.muted}>No payouts yet</Text>
        ) : (
          (d.payouts || []).slice(0, 10).map((p) => (
            <View key={p._id} style={styles.payoutRow}>
              <Text style={styles.payoutAmount}>₹{p.amount?.toLocaleString('en-IN')}</Text>
              <Text style={[styles.payoutStatus, { color: p.status === 'paid' ? '#059669' : p.status === 'failed' ? '#dc2626' : '#f59e0b' }]}>{p.status}</Text>
              <Text style={styles.payoutDate}>{new Date(p.createdAt).toLocaleDateString()}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingBottom: 44 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: theme.fontTitle, fontWeight: theme.fontWeightBold, color: theme.text, marginBottom: 8 },
  subtitle: { fontSize: theme.fontSub, color: theme.textSecondary, marginBottom: 20 },
  card: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius,
    padding: 20,
    marginBottom: 14,
    ...theme.shadow,
  },
  balanceCard: { alignItems: 'center', padding: 28 },
  balanceLabel: { fontSize: theme.fontSub, color: theme.textSecondary },
  balanceValue: { fontSize: 32, fontWeight: theme.fontWeightBold, color: theme.primary, marginTop: 8 },
  paymentNote: { fontSize: theme.fontCaption, color: theme.textMuted, marginTop: 10 },
  cardTitle: { fontSize: theme.fontHeadline, fontWeight: theme.fontWeightSemi, color: theme.text, marginBottom: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  label: { fontSize: theme.fontSub, color: theme.textSecondary },
  value: { fontSize: theme.fontSub, fontWeight: theme.fontWeightSemi, color: theme.text },
  input: { borderWidth: 1, borderColor: theme.border, borderRadius: theme.radiusSm, padding: 16, marginBottom: 14, fontSize: theme.fontBody },
  btn: { backgroundColor: theme.primary, paddingVertical: 16, borderRadius: theme.radiusSm, alignItems: 'center', minHeight: theme.touchTargetMinHeight, justifyContent: 'center' },
  btnDisabled: { opacity: 0.7 },
  btnText: { color: '#fff', fontWeight: theme.fontWeightSemi, fontSize: theme.fontBody },
  muted: { fontSize: theme.fontSub, color: theme.textMuted },
  payoutRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.borderLight },
  payoutAmount: { fontWeight: theme.fontWeightSemi, color: theme.text },
  payoutStatus: { fontSize: theme.fontCaption, textTransform: 'capitalize' },
  payoutDate: { fontSize: theme.fontCaption, color: theme.textSecondary },
});
