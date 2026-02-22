import axios from 'axios';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

function getApiUrl() {
  const fromEnv = Constants.expoConfig?.extra?.apiUrl;
  if (fromEnv && !fromEnv.includes('localhost')) return fromEnv;
  const m = Constants.manifest ?? Constants.manifest2 ?? Constants.expoConfig;
  const debuggerHost = m?.debuggerHost ?? m?.hostUri ?? m?.extra?.expoClient?.hostUri;
  if (debuggerHost) {
    const host = String(debuggerHost).split(':')[0];
    if (host) return `http://${host}:5001/api`;
  }
  return fromEnv || 'http://localhost:5001/api';
}

const api = axios.create({
  baseURL: getApiUrl(),
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
});

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401 && onUnauthorized) {
      try {
        await AsyncStorage.removeItem('auth');
      } catch (e) {}
      onUnauthorized();
    }
    return Promise.reject(err);
  }
);

export default api;
