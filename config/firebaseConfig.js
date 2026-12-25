// config/firebaseConfig.js
import { initializeApp, getApps } from 'firebase/app';
import { initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
import { getDatabase } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Firebase configuration Through Google
const firebaseConfig = {
  apiKey: 'AIzaSyCtZ0DM_AJ4xCthLsdxIXTYGdOmdTDyqlQ',
  authDomain: 'triviadare-92612.firebaseapp.com',
  databaseURL: 'https://triviadare-92612-default-rtdb.firebaseio.com',
  projectId: 'triviadare-92612',
  storageBucket: 'triviadare-92612.firebasestorage.app',
  messagingSenderId: '387771805925',
  appId: '1:387771805925:web:372e4a956fb8cfbdd9e40c',
};

// Initialize Firebase app
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Initialize Auth with AsyncStorage persistence
let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (error) {
  if (error?.code === 'auth/already-initialized') {
    auth = getAuth(app);
  } else {
    console.warn('[Firebase Config] Falling back to default getAuth:', error);
    auth = getAuth(app);
  }
}

// Initialize Database
const database = getDatabase(app);

export { app, auth, database };