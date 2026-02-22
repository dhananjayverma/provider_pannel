import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import theme from '../constants/theme';

export default function BlockedScreen() {
  const { logout } = useAuth();

  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name="lock-closed" size={64} color={theme.error || '#dc2626'} />
      </View>
      <Text style={styles.title}>Account deactivated</Text>
      <Text style={styles.message}>
        Your provider account has been suspended or deactivated. You cannot receive bookings or access the dashboard.
      </Text>
      <Text style={styles.hint}>Contact support if you believe this is an error.</Text>
      <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.button} onPress={logout}>
        <Text style={styles.buttonText}>Log out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background, padding: 32 },
  iconWrap: { marginBottom: 24 },
  title: { fontSize: theme.fontTitleSm, fontWeight: theme.fontWeightBold, color: theme.text, marginBottom: 12, textAlign: 'center' },
  message: { fontSize: theme.fontBody, color: theme.textSecondary, textAlign: 'center', lineHeight: 24, marginBottom: 12, paddingHorizontal: 16 },
  hint: { fontSize: theme.fontSub, color: theme.textMuted, textAlign: 'center', marginBottom: 32 },
  button: { backgroundColor: theme.primary, paddingVertical: 16, paddingHorizontal: 40, borderRadius: theme.radiusSm, minHeight: theme.touchTargetMinHeight, justifyContent: 'center' },
  buttonText: { color: '#fff', fontWeight: theme.fontWeightSemi, fontSize: theme.fontBody },
});
