
// Fix: Import initializeApp from @firebase/app to resolve 'no exported member' error in some environments
import { initializeApp } from '@firebase/app';
// Using @firebase/auth to resolve missing named export issues in some environments
import { getAuth } from '@firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Working Firebase configuration provided by the user
const firebaseConfig = {
  apiKey: "AIzaSyAVeuMJx3ddJ7q2h3Rcb5w12lfxkRyflAo",
  authDomain: "all-firebase-8e874.firebaseapp.com",
  databaseURL: "https://all-firebase-8e874-default-rtdb.firebaseio.com",
  projectId: "all-firebase-8e874",
  storageBucket: "all-firebase-8e874.firebasestorage.app",
  messagingSenderId: "737418702503",
  appId: "1:737418702503:web:a9360e5c54b1e8d2fdf582",
  measurementId: "G-5H81Z32SZD"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
