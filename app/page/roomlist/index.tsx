import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Image,
  TouchableOpacity,
  FlatList,
  ListRenderItemInfo,
  TextInput,
  Button,
  Text,
} from 'react-native';
import xs from 'xstream';
import { router } from 'expo-router';
import { qiscus, isLogin$, newMessage$ } from '../../qiscus';
import RoomItem from '../../component/room';
import Toolbar from '../../component/toolbar';

interface Room {
  id: number;
  name: string;
  avatar: string;
  last_comment_message: string;
  last_comment_message_created_at: string;
  count_notif: number;
  last_comment_id: number;
}

interface RoomListScreenState {
  rooms: Room[];
  avatarURI: string | null;
  listLastProcessedMessageId: number[];
  targetUserId: string;
  message: string;
  isSending: boolean;
}

export default class RoomListScreen extends React.Component<{}, RoomListScreenState> {
  state: RoomListScreenState = {
    rooms: [],
    avatarURI: null,
    listLastProcessedMessageId: [],
    targetUserId: '',
    message: '',
    isSending: false,
  };

  subscription: any;

  componentDidMount() {
    this.setState({
      avatarURI: '',
    });
    this.loadInitialData();
  }

  componentWillUnmount() {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }

  loadInitialData = () => {
    const subscription = isLogin$()
      .filter((isLogin: boolean) => isLogin === true)
      .take(1)
      .map(() => xs.from<Room[]>(qiscus.loadRoomList()))
      .flatten()
      .subscribe({
        next: (rooms: Room[]) => {
          this.fetchRoomDetails(rooms);
          subscription.unsubscribe();
        },
        error: (err: any) => {
          console.error('Error loading room list:', err);
        },
      });

    this.subscription = newMessage$().subscribe({
      next: (message: any) => {
        this._onNewMessage$(message);
      },
    });
  };

  fetchRoomDetails = async (rooms: Room[]) => {
    if (rooms.length === 0) {
      // If there are no rooms, show the form for sending a message.
      this.setState({ rooms: [] });
      return;
    }

    const roomIds = rooms.map((room) => String(room.id));
    const params = {
      room_ids: roomIds,
      show_participants: false,
      show_removed: false,
    };

    try {
      const response = await qiscus.getRoomsInfo(params);
      const roomDetails = response.results.rooms_info;
      const updatedRooms = rooms.map((room) => {
        const detail = roomDetails.find((details: any) => details.id === room.id);
        if (detail) {
          return {
            ...room,
            count_notif: detail.unread_count,
          };
        }
        return room;
      });

      const listLastProcessedMessageId = [
        ...this.state.listLastProcessedMessageId,
        ...updatedRooms.map((room) => room.last_comment_id),
      ].filter((value, index, self) => self.indexOf(value) === index); // Ensure no duplicates

      this.setState({ rooms: updatedRooms, listLastProcessedMessageId });
    } catch (error) {
      console.error('Error fetching room details:', error);
    }
  };

  _onNewMessage$ = (message: any) => {
    const roomId = message.room_id;
    const messageId = message.id;

    const maxProcessedMessageId = Math.max(
      ...this.state.listLastProcessedMessageId,
      0
    );

    if (messageId <= maxProcessedMessageId) {
      return;
    }

    const room = this.state.rooms.find((r) => r.id === roomId);
    if (room == null) {
      this._loadRoomList();
      return;
    }

    room.count_notif = (Number(room.count_notif) || 0) + 1;
    room.last_comment_message = message.message;

    const rooms = this.state.rooms.filter((r) => r.id !== roomId);
    this.setState((prevState) => ({
      rooms: [room, ...rooms],
      listLastProcessedMessageId: [
        ...prevState.listLastProcessedMessageId,
        messageId,
      ],
    }));
    return `Success updating room ${room.id}`;
  };

  _loadRoomList = () => {
    qiscus.loadRoomList().then((rooms: Room[]) => {
      this.fetchRoomDetails(rooms);
    });
  };

  _sendMessage = () => {
    const { targetUserId, message } = this.state;
    if (!targetUserId || !message) {
      return;
    }

    this.setState({ isSending: true });

    // Assuming qiscus.chatTarget opens a new chat room with the target user
    qiscus.chatTarget(targetUserId)
      .then((room: Room) => {
        return qiscus.sendComment(room.id, message);
      })
      .then(() => {
        this.setState({ targetUserId: '', message: '', isSending: false });
        this._loadRoomList(); // Reload the room list after sending the message
      })
      .catch((err: any) => {
        console.error('Error sending message:', err);
        this.setState({ isSending: false });
      });
  };

  _openProfile = () => {
    router.push('/profile');
  };

  _onClickRoom = (roomId: number) => {
    const updatedRooms = this.state.rooms.map((room) =>
      room.id === roomId ? { ...room, count_notif: 0 } : room
    );
    this.setState({ rooms: updatedRooms });
    router.push({ pathname: "/page/chatroom/", params: { roomId: roomId } });
  };

  _openUserList = () => {
    router.push('/userlist');
  };

  renderRoomList = () => {
    const { rooms } = this.state;
    return (
      <FlatList
        data={rooms}
        keyExtractor={(item) => `key-${item.id}`}
        renderItem={({ item }: ListRenderItemInfo<Room>) => (
          <RoomItem room={item} onClick={() => this._onClickRoom(item.id)} />
        )}
      />
    );
  };

  renderEmptyState = () => {
    const { targetUserId, message, isSending } = this.state;
    const isSendEnabled = targetUserId.trim() !== '' && message.trim() !== '';
    return (
      <View style={styles.formContainer}>
        <Text style={styles.label}>Enter Target User ID</Text>
        <TextInput
          style={styles.input}
          placeholder="User ID"
          value={targetUserId}
          onChangeText={(text) => this.setState({ targetUserId: text })}
        />
        <Text style={styles.label}>Enter Message</Text>
        <TextInput
          style={styles.input}
          placeholder="Message"
          value={message}
          onChangeText={(text) => this.setState({ message: text })}
        />
        <Button
          title={isSending ? "Sending..." : "Send Message"}
          onPress={this._sendMessage}
          disabled={!isSendEnabled || isSending}
        />
      </View>
    );
  };

  render() {
    const avatarURL = this.state.avatarURI ?? 'https://via.placeholder.com/120x120';
    const { rooms } = this.state;

    return (
      <View style={styles.container}>
        <Toolbar
          title="Conversation"
          renderLeftButton={() => (
            <TouchableOpacity
              style={styles.btnAvatar}
              onPress={this._openProfile}
            >
              {/* <Image style={styles.avatar} source={{ uri: avatarURL }} /> */}
            </TouchableOpacity>
          )}
          renderRightButton={() => (
            <TouchableOpacity
              style={styles.btnAvatar}
              onPress={this._openUserList}
            />
          )}
        />
        {rooms.length === 0 ? this.renderEmptyState() : this.renderRoomList()}
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    height: '100%',
  },
  btnAvatar: {
    height: 30,
    width: 30,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    flex: 0,
    flexShrink: 0,
    flexBasis: 30,
    borderRadius: 50,
  },
  avatar: {
    height: 30,
    width: 30,
    resizeMode: 'cover',
    borderRadius: 50,
  },
  formContainer: {
    padding: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 8,
    marginBottom: 12,
    borderRadius: 8,
  },
  label: {
    fontSize: 16,
    marginBottom: 4,
  },
});
