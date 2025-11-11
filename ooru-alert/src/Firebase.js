import { initializeApp } from "firebase/app";
import { getAuth, getIdToken, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCO5LGWaX4B4eeT2C1sfoHlMetuzliUVv0",
  authDomain: "ooru-alert-5555c.firebaseapp.com",
  projectId: "ooru-alert-5555c",
  storageBucket: "ooru-alert-5555c.firebasestorage.app",
  messagingSenderId: "707351309609",
  appId: "1:707351309609:web:3d44fb7f93edd9d0049b38"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
const user = auth.currentUser;
if (user) {
  getIdToken(user).then((idToken) => {
    console.log("ID Token:", idToken);
  });
}
export const db = getFirestore(app);
export const storage = getStorage(app);
export const provider = new GoogleAuthProvider();
