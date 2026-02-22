import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { setUnauthorizedHandler } from '../api';

const PROVIDER_ROLES = ['provider', 'doctor', 'nurse', 'compounder', 'massage_therapist', 'physiotherapist', 'ambulance'];

function isProviderRole(role) {
  return role && PROVIDER_ROLES.includes(role);
}

const AuthContext = createContext({});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showRoleSelection, setShowRoleSelection] = useState(false);
  const [providerStatus, setProviderStatus] = useState(null);
  const [providerProfile, setProviderProfile] = useState(null);
  const [profileOnboardingComplete, setProfileOnboardingCompleteState] = useState(false);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null);
      setUser(null);
      setShowRoleSelection(false);
      setProviderStatus(null);
      setProviderProfile(null);
      setProfileOnboardingCompleteState(false);
      delete api.defaults.headers.common['Authorization'];
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const persistAuth = async (payload) => {
    const { token: t, user: u, showRoleSelection: srs, providerStatus: ps, providerProfile: pp, profileOnboardingComplete: poc } = payload;
    await AsyncStorage.setItem('auth', JSON.stringify({
      token: t,
      user: u,
      showRoleSelection: !!srs,
      providerStatus: ps || null,
      providerProfile: pp || null,
      profileOnboardingComplete: poc === true,
    }));
  };

  const loadStoredAuth = async () => {
    try {
      const stored = await AsyncStorage.getItem('auth');
      if (stored) {
        const parsed = JSON.parse(stored);
        const t = parsed.token;
        const u = parsed.user;
        if (t && u) {
          api.defaults.headers.common['Authorization'] = `Bearer ${t}`;
          setToken(t);
          setUser(u);
          setShowRoleSelection(!!parsed.showRoleSelection);
          setProviderStatus(parsed.providerStatus ?? null);
          setProviderProfile(parsed.providerProfile ?? null);
          setProfileOnboardingCompleteState(parsed.profileOnboardingComplete === true);
          try {
            const res = await api.get('/auth/me');
            const data = res.data;
            const userData = { _id: data._id, name: data.name, mobile: data.mobile, role: data.role };
            setUser(userData);
            // Only show service selection if backend says so AND user doesn't already have a provider role (skip for returning providers)
            const showRole = (data.showRoleSelection === true) && !isProviderRole(data.role);
            setShowRoleSelection(!!showRole);
            setProviderStatus(data.providerStatus ?? null);
            setProviderProfile(data.providerProfile ?? null);
            await persistAuth({ token: t, user: userData, showRoleSelection: showRole, providerStatus: data.providerStatus, providerProfile: data.providerProfile, profileOnboardingComplete: parsed.profileOnboardingComplete === true });
          } catch (_) {
            // keep stored values if /me fails; if we have a provider role in storage, don't show role selection
            if (parsed.user && isProviderRole(parsed.user.role)) setShowRoleSelection(false);
          }
        }
      }
    } catch (e) {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const setAuthFromResponse = async (data) => {
    if (!data || !data.token) return;
    const userData = { _id: data._id, name: data.name, mobile: data.mobile, role: data.role };
    // Show service selection only when user has not chosen yet (role === 'user'). Once they have a provider role, always go to portal.
    const needRoleSelection = (data.showRoleSelection === true || (data.role === 'user' && !data.providerProfile)) && !isProviderRole(data.role);
    setUser(userData);
    setToken(data.token);
    setShowRoleSelection(!!needRoleSelection);
    setProviderStatus(data.providerStatus ?? null);
    setProviderProfile(data.providerProfile ?? null);
    if (data.token) api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
    try {
      await persistAuth({
        token: data.token,
        user: userData,
        showRoleSelection: !!needRoleSelection,
        providerStatus: data.providerStatus,
        providerProfile: data.providerProfile,
        profileOnboardingComplete: profileOnboardingComplete,
      });
    } catch (_) {
      // state is already set; storage failure should not block navigation
    }
  };

  const login = async (mobile, password) => {
    const res = await api.post('/auth/login', { mobile, password });
    const data = res.data;
    if (data.role === 'admin') throw new Error('Use Admin app for admin login.');
    if (!isProviderRole(data.role) && data.role !== 'user') throw new Error('Use Provider app only with provider account.');
    await setAuthFromResponse(data);
    return data;
  };

  const loginWithOtp = async (mobile, otp) => {
    const res = await api.post('/auth/verify-otp', { mobile, otp });
    const data = res.data;
    if (data.role === 'admin') throw new Error('Use Admin app for admin login.');
    if (!isProviderRole(data.role) && data.role !== 'user') throw new Error('Use Provider app only with provider account.');
    await setAuthFromResponse(data);
    return data;
  };

  const register = async (name, mobile, password) => {
    const res = await api.post('/auth/register', { name, mobile, password, role: 'user' });
    const data = res.data;
    // Do not log in automatically: user must use Login tab after register, then go to next screen
    return data;
  };

  const selectProviderRole = async (role) => {
    const res = await api.post('/auth/select-provider-role', { role });
    const data = res.data;
    await setAuthFromResponse(data);
    return data;
  };

  const refreshMe = async () => {
    if (!token) return;
    try {
      const res = await api.get('/auth/me');
      const data = res.data;
      const userData = { _id: data._id, name: data.name, mobile: data.mobile, role: data.role };
      setUser(userData);
      const showRole = (data.showRoleSelection === true) && !isProviderRole(data.role);
      setShowRoleSelection(!!showRole);
      setProviderStatus(data.providerStatus ?? null);
      setProviderProfile(data.providerProfile ?? null);
      await persistAuth({
        token,
        user: userData,
        showRoleSelection: showRole,
        providerStatus: data.providerStatus,
        providerProfile: data.providerProfile,
        profileOnboardingComplete: profileOnboardingComplete,
      });
    } catch (e) {
      // ignore
    }
  };

  const setProfileOnboardingComplete = async () => {
    setProfileOnboardingCompleteState(true);
    try {
      await persistAuth({
        token,
        user,
        showRoleSelection,
        providerStatus,
        providerProfile,
        profileOnboardingComplete: true,
      });
    } catch (_) {}
  };

  const logout = async () => {
    await AsyncStorage.removeItem('auth');
    delete api.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
    setShowRoleSelection(false);
    setProviderStatus(null);
    setProviderProfile(null);
    setProfileOnboardingCompleteState(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        showRoleSelection,
        providerStatus,
        providerProfile,
        profileOnboardingComplete,
        setProfileOnboardingComplete,
        login,
        loginWithOtp,
        register,
        logout,
        selectProviderRole,
        refreshMe,
        setAuthFromResponse,
        isProviderRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
