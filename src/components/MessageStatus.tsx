import React from 'react';
import {Image, StyleSheet} from 'react-native';
import AnimatedSending from './AnimatedSending';

interface MessageStatusProps {
  status: string;
}

const MessageStatus: React.FC<MessageStatusProps> = ({status}) => {
  const renderMessageStatus = () => {
    if (status === 'pending') return <AnimatedSending />;

    if (status === 'sent' || status === 'delivered') {
      return (
        <Image
          style={[styles.iconStatus, {tintColor: 'white'}]}
          source={require('../../assets/ic_delivered.png')}
        />
      );
    }

    if (status === 'read') {
      return (
        <Image
          style={[styles.iconStatus, {tintColor: 'black'}]}
          source={require('../../assets/ic_read.png')}
        />
      );
    }

    if (status === 'failed') {
      return (
        <Image
          style={styles.iconStatus}
          source={require('../../assets/failed-send.png')}
        />
      );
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
