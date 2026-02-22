import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api';
import theme from '../constants/theme';

const TYPE_LABELS = {
  booking_created: 'New booking',
  booking_accepted: 'Accepted',
  booking_rejected: 'Declined',
  booking_completed: 'Completed',
  booking_cancelled: 'Cancelled',
  booking_reminder: 'Reminder',
  provider_assigned: 'You were assigned',
  emergency_alert: 'Emergency',
  complaint_update: 'Support',
  system: 'System',
  promo: 'Offer',
  sla_breach: 'Update',
  panic_alert: 'Alert',
  risk_suspend: 'Account',
};

const TYPE_ICONS = {
  booking_created: 'calendar',
  booking_accepted: 'checkmark-circle',
  booking_rejected: 'close-circle',
  booking_completed: 'checkmark-done',
  booking_cancelled: 'calendar-outline',
  booking_reminder: 'time',
  provider_assigned: 'person',
  emergency_alert: 'warning',
  complaint_update: 'chatbubble',
  system: 'information-circle',
  promo: 'pricetag',
  sla_breach: 'alert-circle',
  panic_alert: 'warning',
  risk_suspend: 'lock-closed',
};

function NotificationRow({ item, onPress, onMarkRead }) {
  const typeLabel = TYPE_LABELS[item.type] || item.type || 'Notification';
  const iconName = TYPE_ICONS[item.type] || 'notifications';
  const isUnread = !item.read;

  const handlePress = () => {
    if (isUnread) onMarkRead(item._id);
    onPress(item);
  };

  return (
    <TouchableOpacity
      style={[styles.row, isUnread && styles.rowUnread]}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      <View style={[styles.iconWrap, isUnread && styles.iconWrapUnread]}>
        <Ionicons name={iconName} size={22} color={isUnread ? theme.primary : theme.textMuted} />
      </View>
      <View style={styles.body}>
        <Text style={[styles.title, isUnread && styles.titleUnread]} numberOfLines={1}>
          {item.title}
        </Text>
        {item.body ? (
          <Text style={styles.summary} numberOfLines={2}>
            {item.body}
          </Text>
        ) : null}
        <Text style={styles.meta}>
          {typeLabel} · {formatDate(item.createdAt)}
        </Text>
      </View>
      {isUnread && <View style={styles.unreadDot} />}
    </TouchableOpacity>
  );
}

function formatDate(d) {
  if (!d) return '';
  const date = new Date(d);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
}

export default function NotificationsScreen({ navigation }) {
  const [list, setList] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const { data } = await api.get('/notifications?limit=50');
      setList(data.notifications || []);
      setTotal(data.total || 0);
    } catch (e) {
      setList([]);
      setTotal(0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setList((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
    } catch (_) {}
  };

  const clearAll = async () => {
    try {
      await api.delete('/notifications/clear');
      setList([]);
      setTotal(0);
    } catch (_) {
      setList([]);
      setTotal(0);
    }
  };

  const handlePress = (item) => {
    if (item.data?.bookingId) {
      navigation.goBack();
    }
  };

  if (loading && list.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={styles.loadingText}>Loading notifications…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerCard}>
        <Ionicons name="notifications" size={28} color={theme.primary} />
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Notifications</Text>
          <Text style={styles.headerSub}>
            {total === 0 ? 'No notifications' : total === 1 ? '1 notification' : `${total} notifications`}
          </Text>
        </View>
        {list.length > 0 && (
          <TouchableOpacity style={styles.clearButton} onPress={clearAll} activeOpacity={0.7}>
            <Ionicons name="trash-outline" size={20} color={theme.primary} />
            <Text style={styles.clearButtonText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>
      {list.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="notifications-outline" size={56} color={theme.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>No notifications yet</Text>
          <Text style={styles.emptySub}>
            New booking requests, admin messages and updates will appear here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(n) => n._id}
          renderItem={({ item }) => (
            <NotificationRow item={item} onPress={handlePress} onMarkRead={markRead} />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[theme.primary]} />
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background },
  loadingText: { marginTop: 12, fontSize: theme.fontBody, color: theme.textSecondary },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    borderRadius: theme.radius,
    ...(Platform.OS === 'web' ? {} : theme.shadow),
  },
  headerText: { flex: 1, marginLeft: 14 },
  headerTitle: { fontSize: theme.fontHeadline, fontWeight: '700', color: theme.text },
  headerSub: { fontSize: theme.fontSub, color: theme.textSecondary, marginTop: 2 },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: theme.primaryFaded || 'rgba(13,148,136,0.12)',
  },
  clearButtonText: { fontSize: 14, fontWeight: '600', color: theme.primary },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: theme.surface,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: theme.radiusSm,
    marginTop: 8,
    ...(Platform.OS === 'web' ? {} : { elevation: 1 }),
  },
  rowUnread: { backgroundColor: theme.primaryFaded },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapUnread: { backgroundColor: theme.primaryFaded },
  body: { flex: 1, marginLeft: 12, minWidth: 0 },
  title: { fontSize: theme.fontBody, fontWeight: '600', color: theme.text },
  titleUnread: { fontWeight: '700' },
  summary: { fontSize: theme.fontSub, color: theme.textSecondary, marginTop: 4, lineHeight: 18 },
  meta: { fontSize: theme.fontCaption, color: theme.textMuted, marginTop: 6 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.primary,
    marginLeft: 8,
    marginTop: 8,
  },
  separator: { height: 6 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  emptyIconWrap: { marginBottom: 16 },
  emptyTitle: { fontSize: theme.fontHeadline, fontWeight: '700', color: theme.text, marginBottom: 8 },
  emptySub: { fontSize: theme.fontSub, color: theme.textSecondary, textAlign: 'center', lineHeight: 22 },
});
