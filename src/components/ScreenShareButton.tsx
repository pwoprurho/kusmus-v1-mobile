import React, { useState } from 'react';
import { TouchableOpacity, Text, StyleSheet, Alert } from 'react-native';
import { screenControlService } from '../services/ScreenControlService';
import { PermissionsHelper } from '../../ios/PocketPal/PermissionsHelper';

export const ScreenShareButton: React.FC = () => {
  const [isSharing, setIsSharing] = useState(false);

  const toggleShare = async () => {
    try {
      if (isSharing) {
        await screenControlService.stopScreenShare();
        setIsSharing(false);
      } else {
        const hasPermissions = await PermissionsHelper.requestScreenSharePermissions();
        if (!hasPermissions) {
          Alert.alert('Permission Denied', 'Camera or microphone permissions are required.');
          return;
        }
        await screenControlService.startScreenShare();
        setIsSharing(true);
      }
    } catch (error: any) {
      Alert.alert('Screen Share Error', error.message || 'An error occurred');
      setIsSharing(false);
    }
  };

  return (
    <TouchableOpacity
      style={[styles.button, isSharing ? styles.sharing : styles.idle]}
      onPress={toggleShare}
    >
      <Text style={styles.text}>{isSharing ? 'Stop Sharing' : 'Start Sharing'}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 8,
  },
  idle: { backgroundColor: '#007AFF' },
  sharing: { backgroundColor: '#FF3B30', borderWidth: 2, borderColor: '#FF0000' },
  text: { color: '#FFF', fontWeight: 'bold', fontSize: 16 },
});