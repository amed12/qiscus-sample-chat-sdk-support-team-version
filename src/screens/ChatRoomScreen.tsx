import React, {useEffect, useRef, useState} from 'react';
import {
  Button,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Qiscus from '../qiscus';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RouteProp} from '@react-navigation/native';
import type {RootStackParamList} from '../../App';
import xs from 'xstream';
import * as dateFns from 'date-fns';
import MessageStatus from '../components/MessageStatus';
import {launchImageLibrary} from 'react-native-image-picker';

interface Message {
  id: string;
  unique_temp_id: string;
  message: string;
  type: string;
  email: string;
  status: string;
  timestamp: number;
}

type ChatRoomScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'ChatRoom'
>;

type ChatRoomScreenRouteProp = RouteProp<RootStackParamList, 'ChatRoom'>;

type Props = {
  navigation: ChatRoomScreenNavigationProp;
  route: ChatRoomScreenRouteProp;
};

const ChatRoomScreen: React.FC<Props> = ({navigation, route}) => {
  const {roomId} = route.params;
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [room, setRoom] = useState<any>(null);
  const [fileURL, setFileURL] = useState<string | null>(null);
  const [caption, setCaption] = useState<string>('');
  const [isModalVisible, setModalVisible] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [isCaptionModalVisible, setIsCaptionModalVisible] = useState<boolean>(false);
  const [isLoadMoreable, setIsLoadMoreable] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    const loadRoomInfo = () => {
      return Qiscus.isLogin$()
        .take(1)
        .map(() => xs.from(Qiscus.qiscus?.getRoomById(roomId)))
        .flatten()
        .subscribe({
          next: (roomData: {id: string; last_comment_id: string; name: string}) => {
            setRoom(roomData);
            Qiscus.qiscus.publishOnlinePresence(true);
          },
          error: function (err) {
            Qiscus.qiscus.publishOnlinePresence(false);
            return console.error('Error loading room info:', err);
          },
        });
    };

    const _sortMessages = (messages: any[]) => {
      return messages.sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      );
    };

    const _messageListFormatter = (messages: any[]) => {
      const sortedMessages = _sortMessages(messages);
      const _messages = [];

      for (let i = 0; i < sortedMessages.length; i++) {
        const message = sortedMessages[i];
        const lastMessage = sortedMessages[i - 1];
        const messageDate = new Date(message.timestamp);
        const lastMessageDate = lastMessage
          ? new Date(lastMessage.timestamp)
          : null;
        const isSameDay = lastMessage
          ? dateFns.isSameDay(messageDate, lastMessageDate)
          : false;

        const dateMessage = {
          ...message,
          id: `date-${message.id}`,
          type: 'date',
          message: dateFns.format(messageDate, 'dd MMM yyyy'),
        };

        if (i === 0 || !isSameDay) {
          _messages.push(dateMessage);
        }

        _messages.push(message);
      }

      return _messages;
    };

    const loadRoomMessages = () => {
      return Qiscus.isLogin$()
        .take(1)
        .map(() => xs.from(Qiscus.qiscus?.loadComments(roomId)))
        .flatten()
        .subscribe({
          next: (loadedMessages: any[]) => {
            const formattedMessages = loadedMessages.map(msg => ({
              id: msg.id,
              message: msg.message,
              timestamp: msg.timestamp,
              status: msg.status,
              email: msg.email,
            }));

            const formattedWithDates = _messageListFormatter(formattedMessages);

            const firstMessage = loadedMessages[0] || {};
            setIsLoadMoreable(firstMessage.comment_before_id !== 0);
            setMessages(formattedWithDates);
            flatListRef.current?.scrollToEnd({animated: true});
          },
          error: err => console.error('Error loading room messages:', err),
        });
    };

    const roomSubscription = loadRoomInfo();
    const messageSubscription = loadRoomMessages();

    const mergedStream = xs.merge(
      Qiscus.newMessage$().map((newMessage: any) => handleNewMessage(newMessage)),
      Qiscus.messageRead$().map((event: any) => {
        try {
          handleNewMessage(event['comment']);
        } catch (error) {
          console.error('Error accessing comment:', error);
        }
      }),
      Qiscus.messageDelivered$().map((event: any) => {
        try {
          console.log('delivered come', event['comment']);
          handleNewMessage(event['comment']);
        } catch (error) {
          console.error('Error accessing comment:', error);
        }
      }),
      Qiscus.typing$()
        .filter((typingEvent: any) => String(typingEvent.room_id) === String(roomId))
        .map((typingEvent: any) => handleTyping(typingEvent)),
    );

    const subscription = mergedStream.subscribe({
      next: () => {},
      error: error => console.log('Stream error', error),
    });

    return () => {
      console.log('Unsubscribing from chat room events');
      subscription.unsubscribe();
      roomSubscription.unsubscribe();
      messageSubscription.unsubscribe();
      Qiscus.qiscus.publishOnlinePresence(false);
      Qiscus.qiscus?.exitChatRoom();
    };
  }, [roomId]);

  useEffect(() => {
    const updateTitle = async () => {
      if (!room || !Qiscus.currentUser()) return;
      navigation.setOptions({
        headerTitle: room.name || 'Chat',
      });
    };

    updateTitle();
  }, [room, navigation]);

  useEffect(() => {
    const presenceSubscription = Qiscus.onlinePresence$().subscribe({
      next: presence => handleOnlinePresence(presence),
      error: error =>
        console.error('Error in online presence subscription:', error),
    });

    return () => {
      presenceSubscription.unsubscribe();
    };
  }, [room, navigation]);

  const statusOrder = {
    pending: 1,
    sent: 2,
    failed: 2,
    delivered: 3,
    read: 4,
  };

  const shouldUpdateStatus = (currentStatus: string, newStatus: string) => {
    return statusOrder[newStatus] > statusOrder[currentStatus];
  };

  const handleNewMessage = (newMessage: Message) => {
    flatListRef.current?.scrollToEnd({animated: true});

    setMessages(prevMessages => {
      const messageIndex = prevMessages.findIndex(
        msg => msg.unique_temp_id === newMessage.unique_temp_id,
      );

      if (messageIndex !== -1) {
        const currentMessage = prevMessages[messageIndex];
        if (shouldUpdateStatus(currentMessage.status, newMessage.status)) {
          const updatedMessages = [...prevMessages];
          updatedMessages[messageIndex] = {
            ...currentMessage,
            status: newMessage.status,
          };
          console.log('update status');
          return updatedMessages;
        }
        console.log('not update status');
        return prevMessages;
      }
      console.log('not update status and add');
      return [...prevMessages, newMessage];
    });
  };

  const deleteMessage = async (messageId: string, forEveryOne: boolean = false) => {
    try {
      console.log('Deleting message:', messageId, roomId);

      await Qiscus.qiscus?.deleteComment(roomId, ['' + messageId], forEveryOne);
      setMessages(prevMessages => prevMessages.filter(msg => msg.id !== messageId));
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  };

  const handleLongPress = (message: Message) => {
    setModalVisible(true);
    setSelectedMessage(message);
  };

  const confirmDelete = () => {
    if (selectedMessage) {
      deleteMessage(selectedMessage.id);
    }
    setModalVisible(false);
  };

  const confirmDeleteEveryone = () => {
    if (selectedMessage) {
      deleteMessage(selectedMessage.id, true);
    }
    setModalVisible(false);
  };

  const handleOnlinePresence = (presence: {
    isOnline: boolean;
    lastOnline: string;
    userId: string;
  }) => {
    const isOnline =
      presence.isOnline && presence.userId !== Qiscus.currentUser().email;
    const onlineStatus = isOnline
      ? 'Online'
      : `Last seen: ${dateFns.format(new Date(presence.lastOnline), 'PPpp')}`;

    navigation.setOptions({
      headerRight: () => (
        <View style={styles.onlineIndicatorContainer}>
          <View
            style={[styles.indicator, isOnline ? styles.online : styles.offline]}
          />
          <Text style={styles.statusText}>{onlineStatus}</Text>
        </View>
      ),
    });
  };

  const handleTyping = (typingEvent: any) => {
    console.log(`${typingEvent.username} is typing...`);
  };

  const prepareMessage = (messageText: string): Message => {
    return Qiscus.qiscus.generateCustomMessage({
      text: messageText,
      type: 'text',
    });
  };

  const sendMessage = (content: string = messageText) => {
    if (!content.trim()) return;

    setIsSending(true);
    const newMessage = prepareMessage(content);

    setMessages(prevMessages => [...prevMessages, newMessage]);

    Qiscus.qiscus
      .sendComment(roomId, content, newMessage.unique_temp_id)
      .then(comment => {
        handleNewMessage(comment);
        setMessageText('');
        setIsSending(false);
        flatListRef.current?.scrollToEnd({animated: true});
      })
      .catch(error => {
        newMessage.status = 'failed';
        handleNewMessage(newMessage);
        setIsSending(false);
        try {
          const errorData = error.response?.data || error;
          if (errorData.error?.detailed_messages) {
            console.error(
              'Detailed error:',
              errorData.error.detailed_messages.join(', '),
            );
          } else if (errorData.error?.message) {
            console.error('Error message:', errorData.error.message);
          }
        } catch (parseError) {
          console.error('Failed to parse error details:', parseError);
        }
      });
  };

  const renderMessage = ({item}: {item: Message}) => {
    if (item.type === 'date') {
      return (
        <View style={styles.dateMessageContainer}>
          <Text style={styles.dateMessageText}>{item.message}</Text>
        </View>
      );
    }

    const isMe = item.email === Qiscus.currentUser().email;
    return (
      <TouchableOpacity
        onLongPress={() => handleLongPress(item)}
        style={[
          styles.messageContainer,
          isMe ? styles.myMessageContainer : styles.otherMessageContainer,
        ]}>
        <Text style={isMe ? styles.myMessageText : styles.otherMessageText}>
          {item.message}
        </Text>
        {isMe && <MessageStatus status={item.status} />}
      </TouchableOpacity>
    );
  };

  const pickAndUploadImage = async () => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      quality: 1,
    });

    if (result.assets && result.assets.length > 0) {
      setIsUploading(true);
      const file = {
        uri: result.assets[0].uri,
        name: 'photo.jpg',
        type: 'image/jpeg',
      };

      Qiscus.qiscus.upload(file, (error, progress, fileURL) => {
        if (error) {
          console.error('Error uploading image:', error);
          setIsUploading(false);
          return;
        }
        if (progress) {
          console.log(`Upload progress: ${progress.percent}%`);
        }
        if (fileURL) {
          setFileURL(fileURL);
          setIsCaptionModalVisible(true);
          setIsUploading(false);
        }
      });
    }
  };

  const handleSendImage = () => {
    if (fileURL) {
      const messageContent = caption.trim()
        ? `${caption}\n${fileURL}`
        : `photo.jpg\n${fileURL}`;
      sendMessage(messageContent);
      setCaption('');
      setFileURL(null);
      setIsCaptionModalVisible(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 20}>
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        renderItem={renderMessage}
        contentContainerStyle={styles.messageListContainer}
        onContentSizeChange={() =>
          flatListRef.current?.scrollToEnd({animated: true})
        }
        onLayout={() => flatListRef.current?.scrollToEnd({animated: true})}
        showsVerticalScrollIndicator={false}
      />

      <Modal
        visible={isModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalDeleteContainer}>
            <Text style={styles.modalDeleteTitle}>Delete Message</Text>
            <Text style={styles.modalText}>
              Are you sure you want to delete this message?
            </Text>
            <View style={styles.modalDeleteButtons}>
              <Button title="Cancel" onPress={() => setModalVisible(false)} />
              <Button title="Delete" onPress={confirmDelete} />
              <Button title="Delete for Everyone" onPress={confirmDeleteEveryone} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        transparent={true}
        visible={isCaptionModalVisible}
        onRequestClose={() => setIsCaptionModalVisible(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add a caption</Text>
            {fileURL && (
              <Image source={{uri: fileURL}} style={styles.imagePreview} />
            )}
            <TextInput
              style={styles.modalInput}
              placeholder="Enter caption (optional)"
              value={caption}
              onChangeText={setCaption}
            />
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                onPress={() => setIsCaptionModalVisible(false)}
              />
              <Button title="Send" onPress={handleSendImage} />
            </View>
          </View>
        </View>
      </Modal>

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Type your message..."
          value={messageText}
          onChangeText={setMessageText}
        />
        <TouchableOpacity
          style={styles.photoButton}
          onPress={pickAndUploadImage}
          disabled={isUploading}>
          <Text style={styles.photoButtonText}>
            {isUploading ? 'Uploading...' : 'Photo'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.sendButton,
            {opacity: isSending || !messageText.trim() ? 0.6 : 1},
          ]}
          onPress={() => sendMessage()}
          disabled={isSending || !messageText.trim()}>
          <Text style={styles.sendButtonText}>
            {isSending ? 'Sending...' : 'Send'}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  onlineIndicatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  indicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 5,
  },
  online: {
    backgroundColor: 'green',
  },
  offline: {
    backgroundColor: 'gray',
  },
  statusText: {
    fontSize: 14,
    color: '#000',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    width: '80%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  modalInput: {
    width: '100%',
    borderColor: '#ccc',
    borderWidth: 1,
    borderRadius: 5,
    padding: 10,
    marginBottom: 15,
    backgroundColor: '#f9f9f9',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    resizeMode: 'contain',
    marginBottom: 15,
  },
  messageListContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  dateMessageContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 5,
  },
  dateMessageText: {
    fontSize: 12,
    color: 'gray',
    textAlign: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  messageContainer: {
    maxWidth: '75%',
    borderRadius: 15,
    padding: 10,
    marginVertical: 5,
  },
  otherMessageContainer: {
    backgroundColor: '#e0e0e0',
    alignSelf: 'flex-start',
  },
  myMessageContainer: {
    backgroundColor: '#1E90FF',
    alignSelf: 'flex-end',
  },
  otherMessageText: {
    color: '#000',
  },
  myMessageText: {
    color: '#fff',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderTopWidth: 1,
    borderColor: '#ccc',
    backgroundColor: '#fff',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    marginRight: 10,
    backgroundColor: '#fff',
  },
  sendButton: {
    backgroundColor: '#1E90FF',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  sendButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  photoButton: {
    backgroundColor: '#FFA500',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginLeft: 5,
  },
  photoButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalDeleteContainer: {
    width: '80%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    alignItems: 'center',
  },
  modalDeleteTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  modalText: {
    fontSize: 14,
    color: '#333',
    textAlign: 'center',
    marginBottom: 20,
  },
  modalDeleteButtons: {
    flexDirection: 'column',
    justifyContent: 'space-between',
    width: '100%',
  },
});

export default ChatRoomScreen;
