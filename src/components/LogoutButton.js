import React from 'react';
import { TouchableOpacity, Text } from 'react-native';
import { useAuth } from '../context/AuthContext';

export default function LogoutButton() {
  const { logout } = useAuth();
  return (
    <TouchableOpacity onPress={logout} style={{ marginRight: 12 }}>
      <Text style={{ color: '#fff', fontSize: 14 }}>Logout</Text>
    </TouchableOpacity>
  );
}
