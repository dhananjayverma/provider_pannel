import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api';
import { getCurrentPosition, sendLocationToBackend } from '../utils/location';
import theme from '../constants/theme';

const STATUS_COLORS = {
  pending: '#f59e0b',
  requested: '#f59e0b',
  broadcasting: '#f59e0b',
  matched: '#0ea5e9',
  accepted: '#0ea5e9',
  en_route: '#8b5cf6',
  in_progress: '#8b5cf6',
  completed: '#22c55e',
  closed: '#22c55e',
  rejected: '#ef4444',
  cancelled: '#ef4444',
  expired: '#64748b',
};

const SERVICE_NAMES = { doctor: 'Doctor', nurse: 'Nurse', compounder: 'Compounder', massage_therapist: 'Massager', physiotherapist: 'Therapist', ambulance: 'Ambulance' };

function BookingCard({ b, onAccept, onReject, onStatus, onMarkArrived, onComplete, onCancel, onNoShow, actionId }) {
  const formatDate = (d) => (!d ? '-' : new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }));

  const openDirections = (loc) => {
    if (!loc || (loc.lat == null && loc.lng == null)) return;
    const lat = loc.lat;
    const lng = loc.lng;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    Linking.openURL(url).catch(() => Alert.alert('Error', 'Could not open maps'));
  };

  const callCustomer = () => {
    const mobile = b.userId?.mobile;
    if (!mobile) return Alert.alert('Not available', 'Customer contact not available');
    const tel = String(mobile).replace(/\D/g, '');
    if (tel.length < 10) return;
    Linking.openURL(`tel:${tel}`).catch(() => Alert.alert('Error', 'Could not open dialer'));
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.service}>{SERVICE_NAMES[b.serviceType]}</Text>
        <View style={[styles.badge, { backgroundColor: STATUS_COLORS[b.status] || '#64748b' }]}>
          <Text style={styles.badgeText}>{b.status}</Text>
        </View>
      </View>
      <Text style={styles.date}>
        📅 {formatDate(b.date)} at {b.time}
      </Text>
      <View style={styles.patientRow}>
        <Text style={styles.patient}>
          👤 {b.userId?.name} • {b.userId?.mobile}
        </Text>
        {b.userId?.mobile && ['accepted', 'en_route', 'in_progress'].includes(b.status) && (
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.callCustomerBtn} onPress={callCustomer}>
            <Ionicons name="call" size={18} color="#fff" />
            <Text style={styles.callCustomerBtnText}> Call</Text>
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.locRow}>
        <Text style={styles.loc}>
          📍 {b.location?.village || b.location?.district || b.location?.address}{' '}
          {b.location?.pincode ? `- ${b.location.pincode}` : ''}
        </Text>
        {(b.location?.lat != null && b.location?.lng != null) && (
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.directionsBtn} onPress={() => openDirections(b.location)}>
            <Ionicons name="navigate" size={18} color="#fff" />
            <Text style={styles.directionsBtnText}> Directions</Text>
          </TouchableOpacity>
        )}
      </View>
      {(b.amount > 0 || b.paymentStatus) && (
        <Text style={styles.amountRow}>
          ₹{Number(b.amount || 0).toLocaleString('en-IN')}
          {b.paymentStatus === 'paid' && <Text style={styles.paidBadge}> • Paid</Text>}
          {b.paymentStatus === 'pending' && b.amount > 0 && <Text style={styles.pendingBadge}> • Pending</Text>}
        </Text>
      )}
      {b.notes ? <Text style={styles.notes}>Note: {b.notes}</Text> : null}

      {['pending', 'requested', 'broadcasting'].includes(b.status) && (
        <View style={styles.actions}>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnAccept]} onPress={() => onAccept(b._id)} disabled={actionId === b._id}>
            {actionId === b._id ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnText}>Accept</Text>}
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnReject]} onPress={() => onReject(b)} disabled={actionId === b._id}>
            <Text style={styles.btnText}>Reject</Text>
          </TouchableOpacity>
        </View>
      )}
      {b.status === 'accepted' && (
        <View style={styles.actions}>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnArrived]} onPress={() => onMarkArrived(b._id)} disabled={actionId === b._id}>
            {actionId === b._id ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnText}>Mark arrived</Text>}
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnSecondary]} onPress={() => onStatus(b._id, 'en_route')} disabled={actionId === b._id}>
            <Text style={styles.btnText}>En route</Text>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnSecondary]} onPress={() => onStatus(b._id, 'in_progress')} disabled={actionId === b._id}>
            <Text style={styles.btnText}>In progress</Text>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnComplete]} onPress={() => onComplete(b)} disabled={actionId === b._id}>
            <Text style={styles.btnText}>Complete</Text>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnCancel]} onPress={() => onCancel(b)} disabled={actionId === b._id}>
            <Text style={styles.btnText}>Cancel visit</Text>
          </TouchableOpacity>
        </View>
      )}
      {(b.status === 'en_route' || b.status === 'in_progress') && (
        <View style={styles.actions}>
          {b.status === 'en_route' && (
            <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnArrived]} onPress={() => onMarkArrived(b._id)} disabled={actionId === b._id}>
              {actionId === b._id ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnText}>Mark arrived</Text>}
            </TouchableOpacity>
          )}
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnSecondary]} onPress={() => onStatus(b._id, b.status === 'en_route' ? 'in_progress' : 'en_route')} disabled={actionId === b._id}>
            <Text style={styles.btnText}>{b.status === 'en_route' ? 'In progress' : 'En route'}</Text>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnComplete]} onPress={() => onComplete(b)} disabled={actionId === b._id}>
            <Text style={styles.btnText}>Complete</Text>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnNoShow]} onPress={() => onNoShow(b)} disabled={actionId === b._id}>
            <Text style={styles.btnText}>Customer no-show</Text>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnCancel]} onPress={() => onCancel(b)} disabled={actionId === b._id}>
            <Text style={styles.btnText}>Cancel visit</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export default function BookingsScreen({ navigation }) {
  const [myBookings, setMyBookings] = useState([]);
  const [newRequests, setNewRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [completeModal, setCompleteModal] = useState({ open: false, booking: null, visitNotes: '', prescriptionUrl: '' });
  const [rejectModal, setRejectModal] = useState({ open: false, bookingId: null, reason: '' });
  const [cancelModal, setCancelModal] = useState({ open: false, booking: null, reason: '' });

  const loadBookings = async () => {
    try {
      sendLocationToBackend(api);
      const [myRes, pendingRes] = await Promise.all([api.get('/bookings/provider'), api.get('/bookings/provider/pending')]);
      setMyBookings(myRes.data || []);
      setNewRequests(pendingRes.data || []);
    } catch (e) {
      setMyBookings([]);
      setNewRequests([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const unsub = navigation.addListener('focus', loadBookings);
    return unsub;
  }, [navigation]);

  const updateStatus = async (id, status, extra = {}) => {
    setActionId(id);
    try {
      await api.patch(`/bookings/${id}/status`, { status, ...extra });
      setCompleteModal((m) => ({ ...m, open: false, booking: null, visitNotes: '', prescriptionUrl: '' }));
      await loadBookings();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed');
    } finally {
      setActionId(null);
    }
  };

  const acceptRequest = async (id) => {
    setActionId(id);
    try {
      const pos = await getCurrentPosition();
      await api.patch(`/bookings/${id}/status`, {
        status: 'accepted',
        ...(pos && { lat: pos.lat, lng: pos.lng }),
      });
      setCompleteModal((m) => ({ ...m, open: false, booking: null, visitNotes: '', prescriptionUrl: '' }));
      await loadBookings();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to accept. Enable location if required.');
    } finally {
      setActionId(null);
    }
  };

  const openRejectModal = (booking) => {
    setRejectModal({ open: true, bookingId: booking?._id || null, reason: '' });
  };

  const submitReject = async () => {
    const { bookingId, reason } = rejectModal;
    if (!bookingId) return;
    setActionId(bookingId);
    try {
      await api.patch(`/bookings/${bookingId}/status`, { status: 'rejected', reason: reason || undefined });
      setRejectModal({ open: false, bookingId: null, reason: '' });
      await loadBookings();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to reject');
    } finally {
      setActionId(null);
    }
  };

  const openCancelModal = (booking) => {
    setCancelModal({ open: true, booking, reason: '' });
  };

  const submitCancel = async () => {
    const { booking, reason } = cancelModal;
    if (!booking) return;
    setActionId(booking._id);
    try {
      await api.patch(`/bookings/${booking._id}/status`, {
        status: 'cancelled',
        cancellationReason: reason || undefined,
      });
      setCancelModal({ open: false, booking: null, reason: '' });
      await loadBookings();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to cancel');
    } finally {
      setActionId(null);
    }
  };

  const markNoShow = async (booking) => {
    if (!booking) return;
    Alert.alert(
      'Customer no-show',
      'Mark this booking as customer not available? It will be cancelled and not reassigned to another provider.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, no-show',
          onPress: async () => {
            setActionId(booking._id);
            try {
              await api.patch(`/bookings/${booking._id}/status`, {
                status: 'cancelled',
                cancellationReason: 'Customer no-show',
              });
              await loadBookings();
            } catch (err) {
              Alert.alert('Error', err.response?.data?.message || 'Failed');
            } finally {
              setActionId(null);
            }
          },
        },
      ]
    );
  };

  const markArrivedRequest = async (id) => {
    setActionId(id);
    try {
      const pos = await getCurrentPosition();
      await api.patch(`/bookings/${id}/arrived`, pos || {});
      await loadBookings();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed');
    } finally {
      setActionId(null);
    }
  };

  const submitComplete = async () => {
    const { booking, visitNotes, prescriptionUrl } = completeModal;
    if (!booking) return;
    setActionId(booking._id);
    try {
      const pos = await getCurrentPosition();
      await api.patch(`/bookings/${booking._id}/status`, {
        status: 'completed',
        visitNotes,
        prescriptionUrl,
        ...(pos && { lat: pos.lat, lng: pos.lng }),
      });
      setCompleteModal({ open: false, booking: null, visitNotes: '', prescriptionUrl: '' });
      await loadBookings();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed. Enable location to mark completed.');
    } finally {
      setActionId(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadBookings(); }} colors={[theme.primary]} />}
    >
      <Text style={styles.title}>Bookings</Text>
      <Text style={styles.subtitle}>Accept requests and manage your visits</Text>

      {newRequests.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionBadge}>
              <Ionicons name="notifications" size={16} color="#fff" />
              <Text style={styles.sectionBadgeText}>New requests</Text>
            </View>
          </View>
          {newRequests.map((b) => (
            <BookingCard
              key={b._id}
              b={b}
              onAccept={acceptRequest}
              onReject={openRejectModal}
              onStatus={updateStatus}
              onMarkArrived={markArrivedRequest}
              onComplete={(booking) => setCompleteModal({ open: true, booking, visitNotes: '', prescriptionUrl: '' })}
              onCancel={openCancelModal}
              onNoShow={markNoShow}
              actionId={actionId}
            />
          ))}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>My bookings</Text>
          </View>
        </>
      )}

      {myBookings.length === 0 && newRequests.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="calendar-outline" size={48} color={theme.textMuted} />
          </View>
          <Text style={styles.emptyText}>No bookings yet</Text>
          <Text style={styles.emptySub}>Go online in Availability to receive new requests</Text>
        </View>
      ) : (
        myBookings.map((b) => (
          <BookingCard
            key={b._id}
            b={b}
            onAccept={acceptRequest}
            onReject={openRejectModal}
            onStatus={updateStatus}
            onMarkArrived={markArrivedRequest}
            onComplete={(booking) => setCompleteModal({ open: true, booking, visitNotes: '', prescriptionUrl: '' })}
            onCancel={openCancelModal}
            onNoShow={markNoShow}
            actionId={actionId}
          />
        ))
      )}

      <Modal visible={completeModal.open} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Complete visit</Text>
            <TextInput
              style={styles.input}
              placeholder="Visit notes (optional)"
              multiline
              value={completeModal.visitNotes}
              onChangeText={(t) => setCompleteModal((m) => ({ ...m, visitNotes: t }))}
              placeholderTextColor="#94a3b8"
            />
            <TextInput
              style={styles.input}
              placeholder="Prescription URL (optional)"
              value={completeModal.prescriptionUrl}
              onChangeText={(t) => setCompleteModal((m) => ({ ...m, prescriptionUrl: t }))}
              placeholderTextColor="#94a3b8"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnReject]} onPress={() => setCompleteModal({ open: false, booking: null, visitNotes: '', prescriptionUrl: '' })}>
                <Text style={styles.btnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnComplete]} onPress={submitComplete} disabled={actionId === completeModal.booking?._id}>
                {actionId === completeModal.booking?._id ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnText}>Mark completed</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={rejectModal.open} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Reject request</Text>
            <Text style={styles.modalLabel}>Reason (optional – customer may see this)</Text>
            <TextInput
              style={[styles.input, { minHeight: 60 }]}
              placeholder="e.g. Too far, not available at that time"
              multiline
              value={rejectModal.reason}
              onChangeText={(t) => setRejectModal((m) => ({ ...m, reason: t }))}
              placeholderTextColor="#94a3b8"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnSecondary]} onPress={() => setRejectModal({ open: false, bookingId: null, reason: '' })}>
                <Text style={styles.btnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnReject]} onPress={submitReject} disabled={actionId === rejectModal.bookingId}>
                {actionId === rejectModal.bookingId ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnText}>Reject</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={cancelModal.open} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Cancel your visit</Text>
            <Text style={styles.modalLabel}>Reason (optional). Booking will be offered to another provider.</Text>
            <TextInput
              style={[styles.input, { minHeight: 60 }]}
              placeholder="e.g. Emergency, unwell, schedule change"
              multiline
              value={cancelModal.reason}
              onChangeText={(t) => setCancelModal((m) => ({ ...m, reason: t }))}
              placeholderTextColor="#94a3b8"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnSecondary]} onPress={() => setCancelModal({ open: false, booking: null, reason: '' })}>
                <Text style={styles.btnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.btn, styles.btnReject]} onPress={submitCancel} disabled={actionId === cancelModal.booking?._id}>
                {actionId === cancelModal.booking?._id ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnText}>Cancel visit</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background || theme.backgroundAlt },
  content: { padding: 20, paddingBottom: 44 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: theme.text, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, color: theme.textSecondary, marginTop: 4, marginBottom: 20 },
  sectionHeader: { marginBottom: 14, marginTop: 4 },
  sectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: theme.primary,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 8,
  },
  sectionBadgeText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: theme.text },
  card: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
    ...theme.shadowMd,
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 4,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  service: { fontSize: 18, fontWeight: '700', color: theme.text },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  date: { fontSize: 14, color: theme.textSecondary, marginTop: 4 },
  patientRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, flexWrap: 'wrap', gap: 8 },
  patient: { fontSize: 14, color: theme.textSecondary, flex: 1 },
  callCustomerBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.success, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12 },
  callCustomerBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  locRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, flexWrap: 'wrap', gap: 8 },
  loc: { fontSize: 14, color: theme.textSecondary, flex: 1 },
  directionsBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.info || '#0ea5e9', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12 },
  directionsBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  amountRow: { fontSize: 15, color: theme.text, marginTop: 6, fontWeight: '700' },
  paidBadge: { color: theme.success, fontSize: 13, fontWeight: '600' },
  pendingBadge: { color: theme.warning, fontSize: 13 },
  notes: { fontSize: 13, color: theme.textMuted, marginTop: 6, fontStyle: 'italic' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  btn: { padding: 12, borderRadius: theme.radiusSm, alignItems: 'center', minWidth: 88, minHeight: 44 },
  btnAccept: { backgroundColor: theme.success },
  btnArrived: { backgroundColor: '#0891b2' },
  btnReject: { backgroundColor: theme.error },
  btnComplete: { backgroundColor: theme.primary },
  btnSecondary: { backgroundColor: '#7c3aed' },
  btnCancel: { backgroundColor: theme.textMuted },
  btnNoShow: { backgroundColor: '#b45309' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  modalLabel: { fontSize: 13, color: theme.textSecondary, marginBottom: 10 },
  empty: { alignItems: 'center', paddingVertical: 56 },
  emptyIconWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: theme.primaryFaded || 'rgba(5,150,105,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyText: { fontSize: 18, color: theme.text, fontWeight: '600' },
  emptySub: { fontSize: 15, color: theme.textSecondary, marginTop: 8, textAlign: 'center', paddingHorizontal: 24 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 24 },
  modalBox: { backgroundColor: theme.surface, borderRadius: 20, padding: 24 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: theme.text, marginBottom: 14 },
  input: { borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 14, marginBottom: 14, fontSize: 15 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 16 },
});
