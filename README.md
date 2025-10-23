# Support Chat SDK Sample - React Native

A chat application built with React Native and Qiscus SDK, fully migrated from Expo to pure React Native.

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18
- Ruby >= 2.6.10 (for iOS)
- Xcode (for iOS development)
- Android Studio (for Android development)
- CocoaPods (for iOS dependencies)

### Installation

1. **Install dependencies:**
```bash
npm install
```

2. **Install iOS dependencies:**
```bash
cd ios
bundle install
bundle exec pod install
cd ..
```

### Running the App

**iOS:**
```bash
npm run ios
```

**Android:**
```bash
npm run android
```

**Start Metro Bundler:**
```bash
npm start
```

## 📱 Features

- User authentication with Qiscus
- Real-time chat messaging
- Room/conversation list
- Group chat creation
- Image sharing
- Message status (sent, delivered, read)
- Online presence indicators
- Push notifications support

## 🏗️ Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── AnimatedSending.tsx
│   ├── MessageStatus.tsx
│   ├── RoomItem.tsx
│   └── Toolbar.tsx
├── qiscus/             # Qiscus SDK integration
│   └── index.tsx
└── screens/            # Screen components
    ├── ChatRoomScreen.tsx
    ├── HomeScreen.tsx
    └── RoomListScreen.tsx
```

## 🔧 Configuration

### Push Notifications

The app uses `react-native-push-notification` for push notifications. Configure FCM for Android and APNs for iOS.

### Image Picker

Add the following permissions to your iOS `Info.plist`:

```xml
<key>NSPhotoLibraryUsageDescription</key>
<string>We need access to your photo library to send images</string>
<key>NSCameraUsageDescription</key>
<string>We need access to your camera to take photos</string>
```

## 📦 Main Dependencies

- **React Native**: 0.76.1
- **React Navigation**: ^6.1.18
- **Qiscus SDK Core**: ^2.12.5
- **React Native Image Picker**: ^7.1.2
- **React Native Push Notification**: ^8.1.1
- **Date-fns**: ^4.1.0

## 🛠️ Development

### Clean Build

**iOS:**
```bash
cd ios
rm -rf Pods Podfile.lock
bundle exec pod install
cd ..
```

**Android:**
```bash
cd android
./gradlew clean
cd ..
```

### Reset Metro Cache
```bash
npm start -- --reset-cache
```

## 📝 Scripts

- `npm run android` - Run on Android
- `npm run ios` - Run on iOS
- `npm start` - Start Metro bundler
- `npm run lint` - Run ESLint
- `npm test` - Run tests

## 🔄 Migration from Expo

This project was fully migrated from Expo to pure React Native. See [MIGRATION_SUMMARY.md](./MIGRATION_SUMMARY.md) for details.

## 📄 License

Private

## 🤝 Contributing

This is a sample project for demonstration purposes.
