import xs, { Stream } from 'xstream';
import mitt from 'mitt';
import { Platform } from 'react-native';
import QiscusSDK from 'qiscus-sdk-core'; 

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
const appId = 'ayosrc-tzvpgcnxyliz1g';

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
    getFileExtension(name.toLowerCase())
  );

export function init(): void {
  console.log('initiate qiscus');
  qiscus.init({
    AppId: appId,
    options: {
      loginSuccessCallback(authData: AuthData) {
        event.emit('event', { kind: 'login-success', data: authData });
      },
      newMessagesCallback(messages: Message[]) {
        messages.forEach((message) => {
          event.emit('event', { kind: 'new-message', data: message });
        });
      },
      presenceCallback(data: PresenceData) {
        const [isOnline, lastOnlineStr] = data.split(':');
        const lastOnline = new Date(Number(lastOnlineStr));
        event.emit('event', {
          kind: 'online-presence',
          data: { isOnline: isOnline === '1', lastOnline },
        });
      },
      commentReadCallback(data: any) {
        event.emit('event', { kind: 'comment-read', data });
      },
      commentDeliveredCallback(data: any) {
        event.emit('event', { kind: 'comment-delivered', data });
      },
      typingCallback(data: any) {
        event.emit('event', { kind: 'typing', data });
      },
      chatRoomCreatedCallback(data: any) {
        event.emit('event', { kind: 'chat-room-created', data });
      },
    },
  });
}

export const currentUser = () => qiscus.userData;
export const login$ = () =>
  event$.filter((it) => it.kind === 'login-success').map((it) => it.data);
export const isLogin$ = () =>
  xs
    .periodic(300)
    .map(() => qiscus.isLogin)
    .compose(distinct)
    .filter((it) => it === true);
export const newMessage$ = () =>
  event$.filter((it) => it.kind === 'new-message').map((it) => it.data);
export const messageRead$ = () =>
  event$.filter((it) => it.kind === 'comment-read').map((it) => it.data);
export const messageDelivered$ = () =>
  event$.filter((it) => it.kind === 'comment-delivered').map((it) => it.data);
export const onlinePresence$ = () =>
  event$.filter((it) => it.kind === 'online-presence').map((it) => it.data);
export const typing$ = () =>
  event$.filter((it) => it.kind === 'typing').map((it) => it.data);

export function setDeviceToken(token: string): Promise<any> {
  console.log('qiscus.isLogin', qiscus.isLogin);
  console.log('qiscus.userData', qiscus.userData);
  console.log('data qiscus token', token);

  return qiscus.registerDeviceToken(token);
}
