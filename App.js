import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { NavigationContainer, DrawerActions } from '@react-navigation/native';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, StyleSheet, TouchableOpacity, Text, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import DrawerContent from './src/components/DrawerContent';
import PanicButton from './src/components/PanicButton';
import LoginScreen from './src/screens/LoginScreen';
import RoleSelectionScreen from './src/screens/RoleSelectionScreen';
import BlockedScreen from './src/screens/BlockedScreen';
import BookingsScreen from './src/screens/BookingsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import AvailabilityScreen from './src/screens/AvailabilityScreen';
import EarningsScreen from './src/screens/EarningsScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import theme from './src/constants/theme';

const Drawer = createDrawerNavigator();
const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function NavBar({ navigation }) {
  return (
    <TouchableOpacity onPress={() => navigation.dispatch(DrawerActions.openDrawer())} style={styles.menuBtn}>
      <Text style={styles.menuIcon}>☰</Text>
    </TouchableOpacity>
  );
}

function NotificationIconButton({ navigation }) {
  const stackNav = navigation.getParent();
  return (
    <TouchableOpacity
      onPress={() => stackNav?.navigate('Notifications')}
      style={styles.headerIconBtn}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
    >
      <Ionicons name="notifications-outline" size={24} color="#fff" />
    </TouchableOpacity>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ navigation }) => ({
        headerStyle: { backgroundColor: theme.primary, elevation: 0, shadowOpacity: 0 },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700', fontSize: 18 },
        headerLeft: () => <NavBar navigation={navigation} />,
        headerRight: () => (
          <View style={styles.headerRight}>
            <NotificationIconButton navigation={navigation} />
            <PanicButton />
          </View>
        ),
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopWidth: 0,
          elevation: 12,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.08,
          shadowRadius: 12,
          height: Platform.OS === 'ios' ? 88 : 64,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontWeight: '600', fontSize: 11 },
        tabBarIconStyle: { marginBottom: -2 },
      })}
    >
      <Tab.Screen
        name="Bookings"
        component={BookingsScreen}
        options={{
          title: 'Bookings',
          tabBarLabel: 'Bookings',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Earnings"
        component={EarningsScreen}
        options={{
          title: 'Earnings',
          tabBarLabel: 'Earnings',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'wallet' : 'wallet-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Availability"
        component={AvailabilityScreen}
        options={{
          title: 'Availability',
          tabBarLabel: 'Availability',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'time' : 'time-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function MainStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.primary, elevation: 0, shadowOpacity: 0 },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700', fontSize: 18 },
      }}
    >
      <Stack.Screen
        name="MainTabs"
        component={MainTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Notifications' }}
      />
    </Stack.Navigator>
  );
}

function isProviderRole(role) {
  const PROVIDER_ROLES = ['provider', 'doctor', 'nurse', 'compounder', 'massage_therapist', 'physiotherapist', 'ambulance'];
  return role && PROVIDER_ROLES.includes(role);
}

function AppNavigator() {
  const { user, loading, showRoleSelection, providerStatus, providerProfile, profileOnboardingComplete } = useAuth();
  const needsProfileFirst = (providerProfile || isProviderRole(user?.role)) && !profileOnboardingComplete;

  if (loading) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingLabel}>Provider App</Text>
        <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 16 }} />
      </View>
    );
  }

  if (!user) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
      </Stack.Navigator>
    );
  }

  if (showRoleSelection) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="RoleSelection" component={RoleSelectionScreen} />
      </Stack.Navigator>
    );
  }

  if (providerStatus === 'blocked') {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Blocked" component={BlockedScreen} />
      </Stack.Navigator>
    );
  }

  // After login/role selection: complete profile + documents first, then Bookings
  if (needsProfileFirst) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="CompleteProfile" component={ProfileScreen} initialParams={{ onboarding: true }} />
      </Stack.Navigator>
    );
  }

  return (
    <Drawer.Navigator
      drawerContent={(props) => <DrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: { width: 280 },
      }}
    >
      <Drawer.Screen name="Main" component={MainStack} options={{ title: 'Provider App' }} />
    </Drawer.Navigator>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <NavigationContainer>
          <StatusBar style="light" />
          <AppNavigator />
        </NavigationContainer>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.background,
  },
  loadingLabel: { fontSize: 20, fontWeight: '700', color: theme.text },
  menuBtn: { marginLeft: 16, padding: 12, minWidth: 44, minHeight: 44, justifyContent: 'center' },
  menuIcon: { color: '#fff', fontSize: 22, fontWeight: '600' },
  headerRight: { flexDirection: 'row', alignItems: 'center', marginRight: 8 },
  headerIconBtn: { padding: 10, marginRight: 4 },
});
