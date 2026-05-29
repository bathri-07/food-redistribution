// assets/js/firebase-init.js

const firebaseConfig = {
  apiKey:            "AIzaSyDRYA6dTgn7vwuvBl9ZNHs6V0svkPJkHDw",
  authDomain:        "foodshare-d85d3.firebaseapp.com",
  projectId:         "foodshare-d85d3",
  storageBucket:     "foodshare-d85d3.firebasestorage.app",
  messagingSenderId: "874620133346",
  appId:             "1:874620133346:web:02ddbfae88f8d60d0f23bb"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const db = firebase.firestore();

// Global App namespace for modules
window.App = window.App || {};
App.currentUser = null;
App.isAuthenticating = false;
