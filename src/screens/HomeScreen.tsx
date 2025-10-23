import React, {useState, useEffect} from 'react';
import {View, TextInput, Button, Platform, StyleSheet} from 'react-native';
import {init, qiscus} from '../qiscus';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../App';

type HomeScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Home'
>;

type Props = {
  navigation: HomeScreenNavigationProp;
};

const HomeScreen: React.FC<Props> = ({navigation}) => {
  const defaultUserId =
    Platform.OS === 'ios' ? 'Qiscus-test' : 'qiscus-test-2';
  const defaultUserKey = Platform.OS === 'ios' ? 'Passkey' : 'passkey';

  const [userId, setUserId] = useState(defaultUserId);
  const [userKey, setUserKey] = useState(defaultUserKey);

  useEffect(() => {
    init();
  }, []);

  const login = () => {
    qiscus
      .setUser(
        userId,
        userKey,
        Platform.OS === 'ios' ? 'Guest' : 'Other Guest',
        '',
      )
      .then(() => {
        console.log('Logged in as:', userId);
        navigation.replace('RoomList');
      })
      .catch((err: any) => console.error('Login failed', err));
  };

  return (
    <View style={styles.container}>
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#fff',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 8,
    marginBottom: 12,
    borderRadius: 8,
    backgroundColor: '#fff',
  },
});

export default HomeScreen;
