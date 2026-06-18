import React from 'react';
import {Modal, TouchableOpacity, View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import {createStyles} from './styles';

interface PermissionModalProps {
  visible: boolean;
  onClose: () => void;
  onGrant: () => void;
  title?: string;
  message?: string;
}

export const PermissionModal: React.FC<PermissionModalProps> = ({
  visible,
  onClose,
  onGrant,
  title = 'Permissions Required',
  message = 'We need access to your microphone and screen to enable this feature.',
}) => {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <Modal
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
      animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>{title}</Text>
          <Text style={styles.modalMessage}>{message}</Text>
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirmButton} onPress={onGrant}>
              <Text style={styles.confirmText}>Grant</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};
