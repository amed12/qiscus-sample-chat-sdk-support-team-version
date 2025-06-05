import React, { useEffect, useRef, useState } from 'react';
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
import * as Qiscus from '../../qiscus'; // Refactored import for Qiscus
import { useLocalSearchParams, useNavigation } from 'expo-router';
import xs from 'xstream';
import * as dateFns from 'date-fns';
import MessageStatus from '../../component/message-status';
import * as ImagePicker from 'expo-image-picker';

interface Message {
    id: string;
    unique_temp_id: string;
    message: string;
    type: string;
    email: string; // e.g., 'me' or 'other'
    status: string;
    timestamp: number;
}

const ChatRoomScreen: React.FC = () => {
    const params = useLocalSearchParams();
    const { roomId } = params; // Assuming roomId is passed as a parameter
    const [messages, setMessages] = useState<Message[]>([]); // Store the list of messages
    const [messageText, setMessageText] = useState<string>(''); // Store the input message
    const [isSending, setIsSending] = useState<boolean>(false);
    const [room, setRoom] = useState<any>(null);
    const [fileURL, setFileURL] = useState<string | null>(null);
    const [caption, setCaption] = useState<string>('');


    // State to manage modal visibility and the selected message
    const [isModalVisible, setModalVisible] = useState(false);
    const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
    const [isCaptionModalVisible, setIsCaptionModalVisible] = useState<boolean>(false);
    const [isLoadMoreable, setIsLoadMoreable] = useState<boolean>(true);
    const [isUploading, setIsUploading] = useState<boolean>(false);
    const flatListRef = useRef<FlatList>(null);
    const router = useNavigation();

    useEffect(() => {
        // Function to load room information
        const loadRoomInfo = () => {
            // Ensure the user is logged in before loading room info
            return Qiscus.isLogin$()
                .take(1) // Wait until the user is logged in
                .map(() => xs.from(Qiscus.qiscus?.getRoomById(roomId))) // Get room info after login
                .flatten() // Flatten the stream of streams
                .subscribe({
                    next: (roomData: { id: string, last_comment_id: string, name: string }) => {
                        setRoom(roomData);
                        // Qiscus.qiscus.updateProfile({
                        //     name: 'Real Bro', // String
                        //     avatar_url: 'https://avatar.iran.liara.run/public/20', // String
                        //     extras: {} // Object
                        // });
                        Qiscus.qiscus.publishOnlinePresence(true);
                    },
                    error: function (err) {
                        Qiscus.qiscus.publishOnlinePresence(false);
                        return console.error('Error loading room info:', err);
                    },
                });
        };

        // Function to load messages for the room
        const _sortMessages = (messages: any[]) => {
            return messages.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
        };

        const _messageListFormatter = (messages: any[]) => {
            const sortedMessages = _sortMessages(messages); // First, sort the messages
            const _messages = [];

            for (let i = 0; i < sortedMessages.length; i++) {
                const message = sortedMessages[i];
                const lastMessage = sortedMessages[i - 1];
                const messageDate = new Date(message.timestamp);
                const lastMessageDate = lastMessage ? new Date(lastMessage.timestamp) : null;
                const isSameDay = lastMessage ? dateFns.isSameDay(messageDate, lastMessageDate) : false;

                const dateMessage = {
                    ...message,
                    id: `date-${message.id}`,
                    type: 'date',
                    message: dateFns.format(messageDate, 'dd MMM yyyy'),
                };

                // Insert date message if it's the first message or not from the same day as the last message
                if (i === 0 || !isSameDay) {
                    _messages.push(dateMessage);
                }

                _messages.push(message); // Add the actual message
            }

            return _messages;
        };

        // Function to load messages for the room
        const loadRoomMessages = () => {
            // Ensure the user is logged in before loading messages
            return Qiscus.isLogin$()
                .take(1) // Wait until the user is logged in
                .map(() => xs.from(Qiscus.qiscus?.loadComments(roomId))) // Load room messages after login
                .flatten() // Flatten the stream of streams
                .subscribe({
                    next: (loadedMessages: any[]) => {
                        // Format the loaded messages
                        const formattedMessages = loadedMessages.map((msg) => ({
                            id: msg.id,
                            message: msg.message,
                            timestamp: msg.timestamp,
                            status: msg.status,
                            email: msg.email,
                        }));

                        // Apply the message formatting to insert date separators
                        const formattedWithDates = _messageListFormatter(formattedMessages);

                        // Set messages and the "isLoadMoreable" flag
                        const firstMessage = loadedMessages[0] || {};
                        setIsLoadMoreable(firstMessage.comment_before_id !== 0);
                        setMessages(formattedWithDates);
                        flatListRef.current?.scrollToEnd({ animated: true });
                    },
                    error: (err) => console.error('Error loading room messages:', err),
                });
        };

        // Load room info and messages
        const roomSubscription = loadRoomInfo();
        const messageSubscription = loadRoomMessages();

        // Handle Qiscus event streams (new message, read, delivered, typing, online presence)
        const mergedStream = xs.merge(
            Qiscus.newMessage$().map((newMessage: any) => handleNewMessage(newMessage)), // Use Qiscus
            Qiscus.messageRead$().map((event: any) => {
                try {
                    // console.log('read come', event['comment']);

                    // Access event.comment directly, as it might already be an object
                    handleNewMessage(event['comment']);
                } catch (error) {
                    console.error("Error accessing comment:", error);
                }
            }),  // Access 'comment' for message read events
            Qiscus.messageDelivered$().map((event: any) => {
                try {
                    // Access event.comment directly, as it might already be an object
                    console.log('delivered come', event['comment']);
                    handleNewMessage(event['comment']);
                } catch (error) {
                    console.error("Error accessing comment:", error);
                }
            }),  // Access 'comment' for message delivered events
            Qiscus.typing$()
                .filter((typingEvent: any) => String(typingEvent.room_id) === String(roomId))
                .map((typingEvent: any) => handleTyping(typingEvent))
        );

        // Subscribe to the merged streams
        const subscription = mergedStream.subscribe({
            next: () => { },
            error: (error) => console.log("Stream error", error),
        });

        // Clean up the subscriptions on component unmount
        return () => {
            console.log('Unsubscribing from chat room events');
            subscription.unsubscribe();
            roomSubscription.unsubscribe();
            messageSubscription.unsubscribe();
            Qiscus.qiscus.publishOnlinePresence(false);
            Qiscus.qiscus?.exitChatRoom(); // Use Qiscus.qiscus
        };
    }, [roomId]);

    useEffect(() => {
        const updateTitle = async () => {
            if (!room || !Qiscus.currentUser()) return;
            router.setOptions({
                headerTitle: room.name || 'Chat',
            });
        };

        updateTitle();
    }, [room, router]);

    useEffect(() => {
        const presenceSubscription = Qiscus.onlinePresence$()
            .subscribe({
                next: (presence) => handleOnlinePresence(presence),
                error: (error) => console.error('Error in online presence subscription:', error),
            });

        return () => {
            presenceSubscription.unsubscribe();
        };
    }, [room, router]);

    const statusOrder = {
        pending: 1,
        sent: 2,
        failed: 2,
        delivered: 3,
        read: 4,
    };

    // Function to check if the new status has higher precedence
    const shouldUpdateStatus = (currentStatus: string, newStatus: string) => {
        return statusOrder[newStatus] > statusOrder[currentStatus];
    };

    // Handlers for the different events
    const handleNewMessage = (newMessage: Message) => {

        flatListRef.current?.scrollToEnd({ animated: true });
        // Qiscus.qiscus.readComment(roomId, newMessage.id);

        setMessages((prevMessages) => {
            // Check if the message ID already exists in the list
            const messageIndex = prevMessages.findIndex((msg) => msg.unique_temp_id === newMessage.unique_temp_id);

            if (messageIndex !== -1) {
                // If message exists, check if the new status has higher precedence
                const currentMessage = prevMessages[messageIndex];
                if (shouldUpdateStatus(currentMessage.status, newMessage.status)) {
                    // Update the existing message status only if the new status has higher precedence
                    const updatedMessages = [...prevMessages];
                    updatedMessages[messageIndex] = { ...currentMessage, status: newMessage.status };
                    console.log('update status');
                    return updatedMessages;
                }
                // Otherwise, don't update the status
                console.log('not update status');
                return prevMessages;
            }
            // Add the new message if it doesn't already exist
            console.log('not update status and add');
            return [...prevMessages, newMessage];
        });
    };

    const deleteMessage = async (messageId: string, forEveryOne: boolean = false) => {
        try {
            console.log('Deleting message:', messageId, roomId);

            await Qiscus.qiscus?.deleteComment(roomId, ["" + messageId], forEveryOne); // Call Qiscus API to delete the comment
            setMessages((prevMessages) =>
                prevMessages.filter((msg) => msg.id !== messageId) // Remove the message locally
            );
        } catch (error) {
            console.error('Error deleting message:', error);
        }
    };

    // Function to handle long press on a message
    const handleLongPress = (message: Message) => {
        // Show confirmation modal
        setModalVisible(true);
        setSelectedMessage(message);
    };

    // Function to confirm delete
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

    const handleMessageRead = ({ comment }: any) => {
        const commentTimestamp = new Date(comment.timestamp).getTime();

        setMessages((prevMessages) => {
            const updatedMessages = prevMessages.map((msg) => {
                // Update the status of all messages before or at the same timestamp to 'read'
                if (msg.timestamp <= commentTimestamp) {
                    return { ...msg, status: 'read' };
                }
                return msg;
            });

            return updatedMessages;
        });
    };

    // Function to handle when a message is delivered
    const handleMessageDelivered = ({ comment }: any) => {
        const commentTimestamp = new Date(comment.timestamp).getTime();

        setMessages((prevMessages) => {
            const updatedMessages = prevMessages.map((msg) => {
                // Update the status of all messages before or at the same timestamp to 'delivered',
                // but only if they haven't already been marked as 'read'.
                if (msg.timestamp <= commentTimestamp && msg.status !== 'read') {
                    return { ...msg, status: 'delivered' };
                }
                return msg;
            });

            return updatedMessages;
        });
    };

    const handleOnlinePresence = (presence: { isOnline: boolean; lastOnline: string; userId: string }) => {
        const isOnline = presence.isOnline && (presence.userId !== Qiscus.currentUser().email); // Get the online status
        const onlineStatus = isOnline ? 'Online' : `Last seen: ${dateFns.format(new Date(presence.lastOnline), 'PPpp')}`;

        // Update the app bar with the online/offline indicator
        router.setOptions({
            headerRight: () => (
                <View style={styles.onlineIndicatorContainer}>
                    <View style={[styles.indicator, isOnline ? styles.online : styles.offline]} />
                    <Text style={styles.statusText}>{onlineStatus}</Text>
                </View>
            ),
        });
    };

    const handleTyping = (typingEvent: any) => {
        console.log(`${typingEvent.username} is typing...`);
    };

    const prepareMessage = (messageText: string): Message => {
        return Qiscus.qiscus.generateCustomMessage(
            {
                text: messageText,
                type: 'text',
            });
    };

    // Send a message
    const sendMessage = (content: string = messageText) => {
        if (!content.trim()) return;

        setIsSending(true);
        const newMessage = prepareMessage(content);

        setMessages((prevMessages) => [...prevMessages, newMessage]);

        Qiscus.qiscus
            .sendComment(roomId, content, newMessage.unique_temp_id)
            .then((comment) => {
                handleNewMessage(comment);
                setMessageText('');
                setIsSending(false);
                flatListRef.current?.scrollToEnd({ animated: true });
            })
            .catch((error) => {
                newMessage.status = 'failed';
                handleNewMessage(newMessage);
                setIsSending(false);
                try {
                    const errorData = error.response?.data || error;
                    if (errorData.error?.detailed_messages) {
                        console.error('Detailed error:', errorData.error.detailed_messages.join(', '));
                    } else if (errorData.error?.message) {
                        console.error('Error message:', errorData.error.message);
                    }
                } catch (parseError) {
                    console.error('Failed to parse error details:', parseError);
                }
            });
    };

    // Render a chat bubble for each message
    const renderMessage = ({ item }: { item: Message }) => {
        if (item.type === 'date') {
            return (
                <View style={styles.dateMessageContainer}>
                    <Text style={styles.dateMessageText}>{item.message}</Text>
                </View>
            );
        }

        const isMe = item.email === Qiscus.currentUser().email; // Check if the message is from the current user
        return (
            <TouchableOpacity
                onLongPress={() => handleLongPress(item)} // Trigger long press action
                style={[
                    styles.messageContainer,
                    isMe ? styles.myMessageContainer : styles.otherMessageContainer,
                ]}
            >
                <Text style={isMe ? styles.myMessageText : styles.otherMessageText}>
                    {item.message}
                </Text>
                {isMe && <MessageStatus status={item.status} />}
            </TouchableOpacity>
        );
    };

    const pickAndUploadImage = async () => {
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
            alert("Permission to access camera roll is required!");
            return;
        }

        const pickerResult = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            quality: 1,
        });

        if (pickerResult.assets && pickerResult.assets.length > 0) {
            setIsUploading(true);
            const file = {
                uri: pickerResult.assets[0].uri,
                name: 'photo.jpg',
                type: 'image/jpeg',
            };

            Qiscus.qiscus.upload(file, (error, progress, fileURL) => {
                if (error) {
                    console.error("Error uploading image:", error);
                    setIsUploading(false);
                    return;
                }
                if (progress) {
                    console.log(`Upload progress: ${progress.percent}%`);
                }
                if (fileURL) {
                    setFileURL(fileURL); // Set the file URL after upload
                    setIsCaptionModalVisible(true); // Open caption modal
                    setIsUploading(false);
                }
            });
        }
    };

    const handleSendImage = () => {
        if (fileURL) {
            const messageContent = caption.trim() ? `${caption}\n${fileURL}` : `photo.jpg\n${fileURL}`;
            sendMessage(messageContent);
            setCaption(''); // Clear the caption input
            setFileURL(null); // Clear the file URL after sending
            setIsCaptionModalVisible(false); // Close the modal
        }
    };


    return (
        <KeyboardAvoidingView
            style={styles.container}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 20} // Adjust offset for keyboard
        >
            <FlatList
                ref={flatListRef}
                data={messages}
                keyExtractor={(item, index) => `${item.id}-${index}`} // Ensure unique keys
                renderItem={renderMessage}
                contentContainerStyle={styles.messageListContainer}
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
                showsVerticalScrollIndicator={false}
            />

            <Modal
                visible={isModalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalDeleteContainer}>
                        <Text style={styles.modalDeleteTitle}>Delete Message</Text>
                        <Text style={styles.modalText}>Are you sure you want to delete this message?</Text>
                        <View style={styles.modalDeleteButtons}>
                            <Button title="Cancel" onPress={() => setModalVisible(false)} />
                            <Button title="Delete" onPress={confirmDelete} />
                            <Button title="Delete for Everyoone" onPress={confirmDeleteEveryone} />
                        </View>
                    </View>
                </View>
            </Modal>


            <Modal
                animationType="slide"
                transparent={true}
                visible={isCaptionModalVisible}
                onRequestClose={() => setIsCaptionModalVisible(false)}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Add a caption</Text>
                        {fileURL && <Image source={{ uri: fileURL }} style={styles.imagePreview} />}
                        <TextInput
                            style={styles.modalInput}
                            placeholder="Enter caption (optional)"
                            value={caption}
                            onChangeText={setCaption}
                        />
                        <View style={styles.modalButtons}>
                            <Button title="Cancel" onPress={() => setIsCaptionModalVisible(false)} />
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
                <TouchableOpacity style={styles.photoButton} onPress={pickAndUploadImage} disabled={isUploading}>
                    <Text style={styles.photoButtonText}>{isUploading ? "Uploading..." : "Photo"}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.sendButton, { opacity: isSending || !messageText.trim() ? 0.6 : 1 }]}
                    onPress={() => sendMessage()}
                    disabled={isSending || !messageText.trim()}
                >
                    <Text style={styles.sendButtonText}>{isSending ? 'Sending...' : 'Send'}</Text>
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
        backgroundColor: 'rgba(0, 0, 0, 0.5)', // Semi-transparent background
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
        paddingBottom: 20, // Add some padding to the bottom so the last message isn't covered by the input
    },
    dateMessageContainer: {
        justifyContent: 'center',
        alignItems: 'center',
        marginVertical: 5, // Space between date and other messages
    },
    dateMessageText: {
        fontSize: 12, // Smaller font size
        color: 'gray', // Gray color
        textAlign: 'center', // Centered text
    },

    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    messageList: {
        flex: 1,
        paddingHorizontal: 10,
    },
    messageContainer: {
        maxWidth: '75%',
        borderRadius: 15,
        padding: 10,
        marginVertical: 5,
    },
    otherMessageContainer: {
        backgroundColor: '#e0e0e0', // White/Gray bubble for "other"
        alignSelf: 'flex-start',
    },
    myMessageContainer: {
        backgroundColor: '#1E90FF', // Blue bubble for "me"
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
    iconStatus: {
        width: 16,
        height: 16,
        marginLeft: 5, // Space between text and status icon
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
