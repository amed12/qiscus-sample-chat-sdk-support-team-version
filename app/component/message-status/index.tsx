import React, { useState, useEffect } from 'react';
import { Image, StyleSheet } from 'react-native';
import { Asset } from 'expo-asset'; // Adjusted import for AnimatedSending
import AnimatedSending from '../animated-sending';

interface MessageStatusProps {
  status: string;
}

const MessageStatus: React.FC<MessageStatusProps> = ({ status }) => {
  const [deliveredUri, setDeliveredUri] = useState<string | null>(null);
  const [readUri, setReadUri] = useState<string | null>(null);
  const [failedUri, setFailedUri] = useState<string | null>(null);

  // Load images asynchronously using Expo's Asset module
  useEffect(() => {
    const loadAssets = async () => {
      const deliveredAsset = Asset.fromModule(require('../../../assets/ic_delivered.png'));
      const readAsset = Asset.fromModule(require('../../../assets/ic_read.png'));
      const failedAsset = Asset.fromModule(require('../../../assets/failed-send.png'));

      await Promise.all([deliveredAsset.downloadAsync(), readAsset.downloadAsync(), failedAsset.downloadAsync()]);

      setDeliveredUri(deliveredAsset.localUri);
      setReadUri(readAsset.localUri);
      setFailedUri(failedAsset.localUri);
    };

    loadAssets();
  }, []);

  // Helper function to render the correct image or animation based on the message status
  const renderMessageStatus = () => {
    if (status === 'sending') return <AnimatedSending />;

    if (status === 'sent' || status === 'delivered') {
      // Gray color for delivered
      return deliveredUri ? (
        <Image style={[styles.iconStatus, { tintColor: 'white' }]} source={{ uri: deliveredUri }} />
      ) : null;
    }

    if (status === 'read') {
      // Green color for read
      return readUri ? (
        <Image style={[styles.iconStatus, { tintColor: 'black' }]} source={{ uri: readUri }} />
      ) : null;
    }

    if (status === 'failed') {
      return failedUri ? <Image style={styles.iconStatus} source={{ uri: failedUri }} /> : null;
    }

    return null;
  };

  return renderMessageStatus();
};

const styles = StyleSheet.create({
  iconStatus: {
    width: 20,
    height: 20,
    resizeMode: 'contain',
  },
});

export default MessageStatus;
