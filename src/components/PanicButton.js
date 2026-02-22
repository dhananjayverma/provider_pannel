import React, { useState } from 'react';
import { TouchableOpacity, Text, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import api from '../api';
import { getCurrentPosition } from '../utils/location';

export default function PanicButton() {
  const [loading, setLoading] = useState(false);

  const handlePanic = async () => {
    Alert.alert(
      'Emergency – Panic',
      'This will alert the operations team immediately. Use only in a real emergency.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send alert',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const pos = await getCurrentPosition();
              await api.post('/providers/panic', {
                description: 'Panic button pressed from app',
                ...(pos && { lat: pos.lat, lng: pos.lng }),
              });
              Alert.alert('Sent', 'Help has been notified. Stay safe.');
            } catch (err) {
              Alert.alert('Error', err.response?.data?.message || 'Failed to send alert. Try again or call emergency.');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <TouchableOpacity
      onPress={handlePanic}
      disabled={loading}
      style={styles.panic}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator size="small" color="#fff" />
      ) : (
        <Text style={styles.panicText}>SOS</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  panic: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  panicText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
});
