import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient || Platform.OS === 'web';

// expo-notifications registers an internal push-token listener the moment
// the module is imported, which crashes on Android in Expo Go (remote push
// support was removed from Expo Go in SDK 53 -- see
// https://docs.expo.dev/develop/development-builds/introduction/). A
// try/catch around our own function calls doesn't help since the crash
// happens at import time, before any of our code runs -- so we use a
// conditional require() (deferred at runtime, unlike a static import,
// which Metro would hoist and evaluate unconditionally) to avoid loading
// the module at all when running inside Expo Go.
let Notifications: typeof import('expo-notifications') | null = null;
if (!isExpoGo) {
  Notifications = require('expo-notifications');
  Notifications!.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (isExpoGo || !Notifications) {
    return null;
  }
  if (!Device.isDevice) {
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    return null;
  }

  try {
    const tokenResponse = await Notifications.getExpoPushTokenAsync();
    return tokenResponse.data;
  } catch (error) {
    console.warn('Could not get push token:', error);
    return null;
  }
}
