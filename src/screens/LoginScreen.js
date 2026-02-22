import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import theme from '../constants/theme';

const MIN_PASSWORD_LENGTH = 6;
const TOAST_DURATION = 3500;

export default function LoginScreen() {
  const auth = useAuth();
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [focused, setFocused] = useState(null);
  const [toast, setToast] = useState(null); // { message, type: 'error' | 'success' }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_DURATION);
    return () => clearTimeout(t);
  }, [toast]);

  const showError = (msg) => setToast({ message: msg, type: 'error' });
  const showSuccess = (msg) => setToast({ message: msg, type: 'success' });

  const handleSubmit = async () => {
    const mob = mobile.trim().replace(/\D/g, '');
    if (mob.length !== 10) {
      showError('Enter valid 10-digit mobile number');
      return;
    }
    if (isRegister) {
      if (!name.trim()) {
        showError('Please enter your name');
        return;
      }
      const pwd = password.trim() || mob.slice(-4);
      if (pwd.length < MIN_PASSWORD_LENGTH) {
        showError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
        return;
      }
    }
    setLoading(true);
    try {
      if (isRegister) {
        await auth.register(name.trim(), mob, password.trim() || mob.slice(-4));
        setIsRegister(false);
        showSuccess('Registered! Please log in.');
      } else {
        await auth.login(mob, password.trim() || mob.slice(-4));
      }
    } catch (err) {
      let msg = err.message || 'Something went wrong';
      if (err.code === 'ECONNABORTED' || err.message === 'Network Error') {
        msg = 'Cannot connect. Check backend URL (e.g. EXPO_PUBLIC_API_URL in .env).';
      } else if (err.response?.data?.message) {
        msg = err.response.data.message;
      }
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      {toast && (
        <View style={[styles.toast, toast.type === 'error' ? styles.toastError : styles.toastSuccess]}>
          <Ionicons name={toast.type === 'error' ? 'alert-circle' : 'checkmark-circle'} size={20} color="#fff" />
          <Text style={styles.toastText}>{toast.message}</Text>
        </View>
      )}
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.logoWrap}>
            <Ionicons name="medkit" size={40} color="#fff" />
          </View>
          <Text style={styles.appName}>Provider</Text>
          <Text style={styles.tagline}>Care at your service</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.tabRow}>
            <TouchableOpacity
              activeOpacity={theme.activeOpacity}
              style={[styles.tab, !isRegister && styles.tabActive]}
              onPress={() => { setIsRegister(false); setPassword(''); }}
            >
              <Ionicons name="log-in-outline" size={20} color={!isRegister ? '#fff' : theme.textSecondary} />
              <Text style={[styles.tabText, !isRegister && styles.tabTextActive]}>Login</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={theme.activeOpacity}
              style={[styles.tab, isRegister && styles.tabActive]}
              onPress={() => { setIsRegister(true); setPassword(''); }}
            >
              <Ionicons name="person-add-outline" size={20} color={isRegister ? '#fff' : theme.textSecondary} />
              <Text style={[styles.tabText, isRegister && styles.tabTextActive]}>Register</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.formTitle}>{isRegister ? 'Create your account' : 'Welcome back'}</Text>

          {isRegister && (
            <View style={[styles.inputWrap, focused === 'name' && styles.inputWrapFocused]}>
              <View style={styles.inputIcon}>
                <Ionicons name="person-outline" size={22} color={focused === 'name' ? theme.primary : theme.textMuted} />
              </View>
              <TextInput
                style={styles.input}
                underlineColorAndroid="transparent"
                placeholder="Full name"
                value={name}
                onChangeText={setName}
                onFocus={() => setFocused('name')}
                onBlur={() => setFocused(null)}
                autoCapitalize="words"
                placeholderTextColor={theme.textSecondary}
              />
            </View>
          )}

          <View style={[styles.inputWrap, focused === 'mobile' && styles.inputWrapFocused]}>
            <View style={styles.inputIcon}>
              <Ionicons name="call-outline" size={22} color={focused === 'mobile' ? theme.primary : theme.textMuted} />
            </View>
            <TextInput
              style={styles.input}
              underlineColorAndroid="transparent"
              placeholder="Mobile number (10 digits)"
              value={mobile}
              onChangeText={(t) => setMobile(t.replace(/\D/g, '').slice(0, 10))}
              onFocus={() => setFocused('mobile')}
              onBlur={() => setFocused(null)}
              keyboardType="phone-pad"
              maxLength={10}
              placeholderTextColor={theme.textSecondary}
            />
          </View>

          <View style={[styles.inputWrap, focused === 'password' && styles.inputWrapFocused]}>
            <View style={styles.inputIcon}>
              <Ionicons name="lock-closed-outline" size={22} color={focused === 'password' ? theme.primary : theme.textMuted} />
            </View>
            <TextInput
              style={styles.input}
              underlineColorAndroid="transparent"
              placeholder={isRegister ? 'Password (min 6 characters)' : 'Password'}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused(null)}
              secureTextEntry
              placeholderTextColor={theme.textSecondary}
            />
          </View>

          <TouchableOpacity
            activeOpacity={theme.activeOpacity}
            style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name={isRegister ? 'person-add' : 'log-in'} size={22} color="#fff" />
                <Text style={styles.primaryBtnText}>{isRegister ? 'Create account' : 'Sign in'}</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.switchBtn} onPress={() => { setIsRegister(!isRegister); setPassword(''); }}>
            <Text style={styles.switchText}>
              {isRegister ? 'Already have an account? ' : "Don't have an account? "}
              <Text style={styles.switchLink}>{isRegister ? 'Login' : 'Register'}</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0fdf4',
  },
  toast: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 56 : 40,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    zIndex: 1000,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  toastError: {
    backgroundColor: '#dc2626',
  },
  toastSuccess: {
    backgroundColor: theme.success || '#059669',
  },
  toastText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: Platform.OS === 'ios' ? 56 : 40,
    paddingBottom: 32,
    paddingHorizontal: 24,
  },
  hero: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoWrap: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    ...theme.shadowMd,
    shadowColor: theme.primary,
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  appName: {
    fontSize: 28,
    fontWeight: '800',
    color: theme.text,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 15,
    color: theme.textSecondary,
    marginTop: 6,
    fontWeight: '500',
  },
  card: {
    backgroundColor: theme.surface,
    borderRadius: 24,
    padding: 24,
    ...theme.shadowMd,
    shadowRadius: 24,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: theme.borderLight,
    borderRadius: 14,
    padding: 4,
    marginBottom: 24,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  tabActive: {
    backgroundColor: theme.primary,
    ...theme.shadow,
    elevation: 2,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  tabTextActive: {
    color: '#fff',
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.text,
    marginBottom: 20,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: theme.border,
    minHeight: 54,
    overflow: 'hidden',
  },
  inputWrapFocused: {
    borderColor: theme.primary,
    borderWidth: 2,
  },
  inputIcon: {
    paddingLeft: 18,
    paddingRight: 14,
  },
  input: {
    flex: 1,
    paddingVertical: 18,
    paddingRight: 20,
    fontSize: 17,
    color: theme.text,
    borderWidth: 0,
    backgroundColor: 'transparent',
    outlineStyle: 'none',
    outlineWidth: 0,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primary,
    borderRadius: 14,
    paddingVertical: 18,
    marginTop: 8,
    gap: 10,
    minHeight: theme.touchTargetMinHeight,
    ...theme.shadowMd,
    shadowColor: theme.primary,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  primaryBtnDisabled: {
    opacity: 0.85,
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 17,
  },
  switchBtn: {
    marginTop: 24,
    alignItems: 'center',
    paddingVertical: 8,
  },
  switchText: {
    fontSize: 14,
    color: theme.textSecondary,
  },
  switchLink: {
    color: theme.primary,
    fontWeight: '600',
  },
});
