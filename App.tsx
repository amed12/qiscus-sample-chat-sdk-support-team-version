import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Button, FlatList } from 'react-native';
import { styles } from './app/style';
import { init, qiscus, newMessage$, isLogin$ } from './app/qiscus'; // Import the init function

const App: React.FC = () => {
  const [userId, setUserId] = useState('');
  const [userKey, setUserKey] = useState('');
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<any[]>([]);
  const [roomId, setRoomId] = useState<number | null>(null);

  // Call init when the app starts
  useEffect(() => {
    init(); // Initialize Qiscus using the imported init function
  }, []);

  // Login function
  const login = () => {
    qiscus.setUser(userId, userKey, 'Guest', '')
      .then(() => {
        console.log('Logged in as:', userId);
        startChat();
      })
      .catch((err: any) => console.error('Login failed', err));
  };

  // Function to start chatting
  const startChat = () => {
    qiscus.chatTarget('amed13')
      .then((room: any) => {
        setRoomId(room.id);
        loadMessages(room.id);
      });
  };

  // Load messages from the chat room
  const loadMessages = (roomId: number) => {
    qiscus.loadComments(roomId).then((res: any) => {
      setMessages(res);
    });
  };

  // Send a message to the chat room
  const sendMessage = () => {
    if (roomId) {
      qiscus.sendComment(roomId, message)
        .then(() => {
          setMessage('');
          loadMessages(roomId); // Reload messages after sending
        });
    }
  };

  // Subscribe to new messages stream
  useEffect(() => {
    const subscription = newMessage$().subscribe({
      next: (newMsg) => {
        setMessages((prevMessages) => [...prevMessages, newMsg]);
      },
    });
    return () => subscription.unsubscribe(); // Cleanup on unmount
  }, []);

  return (
    <View style={styles.container}>
      {!qiscus.isLogin ? (
        <View>
          <TextInput
            placeholder="User ID"
            value={userId}
            onChangeText={setUserId}
            style={styles.input}
          />
          <TextInput
            placeholder="User Key"
            value={userKey}
            onChangeText={setUserKey}
            style={styles.input}
          />
          <Button title="Login" onPress={login} />
        </View>
      ) : (
        <View>
          <FlatList
            data={messages}
            renderItem={({ item }) => <Text style={styles.message}>{item.message}</Text>}
            keyExtractor={(item) => item.id.toString()}
          />
          <TextInput
            placeholder="Type a message"
            value={message}
            onChangeText={setMessage}
            style={styles.input}
          />
          <Button title="Send" onPress={sendMessage} />
        </View>
      )}
    </View>
  );
};

export default App;
