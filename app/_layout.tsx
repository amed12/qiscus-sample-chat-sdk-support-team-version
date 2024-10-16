import { Slot, Stack } from 'expo-router';

export default function Layout() {
  return <Stack>
    <Stack.Screen name="index" options={{ title: 'Home' }} />
    <Stack.Screen name="page/roomlist/index" options={{ title: 'Room List' }} />
    <Stack.Screen name="page/chatroom/index" options={{ title: 'Chat Room' }} />
  </Stack>;
}