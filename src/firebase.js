import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Replace these values with your Firebase project's Web App config.
const firebaseConfig = {
  apiKey: "AIzaSyC0onfsmKHEoKNo68WACDG4F1xvm_zZ6hE",
  authDomain: "aloha-social-ff6b8.firebaseapp.com",
  projectId: "aloha-social-ff6b8",
  storageBucket: "aloha-social-ff6b8.firebasestorage.app",
  messagingSenderId: "681553620528",
  appId: "1:681553620528:web:bda0786272e33a9753c7f5",
  measurementId: "G-SPL7NYJTX6"
};
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
