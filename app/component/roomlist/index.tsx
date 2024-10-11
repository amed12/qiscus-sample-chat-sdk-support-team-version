import React from 'react';
import {
	View,
	StyleSheet,
	Image,
	TouchableOpacity,
	FlatList,
	ListRenderItemInfo,
} from 'react-native';
import xs from 'xstream';
import { router, useFocusEffect } from 'expo-router';
import { qiscus, isLogin$, newMessage$ } from '../../qiscus';
import RoomItem from '../room';
import Toolbar from '../toolbar';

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
}

export default class RoomListScreen extends React.Component<{}, RoomListScreenState> {
	state: RoomListScreenState = {
		rooms: [],
		avatarURI: null,
		listLastProcessedMessageId: [], // Track the list of processed message IDs
	};

	subscription: any;
	subscription2: any;

	componentDidMount() {
		console.log(qiscus.currentUser);
		this.setState({
			avatarURI: '',
		});
		this.loadInitialData();
	}

	useFocusEffect = () => {
		// IMPORTANT: To refresh room list count after exit app/go another app
		useFocusEffect(
			React.useCallback(() => {
				this._loadRoomList();
			}, [])
		);
	};

	componentWillUnmount() {
		if (this.subscription) {
			this.subscription.unsubscribe();
		}
		if (this.subscription2) {
			this.subscription2.unsubscribe();
		}
	}

	loadInitialData = () => {
		const subscription = isLogin$()
			.filter((isLogin: boolean) => isLogin === true)
			.take(1)
			.map(() => xs.from<Room[]>(qiscus.loadRoomList())) // Explicitly type the stream as Room[]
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

			// Update the list of processed message IDs with last_comment_id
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

		// Check if the message has already been processed
		const maxProcessedMessageId = Math.max(
			...this.state.listLastProcessedMessageId,
			0
		);

		// Prevent double count process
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
			], // Update the list of processed message IDs
		}));
		return `Success updating room ${room.id}`;
	};

	_loadRoomList = () => {
		qiscus.loadRoomList().then((rooms: Room[]) => {
			this.fetchRoomDetails(rooms);
		});
	};

	_openProfile = () => {
		router.push('/profile'); // Navigate to profile page
	};

	_onClickRoom = (roomId: number) => {
		const updatedRooms = this.state.rooms.map((room) =>
			room.id === roomId ? { ...room, count_notif: 0 } : room
		);
		this.setState({ rooms: updatedRooms });
		router.push(`/chat/${roomId}`); // Navigate to the chat page with the roomId as a dynamic route
	};

	_openUserList = () => {
		router.push('/userlist'); // Navigate to user list page
	};

	render() {
		const avatarURL =
			this.state.avatarURI != null
				? this.state.avatarURI
				: 'https://via.placeholder.com/120x120';
		const { rooms } = this.state;
		return (
			<View style={styles.container}>
				<Toolbar
					title="Conversation"
					renderLeftButton={() => (
						<TouchableOpacity
							style={styles.btnAvatar}
							onPress={this._openProfile}>
							<Image style={styles.avatar} source={{ uri: avatarURL }} />
						</TouchableOpacity>
					)}
					renderRightButton={() => (
						<TouchableOpacity
							style={styles.btnAvatar}
							onPress={this._openUserList}>
						</TouchableOpacity>
					)}
				/>
				<FlatList
					data={rooms}
					keyExtractor={(item) => `key-${item.id}`}
					renderItem={({ item }: ListRenderItemInfo<Room>) => (
						<RoomItem room={item} onClick={this._onClickRoom} />
					)}
				/>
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
	iconStartChat: {
		height: 30,
		width: 30,
		resizeMode: 'contain',
	},
	avatar: {
		height: 30,
		width: 30,
		resizeMode: 'cover',
		borderRadius: 50,
	},
});
