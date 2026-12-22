// Σύνδεση με Firebase: ζωντανή ανάγνωση για όλους, εγγραφή μόνο για τον διαχειριστή.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword, signOut,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, deleteField, writeBatch,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

export function openStore(config) {
  const { emulator, ...options } = config; // emulator: μόνο για τα τεστ
  const app = initializeApp(options);
  const auth = getAuth(app);
  // Τοπικό αντίγραφο: αν χαθεί το σήμα στο γήπεδο, οι αλλαγές φεύγουν μόλις επανέλθει.
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }

  const players = collection(db, 'players');
  const nightRef = (date) => doc(db, 'nights', date);
  const watch = (name, onData, onError) => onSnapshot(collection(db, name), { includeMetadataChanges: true }, (snap) => {
    onData(snap.docs.map((d) => ({ id: d.id, ...d.data() })), snap.metadata.fromCache);
  }, onError);

  return {
    watchPlayers: (onData, onError) => watch('players', onData, onError),
    watchNights: (onData, onError) => watch('nights', onData, onError),
    watchAdmin: (cb) => onAuthStateChanged(auth, (user) => cb(Boolean(user))),
    signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
    signOut: () => signOut(auth),

    seedPlayers(names) {
      const batch = writeBatch(db);
      // Σταθερά id, ώστε μια διπλή εκτέλεση να μη φτιάξει διπλούς παίκτες.
      names.forEach((name, i) => batch.set(doc(players, `base-${i + 1}`), { name, order: i + 1 }));
      return batch.commit();
    },
    addPlayer(name) {
      const ref = doc(players);
      return { id: ref.id, saved: setDoc(ref, { name, order: Date.now() }) };
    },
    saveNight: (night) => setDoc(nightRef(night.date), night),
    deleteNight: (date) => deleteDoc(nightRef(date)),
    // Γράφει μόνο το ένα πεδίο, ώστε δύο συσκευές να μη σβήνουν η μία τα σκορ της άλλης.
    setScore: (date, matchId, side, value) =>
      updateDoc(nightRef(date), { [`matches.${matchId}.${side}`]: value }),
    addMatch: (date, match) =>
      updateDoc(nightRef(date), { [`matches.x${Date.now()}`]: match }),
    removeMatch: (date, matchId) =>
      updateDoc(nightRef(date), { [`matches.${matchId}`]: deleteField() }),
  };
}
