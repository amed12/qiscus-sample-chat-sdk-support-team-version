import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    FlatList,
    TextInput,
    Button,
    Text,
    StyleSheet,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import * as Qiscus from '../../qiscus'; // Refactored import for Qiscus
import { useLocalSearchParams } from 'expo-router';
import xs from 'xstream';
import * as dateFns from 'date-fns';

interface Message {
    id: string;
    message: string;
    type: string;
    sender: string; // e.g., 'me' or 'other'
}

const ChatRoomScreen: React.FC = () => {
    const params = useLocalSearchParams();
    const { roomId } = params; // Assuming roomId is passed as a parameter
    const [messages, setMessages] = useState<Message[]>([]); // Store the list of messages
    const [messageText, setMessageText] = useState<string>(''); // Store the input message
    const [isSending, setIsSending] = useState<boolean>(false);
    const [room, setRoom] = useState<any>(null);
    const [isLoadMoreable, setIsLoadMoreable] = useState<boolean>(true);
    const flatListRef = useRef<FlatList>(null);

    useEffect(() => {
        // Function to load room information
        const loadRoomInfo = () => {
            // Ensure the user is logged in before loading room info
            return Qiscus.isLogin$()
                .take(1) // Wait until the user is logged in
                .map(() => xs.from(Qiscus.qiscus?.getRoomById(roomId))) // Get room info after login
                .flatten() // Flatten the stream of streams
                .subscribe({
                    next: (roomData) => {
                        setRoom(roomData);
                    },
                    error: (err) => console.error('Error loading room info:', err),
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
                            sender: msg.email === Qiscus.currentUser().email ? 'me' : 'other',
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
            Qiscus.messageRead$().map((message: any) => handleMessageRead(message)), // Use Qiscus
            Qiscus.messageDelivered$().map((message: any) => handleMessageDelivered(message)), // Use Qiscus
            Qiscus.onlinePresence$().map((presence: any) => handleOnlinePresence(presence)), // Use Qiscus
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
            subscription.unsubscribe();
            roomSubscription.unsubscribe();
            messageSubscription.unsubscribe();
            Qiscus.qiscus?.exitChatRoom(); // Use Qiscus.qiscus
        };
    }, [roomId]);

    // Handlers for the different events
    const handleNewMessage = (newMessage: any) => {
        console.log("New message received:", newMessage);

        flatListRef.current?.scrollToEnd({ animated: true });

        const formattedMessage: Message = {
            id: newMessage.id,
            message: newMessage.message,
            type: newMessage.type,
            sender: newMessage.email === Qiscus.currentUser().email ? 'me' : 'other', // Use Qiscus.qiscus
        };

        setMessages((prevMessages) => {
            // Check if the message ID already exists in the list
            const messageIndex = prevMessages.findIndex((msg) => msg.id === newMessage.id);

            if (messageIndex !== -1) {
                // Update the existing message
                const updatedMessages = [...prevMessages];
                updatedMessages[messageIndex] = formattedMessage;
                return updatedMessages;
            }

            // Add the new message if it doesn't already exist
            return [...prevMessages, formattedMessage];
        });
    };

    const handleMessageRead = (message: any) => {
        console.log("Message read:", message);
    };

    const handleMessageDelivered = (message: any) => {
        console.log("Message delivered:", message);
    };

    const handleOnlinePresence = (presence: any) => {
        console.log("Online presence:", presence);
    };

    const handleTyping = (typingEvent: any) => {
        console.log(`${typingEvent.username} is typing...`);
    };

    // Send a message
    const sendMessage = () => {
        if (!messageText.trim()) return;

        setIsSending(true);

        Qiscus.qiscus // Use Qiscus.qiscus
            .sendComment(roomId, messageText)
            .then((comment) => {
                console.log('Message sent:', comment);
                setMessageText('');
                setIsSending(false);
                flatListRef.current?.scrollToEnd({ animated: true });
            })
            .catch((error) => {
                console.error('Failed to send message:', error);
                setIsSending(false);
            });
    };

    // Render a chat bubble for each message
    const renderMessage = ({ item }: { item: Message }) => {
        if (item.type === 'date') {
            // If the message is of type 'date', center it with specific styles
            return (
                <View style={styles.dateMessageContainer}>
                    <Text style={styles.dateMessageText}>{item.message}</Text>
                </View>
            );
        }

        const isMe = item.sender === 'me';
        return (
            <View
                style={[
                    styles.messageContainer,
                    isMe ? styles.myMessageContainer : styles.otherMessageContainer,
                ]}
            >
                <Text style={isMe ? styles.myMessageText : styles.otherMessageText}>
                    {item.message}
                </Text>
            </View>
        );
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 20} // Adjust offset for keyboard
        >
            <FlatList
                ref={flatListRef}
                data={messages}
                keyExtractor={(item) => item.id}
                renderItem={renderMessage}
                contentContainerStyle={styles.messageListContainer} // Add padding to the bottom
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
            />
    
            <View style={styles.inputContainer}>
                <TextInput
                    style={styles.input}
                    placeholder="Type your message..."
                    value={messageText}
                    onChangeText={setMessageText}
                />
                <TouchableOpacity
                    style={[styles.sendButton, { opacity: isSending || !messageText.trim() ? 0.6 : 1 }]}
                    onPress={sendMessage}
                    disabled={isSending || !messageText.trim()}
                >
                    <Text style={styles.sendButtonText}>{isSending ? 'Sending...' : 'Send'}</Text>
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );    
};

const styles = StyleSheet.create({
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
    myMessageContainer: {
        backgroundColor: '#e0e0e0', // White/Gray bubble for "me"
        alignSelf: 'flex-end',
    },
    otherMessageContainer: {
        backgroundColor: '#1E90FF', // Blue bubble for "other"
        alignSelf: 'flex-start',
    },
    myMessageText: {
        color: '#000',
    },
    otherMessageText: {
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
});

export default ChatRoomScreen;
