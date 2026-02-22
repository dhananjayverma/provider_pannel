import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';
import { useAuth } from '../context/AuthContext';
import theme from '../constants/theme';

const MENU_ITEMS = [
  { name: 'Bookings', icon: '📋', screen: 'Bookings' },
  { name: 'Earnings', icon: '💰', screen: 'Earnings' },
  { name: 'Availability', icon: '📅', screen: 'Availability' },
  { name: 'Profile', icon: '👤', screen: 'Profile' },
  { name: 'Notifications', icon: '🔔', screen: 'Notifications', stackScreen: true },
];

const ROLE_LABELS = { doctor: 'Doctor', nurse: 'Nurse', compounder: 'Compounder', massage_therapist: 'Massager', physiotherapist: 'Therapist', ambulance: 'Ambulance', provider: 'Provider' };

export default function DrawerContent(props) {
  const { user, logout, providerStatus } = useAuth();
  const roleLabel = ROLE_LABELS[user?.role] || user?.role || 'Provider';

  return (
    <DrawerContentScrollView {...props} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.logo}>
          <Text style={styles.logoIcon}>🩺</Text>
        </View>
        <Text style={styles.appName}>Provider App</Text>
        <Text style={styles.userName}>{user?.name || 'Provider'}</Text>
        <Text style={styles.roleLabel}>{roleLabel}</Text>
        {providerStatus === 'pending' && (
          <View style={styles.pendingBanner}>
            <Text style={styles.pendingText}>⏳ Pending approval – complete profile & wait for admin verification</Text>
          </View>
        )}
      </View>

      <View style={styles.menu}>
        {MENU_ITEMS.map((item) => (
          <TouchableOpacity
            key={item.screen}
            style={styles.menuItem}
            activeOpacity={theme.activeOpacity}
            onPress={() => {
              props.navigation.closeDrawer();
              if (item.stackScreen) {
                props.navigation.navigate('Main', { screen: 'Notifications' });
              } else {
                props.navigation.navigate('Main', { screen: 'MainTabs', params: { screen: item.screen } });
              }
            }}
          >
            <Text style={styles.menuIcon}>{item.icon}</Text>
            <Text style={styles.menuText}>{item.name}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.footer}>
        <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.panicBtn} onPress={() => {
          props.navigation.closeDrawer();
          props.navigation.navigate('Main', { screen: 'Bookings' });
        }}>
          <Text style={styles.panicBtnText}>🆘 Panic</Text>
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </DrawerContentScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.surface },
  header: {
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
    alignItems: 'center',
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoIcon: { fontSize: 32 },
  appName: { fontSize: 18, fontWeight: '700', color: theme.text },
  userName: { fontSize: 14, color: theme.textSecondary, marginTop: 4 },
  roleLabel: { fontSize: 12, color: theme.primary, fontWeight: '600', marginTop: 2, textTransform: 'capitalize' },
  pendingBanner: { marginTop: 12, padding: 10, backgroundColor: theme.warning ? `${theme.warning}22` : '#fef3c7', borderRadius: 8 },
  pendingText: { fontSize: 12, color: theme.text, textAlign: 'center' },
  menu: { paddingVertical: 16, paddingHorizontal: 12 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: theme.radiusSm,
    marginBottom: 6,
    minHeight: theme.touchTargetMinHeight,
  },
  menuIcon: { fontSize: 22, marginRight: 16 },
  menuText: { fontSize: theme.fontBody, color: theme.text, fontWeight: theme.fontWeightMed },
  footer: {
    marginTop: 'auto',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  panicBtn: {
    backgroundColor: theme.error,
    paddingVertical: 16,
    borderRadius: theme.radiusSm,
    alignItems: 'center',
    marginBottom: 12,
    minHeight: theme.touchTargetMinHeight,
    justifyContent: 'center',
  },
  panicBtnText: { color: '#fff', fontWeight: theme.fontWeightBold, fontSize: theme.fontBody },
  logoutBtn: {
    paddingVertical: 16,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  logoutText: { color: theme.textSecondary, fontSize: theme.fontBody },
});
