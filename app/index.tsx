import React, { useState, useEffect } from 'react';
import { View, TextInput, Button, Platform } from 'react-native';
import { styles } from './style';
import { init, qiscus } from './qiscus'; // Import the init function
import { Redirect, useRouter } from 'expo-router'; // Import useRouter for navigation

const App: React.FC = () => {
  const defaultUserId = Platform.OS === 'ios' ? 'Qiscus-test' : 'qiscus-test-2';
  const defaultUserKey = Platform.OS === 'ios' ? 'Passkey' : 'passkey';

  // Initialize state with default values
  const [userId, setUserId] = useState(defaultUserId);
  const [userKey, setUserKey] = useState(defaultUserKey);
  const router = useRouter(); // Use the router hook from expo-router

  // Call init when the app starts
  useEffect(() => {
    init(); // Initialize Qiscus using the imported init function

    // Check if the user is already logged in
    // if (qiscus.isLogin) {
    //   navigateToRoomList(); // Automatically navigate if already logged in
    // }
  }, []);

  // Login function
  const login = () => {
    qiscus
      .setUser(userId, userKey, 'Guest', '')
      .then(() => {
        console.log('Logged in as:', userId);
        navigateToRoomList(); // Navigate to room list after successful login
      })
      .catch((err: any) => console.error('Login failed', err));
  };

  // Navigate to the Room List page after successful login
  const navigateToRoomList = () => {
    router.push('/page/roomlist'); // Navigate to Room List page
  };


  return (
    <View style={styles.container}>
      {/* Show login form if not logged in */}
      {!qiscus.isLogin && (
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
      )}
      {qiscus.isLogin && (
        <Redirect href="/component/roomlist" />
      )}
    </View>
  );
};

export default App;
