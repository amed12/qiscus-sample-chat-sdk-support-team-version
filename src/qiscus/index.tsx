import xs, {Stream} from 'xstream';
import mitt from 'mitt';
import {Platform} from 'react-native';
import QiscusSDK from 'qiscus-sdk-core';
import PushNotification from 'react-native-push-notification';

// Define types for the QiscusSDK and event types
type AuthData = any;
type Message = any;
type PresenceData = string;
type EventData = {
  kind: string;
  data: any;
};

type DocumentPickerResponse = any;

// Creating the distinct function with proper typing
function distinct<T>(stream: Stream<T>): Stream<T> {
  let subscription: any = null;
  let lastData: T | null = null;

  return xs.create<T>({
    start(listener) {
      subscription = stream.subscribe({
        next(data) {
          if (data === lastData) {
            return;
          }
          lastData = data;
          listener.next(data);
        },
        error(error) {
          listener.error(error);
        },
        complete() {
          listener.complete();
        },
      });
    },
    stop() {
      subscription?.unsubscribe();
    },
  });
}

export const qiscus = new QiscusSDK();
const appId = 'qchatsdk--8jb2jltcwkm';

const event = mitt();

// Create the event stream
export const event$ = xs.create<EventData>({
  start(listener) {
    event.on('event', (data: EventData | undefined) => {
      // Handle the case when data is undefined
      if (data !== undefined) {
        listener.next({
          kind: data.kind,
          data: data.data,
        });
      } else {
        console.warn('Received undefined event data');
      }
    });
  },
  stop() {
    // Perform any cleanup if necessary
  },
});

// Define utility function types
export const getFileExtension = (name: string | undefined): string =>
  name?.slice((Math.max(0, name.lastIndexOf('.')) || Infinity) + 1) || '';

export const SupportImageType: string[] = ['png', 'jpg', 'jpeg', 'gif'];
export const SupportVideoType: string[] =
  Platform.OS === 'android' ? ['mp4'] : ['mp4', 'mov'];

export const isImageFile = (name: string): boolean => {
  return SupportImageType.includes(getFileExtension(name.toLowerCase()));
};

export const isVideoFile = (name: string): boolean => {
  return SupportVideoType.includes(getFileExtension(name.toLowerCase()));
};

export const SupportDocumentType: string[] = [
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'odp',
  'ods',
  'odt',
  'pdf',
  'apk',
];

export const isUnSupportFileType = (name: string): boolean =>
  !SupportImageType.concat(SupportVideoType, SupportDocumentType).includes(
    getFileExtension(name.toLowerCase()),
  );

export function init(): void {
  console.log('initiate qiscus');
  qiscus.init({
    AppId: appId,
    options: {
      debugMode: true,
      loginSuccessCallback: async authData => {
        event.emit('event', {kind: 'login-success', data: authData});
        console.log('Successfully logged in:', authData);

        // Configure push notifications after successful login
        if (Platform.OS !== 'web') {
          try {
            PushNotification.configure({
              onRegister: function (token) {
                console.log('FCM TOKEN:', token);
                setDeviceToken(token.token)
                  .then(() =>
                    console.log('Device token registered successfully'),
                  )
                  .catch(error =>
                    console.error('Failed to register device token:', error),
                  );
              },
              onNotification: function (notification) {
                console.log('NOTIFICATION:', notification);
              },
              permissions: {
                alert: true,
                badge: true,
                sound: true,
              },
              popInitialNotification: true,
              requestPermissions: true,
            });
          } catch (error) {
            console.error('Failed to configure push notifications:', error);
          }
        }
      },
      loginErrorCallback: error => {
        console.error('Login failed:', error);
        event.emit('event', {kind: 'login-error', data: error});
      },
      newMessagesCallback: messages => {
        messages.forEach((message: any) => {
          event.emit('event', {kind: 'new-message', data: message});
          console.log('New message come:', message);
        });
      },
      commentDeliveredCallback: messages => {
        console.log('Message delivered:', messages);
        event.emit('event', {kind: 'comment-delivered', data: messages});
      },
      commentReadCallback: messages => {
        console.log('Message read:', messages);
        event.emit('event', {kind: 'comment-read', data: messages});
      },
      presenceCallback: (data, userId) => {
        const [isOnline, lastOnline] = data.split(':');
        event.emit('event', {
          kind: 'online-presence',
          data: {
            userId,
            isOnline: isOnline === '1',
            lastOnline: new Date(Number(lastOnline)),
          },
        });
      },
      typingCallback: data => {
        console.log(`${data.username} is typing...`);
        event.emit('event', {kind: 'typing', data});
      },
      onReconnectCallback: data => {
        console.log('Reconnected:', JSON.stringify(data));
      },
      commentDeletedCallback: data => {
        console.log('Comment deleted:', data);
        event.emit('event', {kind: 'comment-deleted', data});
      },
      roomClearedCallback: data => {
        console.log('Room cleared:', data);
        event.emit('event', {kind: 'room-cleared', data});
      },
      roomChangedCallback: data => {
        console.log('Room changed:', data);
        event.emit('event', {kind: 'room-changed', data});
      },
    },
  });
}

export const currentUser = () => qiscus.userData;
export const login$ = () =>
  event$.filter(it => it.kind === 'login-success').map(it => it.data);
export const isLogin$ = () =>
  xs
    .periodic(300)
    .map(() => qiscus.isLogin)
    .compose(distinct)
    .filter(it => it === true);
export const newMessage$ = () =>
  event$.filter(it => it.kind === 'new-message').map(it => it.data);
export const messageRead$ = () =>
  event$.filter(it => it.kind === 'comment-read').map(it => it.data);
export const messageDelivered$ = () =>
  event$.filter(it => it.kind === 'comment-delivered').map(it => it.data);
export const onlinePresence$ = () =>
  event$.filter(it => it.kind === 'online-presence').map(it => it.data);
export const typing$ = () =>
  event$.filter(it => it.kind === 'typing').map(it => it.data);

export function setDeviceToken(token: string): Promise<any> {
  console.log('qiscus.isLogin', qiscus.isLogin);
  console.log('qiscus.userData', qiscus.userData);
  console.log('data qiscus token', token);

  return qiscus.registerDeviceToken(token);
}
