// Konfigurasi SDK Firebase LBB Immanuel
const firebaseConfig = {
    apiKey: "AIzaSyC04h_Aaz9I9WncNeEWc8A5cEKajmIEDVs",
    authDomain: "cbt-lbb-immanuel.firebaseapp.com",
    databaseURL: "https://cbt-lbb-immanuel-default-rtdb.firebaseio.com",
    projectId: "cbt-lbb-immanuel",
    storageBucket: "cbt-lbb-immanuel.firebasestorage.app",
    messagingSenderId: "79589552415",
    appId: "1:79589552415:web:20fb83aa055ec156cfc02a"
};

// Inisialisasi Firebase jika belum diinisialisasi
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

// Ekspos referensi database secara global
const db = firebase.database();
console.log("Firebase Realtime Database initialized successfully.");
