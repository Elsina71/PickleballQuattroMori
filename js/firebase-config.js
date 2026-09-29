// Identificativi pubblici del progetto Firebase (non sono segreti: la sicurezza è nelle regole del database).
export const firebaseConfig = {
  apiKey: 'AIzaSyD79NmAoF8Duy4n9W4X6YAEwyDDl0AUUCI',
  authDomain: 'pickleball-quattromori.firebaseapp.com',
  projectId: 'pickleball-quattromori',
  storageBucket: 'pickleball-quattromori.firebasestorage.app',
  messagingSenderId: '101600997159',
  appId: '1:101600997159:web:8fd3d1d9433c4123fac302'
};

// Amministratori principali (UID; devono coincidere con firestore.rules). Altri amministratori: raccolta "admins",
// gestita dall'app (Amministrazione → Utenti).
export const mainAdminUids = ['Pu0RJkGBqOStqBR2IRzpsieBeqw2'];
