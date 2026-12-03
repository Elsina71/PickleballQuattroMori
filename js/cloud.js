// Collegamento a Firebase: database condiviso in tempo reale e accesso degli utenti.
//
// Raccolte:
//   data/settings        impostazioni del circolo, campi, tipologie di torneo (pubblico, scrive l'admin)
//   data/articoli        spazio editoriale della home (due articoli con foto)
//   players/{id}         nome, cognome, sesso (pubblico; ognuno modifica il proprio)
//   users/{uid}          email, telefono, stile grafico (privato: l'interessato e gli admin)
//   admins/{uid}         amministratori
//   bookings/{data_campo_ora}  un documento per ogni mezz'ora prenotata (gid = prenotazione di appartenenza)
//   prove/{id}           richieste «Voglio provare» (chiunque, anche senza account, le crea; le legge solo l'admin)
//   notifiche/{id}       avvisi di prenotazioni modificate o cancellate (destinatario: utente o "admins")
//   courses/{id}, enrollments/{corso_utente}   corsi e iscrizioni
//   tournaments/{id}, entries/{id}             tornei e iscrizioni ai tornei
//   partite/{id}         «Cerca partita»: partite aperte dai soci (giorno, ora, campo, quanti ne mancano, livelli, genere,
//                        accettati); le vedono i soci collegati. Il campo si prenota solo quando la partita è completa o chiusa.
//   partiteRisp/{partita_utente}  proposte per una partita: le vedono chi si propone e chi ha aperto la partita
//   archivio/{a01…}      tornei conclusi da più di 3 mesi, con le loro iscrizioni, raccolti in pochi documenti
//                        (si leggono con poche letture invece di una per torneo e una per iscrizione)
//   meetups/{id}         meetup (gioco libero organizzato dall'admin: giorno, orario, campi, gruppi per campo) — pubblici
//   meetupIscr/{meetup_utente}  iscrizioni ai meetup (livello dichiarato, stato, livello e campo decisi dall'admin): l'interessato e gli admin
//   amichevoli/{id}      partite amichevoli (scoresheet libero salvato): le vede chi ha giocato (vis = uid dei soci + chi l'ha creata)
import { initializeApp, deleteApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  doc, collection, onSnapshot, setDoc, deleteDoc, getDoc, getDocs, addDoc, query, where, getCountFromServer, updateDoc
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getFunctions, httpsCallable, connectFunctionsEmulator } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js';
import {
  getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, sendPasswordResetEmail, sendEmailVerification, signInWithCustomToken, GoogleAuthProvider, signInWithPopup, signInWithRedirect
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { firebaseConfig, mainAdminUids } from './firebase-config.js';

// Emulatore locale (solo per le prove sul computer: aprire la pagina con ?emulatore).
const useEmulator = ['localhost', '127.0.0.1'].includes(location.hostname) && /[?&]emulatore\b/.test(location.search);

const app = initializeApp(useEmulator ? Object.assign({}, firebaseConfig, { projectId: 'demo-pickleball' }) : firebaseConfig);
let db;
try {
  // Cache locale: l'app funziona anche con connessione debole e invia le modifiche appena torna la rete.
  db = initializeFirestore(app, useEmulator ? {} : { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
} catch (e) {
  db = initializeFirestore(app, {});
}
const auth = getAuth(app);
auth.languageCode = 'it';
// programmi sul server (functions/): accesso con il codice personale
const fns = getFunctions(app, 'europe-west1');
if (useEmulator) {
  connectFunctionsEmulator(fns, '127.0.0.1', 5001);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}

let user = null, isAdmin = false;
const isMain = id => mainAdminUids.includes(id);

// ---------- dati ricevuti dal database ----------

const raw = { amichevoli: {}, referti: {}, refertoCur: null, scorers: {}, articoli: null, settings: null, players: {}, users: {}, admins: new Set(), tourAdmins: new Set(), bookings: {}, courses: {}, enrollments: {}, tournaments: {}, entries: {}, notifiche: {}, meetups: {}, meetupIscr: {}, archivio: {}, partite: {}, prMie: {}, prMiePartite: {}, prove: {} };
const loaded = new Set();
const NEEDED = ['settings', 'players', 'bookings', 'courses', 'enrollments', 'tournaments', 'entries', 'meetups', 'archivio'];

const refresh = () => window.App && window.App.refresh();

let lastError = null;

function onError(err) {
  console.error(err);
  lastError = (err && (err.code || err.message)) || 'errore';
  if (window.App) window.App.error(err);
}

// Ricostruisce lo stato dell'app a partire dai documenti ricevuti.
function rebuild() {
  const st = Store.state;
  const set = raw.settings || {};
  st.settings = Object.assign(Store.defaultSettings(), set.settings || {});
  st.courts = (set.courts || []).map(Store.normCourt);
  st.articoli = raw.articoli || [];
  st.categories = set.categories || [];
  st.users = Object.entries(raw.players).map(([id, p]) => {
    const priv = raw.users[id] || {};
    return {
      id, nome: p.nome || '', cognome: p.cognome || '', sesso: p.sesso || '', iscritto: !!p.iscritto,
      email: priv.email || '', tel: priv.tel || '', tema: priv.tema || '', verificata: !!priv.verificata, approvato: !!priv.approvato, livello: Number(priv.livello) || 0,
      codice: priv.codice || '', soloCodice: !!priv.soloCodice,
      role: isMain(id) || raw.admins.has(id) || (user && id === user.uid && isAdmin) ? 'admin'
        : raw.tourAdmins.has(id) || (user && id === user.uid && isTourAdmin) ? 'tornei' : 'user'
    };
  });
  st.bookings = groupBookings(raw.bookings);
  st.referti = Object.entries(raw.referti).map(([id, r]) => unpackRef(id, r));
  st.amichevoli = Object.entries(raw.amichevoli).map(([id, a]) => Object.assign({}, a, { id }));
  st.scorers = Object.entries(raw.scorers).map(([id, x]) => Object.assign({}, x, { id })).sort((a, b) => String(a.campo).localeCompare(String(b.campo), undefined, { numeric: true }));
  st.prove = Object.entries(raw.prove).map(([id, x]) => Object.assign({ id }, x)).sort((a, b) => (b.at || 0) - (a.at || 0));
  st.notifiche = Object.entries(raw.notifiche).map(([id, n]) => Object.assign({ id }, n)).sort((a, b) => (b.at || 0) - (a.at || 0));
  const enr = Object.values(raw.enrollments).sort((a, b) => (a.at || 0) - (b.at || 0));
  st.courses = Object.entries(raw.courses).map(([id, c]) => Object.assign(JSON.parse(c.json), { id, iscritti: enr.filter(e => e.courseId === id).map(e => e.userId) }));
  const iscr = Object.values(raw.meetupIscr).sort((a, b) => (a.at || 0) - (b.at || 0));
  st.meetups = Object.entries(raw.meetups).map(([id, m]) => Object.assign(JSON.parse(m.json), { id, iscr: iscr.filter(x => x.mid === id).map(x => Object.assign({}, x)) }));
  const entries = Object.entries(raw.entries).map(([id, e]) => ({ id, tid: e.tid, p1: e.p1 || null, p2: e.p2 || null, guest: e.guest || null, livello: e.livello || null }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  st.tournaments = Object.entries(raw.tournaments).map(([id, t]) => Logic.normalize(Object.assign(JSON.parse(t.json), {
    id, entries: entries.filter(e => e.tid === id).map(({ tid, ...e }) => e)
  })));
  // Cerca partita: partite e proposte (le mie e quelle per le partite che ho aperto)
  const risp = Object.assign({}, raw.prMie, raw.prMiePartite);
  st.partite = Object.entries(raw.partite).map(([id, p]) => Object.assign({}, p, {
    id, livelli: (p.livelli || []).slice(), accettati: (p.accettati || []).slice(),
    risp: Object.values(risp).filter(x => x.pid === id).sort((a, b) => (a.at || 0) - (b.at || 0)).map(x => Object.assign({}, x))
  }));
  // tornei in archivio (se lo stesso torneo è anche tra quelli "vivi", vale quello vivo)
  const vivi = new Set(st.tournaments.map(t => t.id));
  Object.keys(raw.archivio).sort().forEach(k => {
    let list = [];
    try { list = JSON.parse(raw.archivio[k].json) || []; } catch (e) { list = []; }
    list.forEach(t => { if (t && t.id && !vivi.has(t.id)) { vivi.add(t.id); st.tournaments.push(Logic.normalize(Object.assign({}, t, { entries: (t.entries || []).map(e => Object.assign({}, e)) }))); } });
  });
  last = shapes(st);
  archiveSync();
  // soci registrati prima di questa versione: il proprio profilo si segna "iscritto" al primo accesso
  if (user && raw.players[user.uid] && !raw.players[user.uid].iscritto && !markedReg) {
    markedReg = true;
    updateDoc(doc(db, 'players', user.uid), { iscritto: true }).catch(() => { markedReg = false; });
  }
}
let markedReg = false;

function listen(name, ref, apply) {
  return onSnapshot(ref, snap => {
    apply(snap);
    loaded.add(name);
    rebuild();
    if (NEEDED.every(n => loaded.has(n))) Store.setReady();
    refresh();
  }, onError);
}

// Gli slot della stessa prenotazione (gid) si riuniscono in un'unica prenotazione dalle "from" alle "to".
function groupBookings(docs) {
  const groups = {};
  Object.entries(docs).forEach(([id, b]) => {
    const gid = b.gid || id;
    groups[gid] = groups[gid] || { id: gid, courtId: b.courtId, date: b.date, from: b.from || b.start, to: b.to || addMin(b.start, 30), userId: b.userId || null, blocked: b.blocked || '', soci: [] };
    if (b.first && Array.isArray(b.soci)) groups[gid].soci = b.soci.slice(0, 3);
  });
  return Object.values(groups);
}

const byId = snap => Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));
const addMin = (hm, n) => { const [h, m] = hm.split(':').map(Number), t = h * 60 + m + n; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const todayKey = () => new Date().toLocaleDateString('sv');

listen('settings', doc(db, 'data', 'settings'), s => { raw.settings = s.exists() ? JSON.parse(s.data().json) : null; });
listen('articoli', doc(db, 'data', 'articoli'), s => { raw.articoli = s.exists() ? JSON.parse(s.data().json) : null; });
listen('players', collection(db, 'players'), s => { raw.players = byId(s); });
listen('courses', collection(db, 'courses'), s => { raw.courses = byId(s); });
listen('enrollments', collection(db, 'enrollments'), s => { raw.enrollments = byId(s); });
listen('tournaments', collection(db, 'tournaments'), s => { raw.tournaments = byId(s); });
listen('entries', collection(db, 'entries'), s => { raw.entries = byId(s); });
listen('meetups', collection(db, 'meetups'), s => { raw.meetups = byId(s); });
listen('archivio', collection(db, 'archivio'), s => { raw.archivio = byId(s); });
// Prenotazioni: solo da ieri in avanti (quelle passate non servono e non si scaricano).
const yesterday = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return d.toLocaleDateString('sv'); })();
listen('bookings', query(collection(db, 'bookings'), where('date', '>=', yesterday)), s => { raw.bookings = byId(s); });

// Dati privati: l'admin riceve tutti gli utenti e gli amministratori, gli altri solo il proprio profilo.
let privUnsubs = [];
onAuthStateChanged(auth, async u => {
  privUnsubs.forEach(f => f());
  privUnsubs = [];
  user = u;
  isAdmin = false;
  raw.users = {};
  raw.admins = new Set();
  raw.tourAdmins = new Set();
  raw.notifiche = {}; raw.prove = {};
  raw.amichevoli = {};
  raw.meetupIscr = {};
  raw.partite = {}; raw.prMie = {}; raw.prMiePartite = {};
  raw.scorers = {}; scorer = null;
  allUsers = false;
  isTourAdmin = false;
  if (u) {
    isAdmin = isMain(u.uid);
    if (!isAdmin) {
      try { isAdmin = (await getDoc(doc(db, 'admins', u.uid))).exists(); } catch (e) { isAdmin = false; }
    }
    // Cerca partita: le partite da ieri in avanti, le mie proposte e quelle per le mie partite
    privUnsubs.push(listen('partite', query(collection(db, 'partite'), where('data', '>=', yesterday)), s => { raw.partite = byId(s); }));
    privUnsubs.push(listen('prMie', query(collection(db, 'partiteRisp'), where('uid', '==', u.uid)), s => { raw.prMie = byId(s); }));
    privUnsubs.push(listen('prMiePartite', query(collection(db, 'partiteRisp'), where('owner', '==', u.uid)), s => { raw.prMiePartite = byId(s); }));
    // partite amichevoli in cui l'utente ha giocato (o che ha creato)
    privUnsubs.push(onSnapshot(query(collection(db, 'amichevoli'), where('vis', 'array-contains', u.uid)), s => { raw.amichevoli = byId(s); rebuild(); refresh(); }, onError));
    if (isAdmin) {
      privUnsubs.push(listen('users', collection(db, 'users'), s => { raw.users = byId(s); allUsers = true; }));
      privUnsubs.push(listen('admins', collection(db, 'admins'), s => { raw.admins = new Set(s.docs.map(d => d.id)); }));
      privUnsubs.push(listen('tourAdmins', collection(db, 'tourAdmins'), s => { raw.tourAdmins = new Set(s.docs.map(d => d.id)); }));
      privUnsubs.push(listen('scorers', collection(db, 'scorers'), s => { raw.scorers = byId(s); }));
      privUnsubs.push(listen('meetupIscr', collection(db, 'meetupIscr'), s => { raw.meetupIscr = byId(s); }));
      privUnsubs.push(listen('notifiche', query(collection(db, 'notifiche'), where('to', 'in', [u.uid, 'admins'])), s => { raw.notifiche = byId(s); }));
      privUnsubs.push(listen('prove', collection(db, 'prove'), s => { raw.prove = byId(s); }));
    } else {
      try { isTourAdmin = (await getDoc(doc(db, 'tourAdmins', u.uid))).exists(); } catch (e) { isTourAdmin = false; }
      // account di un campo (tablet a bordo campo): compila gli scoresheet dei tornei
      if (!isTourAdmin && !raw.players[u.uid]) { try { const sc = await getDoc(doc(db, 'scorers', u.uid)); scorer = sc.exists() ? Object.assign({ id: u.uid }, sc.data()) : null; } catch (e) { scorer = null; } }
      privUnsubs.push(listen('users', doc(db, 'users', u.uid), s => {
        raw.users = s.exists() ? { [u.uid]: s.data() } : {};
        // l'admin vede chi ha confermato l'email: lo si segna una volta nel profilo
        if (s.exists() && u.emailVerified && !s.data().verificata) updateDoc(doc(db, 'users', u.uid), { verificata: true }).catch(() => {});
      }));
      privUnsubs.push(listen('notifiche', query(collection(db, 'notifiche'), where('to', '==', u.uid)), s => { raw.notifiche = byId(s); }));
      privUnsubs.push(listen('meetupIscr', query(collection(db, 'meetupIscr'), where('uid', '==', u.uid)), s => { raw.meetupIscr = byId(s); }));
    }
  }
  rebuild();
  refresh();
});

// ---------- invio delle modifiche ----------
// Per ogni raccolta si confronta lo stato dell'app con l'ultimo contenuto noto e si scrivono solo i documenti cambiati.

let last = null;
// L'admin ha ricevuto i dati privati (email) di tutti gli utenti: si può distinguere chi ha un account.
let allUsers = false;
// Gestore tornei (ruolo limitato ai tornei).
let isTourAdmin = false;
// Account di un campo: { campo, tid ('' = tutti i tornei) }
let scorer = null;

// ---------- scoresheet ----------
// Le gare di un torneo con lo scoresheet aperto (punteggio in diretta): solo mentre si guarda quel torneo.
let refUnsub = null, refTid = null;
function watchReferti(tid) {
  if (tid === refTid) return;
  if (refUnsub) refUnsub();
  refUnsub = null; refTid = tid; raw.referti = {};
  if (tid) refUnsub = onSnapshot(query(collection(db, 'referti'), where('tid', '==', tid)), s => { raw.referti = byId(s); rebuild(); refresh(); }, onError);
  rebuild();
}
let curUnsub = null, curId = null;
function watchReferto(id, cb) {
  if (id === curId) return;
  if (curUnsub) curUnsub();
  curUnsub = null; curId = id; raw.refertoCur = null;
  if (id) curUnsub = onSnapshot(doc(db, 'referti', id), s => { raw.refertoCur = s.exists() ? unpackRef(id, s.data()) : null; if (cb) cb(raw.refertoCur); }, onError);
}
// nomi delle due squadre salvati in due campi (niente liste dentro liste nel database)
const unpackRef = (id, r) => Object.assign({}, r, { id, nomi: r.nomi0 ? [r.nomi0, r.nomi1 || []] : r.nomi || [[], []] });
const saveReferto = (id, data) => setDoc(doc(db, 'referti', id), Object.assign({}, data, { at: Date.now() }), { merge: true });
const deleteReferto = id => deleteDoc(doc(db, 'referti', id));
// partite amichevoli
const saveAmichevole = (id, data) => setDoc(doc(db, 'amichevoli', id), Object.assign({}, data, { at: Date.now() }), { merge: true });
const getAmichevole = id => getDoc(doc(db, 'amichevoli', id)).then(s => (s.exists() ? Object.assign({ id }, s.data()) : null));
const deleteAmichevole = id => deleteDoc(doc(db, 'amichevoli', id));
// Account dei campi: li crea l'admin con un'app secondaria (così resta collegato con il proprio account).
async function createScorer(email, password, campo, tid) {
  const app2 = initializeApp(firebaseConfig, 'campo-' + Date.now());
  const auth2 = getAuth(app2);
  if (useEmulator) connectAuthEmulator(auth2, 'http://127.0.0.1:9099', { disableWarnings: true });
  try {
    const cred = await createUserWithEmailAndPassword(auth2, email.trim(), password);
    await setDoc(doc(db, 'scorers', cred.user.uid), { email: email.trim(), campo: String(campo).trim(), tid: tid || '' });
    await signOut(auth2);
  } catch (e) { throw authError(e); } finally { deleteApp(app2).catch(() => {}); }
}
const updateScorer = (id, patch) => updateDoc(doc(db, 'scorers', id), patch);
const deleteScorer = id => deleteDoc(doc(db, 'scorers', id));

function shapes(st) {
  const d = { data: {}, players: {}, users: {}, admins: {}, tourAdmins: {}, bookings: {}, courses: {}, enrollments: {}, tournaments: {}, entries: {}, meetups: {}, meetupIscr: {}, partite: {}, partiteRisp: {} };
  d.data.settings = { json: JSON.stringify({ settings: st.settings, courts: st.courts, categories: st.categories }) };
  d.data.articoli = { json: JSON.stringify(st.articoli || []) };
  st.users.forEach(u => {
    d.players[u.id] = { nome: u.nome || '', cognome: u.cognome || '', sesso: u.sesso || '' };
    // socio iscritto all'app (ha un account): solo lui può essere indicato come compagno e prendere punti
    if (u.iscritto) d.players[u.id].iscritto = true;
    if (u.email || u.tel || u.tema || u.livello || u.codice || u.soloCodice || u.approvato || u.verificata) {
      d.users[u.id] = { email: u.email || '', tel: u.tel || '', tema: u.tema || '' };
      if (u.livello) d.users[u.id].livello = Number(u.livello);
      // codice personale e account "solo codice": li scrive il server, qui si conservano
      if (u.codice) d.users[u.id].codice = u.codice;
      if (u.soloCodice) d.users[u.id].soloCodice = true;
      if (u.verificata) d.users[u.id].verificata = true;
      if (u.approvato) d.users[u.id].approvato = true;
    }
    if (u.role === 'admin' && !isMain(u.id)) d.admins[u.id] = { nome: `${u.nome} ${u.cognome}` };
    if (u.role === 'tornei') d.tourAdmins[u.id] = { nome: `${u.nome} ${u.cognome}` };
  });
  st.bookings.forEach(b => {
    for (let t = b.from; t < b.to; t = addMin(t, 30)) {
      d.bookings[Store.slotId(b.date, b.courtId, t)] = { courtId: b.courtId, date: b.date, start: t, from: b.from, to: b.to, gid: b.id, userId: b.userId || null, blocked: b.blocked || '', first: t === b.from };
      // compagni di gioco (soci): solo sul primo slot, così si contano una volta
      if (t === b.from && b.soci && b.soci.length) d.bookings[Store.slotId(b.date, b.courtId, t)].soci = b.soci.slice(0, 3);
    }
  });
  st.courses.forEach(c => {
    const { id, iscritti, ...rest } = c;
    d.courses[id] = { json: JSON.stringify(rest) };
    iscritti.forEach(uid => { d.enrollments[`${id}_${uid}`] = { courseId: id, userId: uid }; });
  });
  (st.meetups || []).forEach(m => {
    const { id, iscr, ...rest } = m;
    // limite = ultimo momento (ms) in cui il giocatore può cancellare da solo la presenza (lo controlla anche il database)
    // completo = tutti i campi chiusi dall'admin: il database non accetta altre iscrizioni
    const completo = (rest.campi || []).length > 0 && (rest.campi || []).every(c => (rest.chiusi || []).includes(c));
    d.meetups[id] = { json: JSON.stringify(rest), data: rest.data || '', limite: Number(rest.limite) || 0, completo };
    (iscr || []).forEach(x => {
      const doc = { mid: id, uid: x.uid, livello: Number(x.livello) || 1, stato: x.stato || 'attesa', at: x.at || 0 };
      if (x.livelloAdmin) doc.livelloAdmin = Number(x.livelloAdmin);
      if (x.campo) doc.campo = x.campo;
      if (x.presente) doc.presente = true;
      // il giocatore ha confermato che ci sarà
      if (x.ok) { doc.ok = true; doc.okAt = Number(x.okAt) || 0; }
      d.meetupIscr[`${id}_${x.uid}`] = doc;
    });
  });
  (st.partite || []).forEach(p => {
    const { id, risp, ...rest } = p;
    const doc = { by: rest.by, data: rest.data, inizio: rest.inizio, fine: rest.fine, campo: rest.campo, mancano: Number(rest.mancano) || 1,
      livelli: (rest.livelli || []).map(Number), tipo: rest.tipo === 'singolo' ? 'singolo' : 'doppio',
      cerco: { M: Number((rest.cerco || {}).M) || 0, F: Number((rest.cerco || {}).F) || 0, X: rest.cerco ? Number(rest.cerco.X) || 0 : Number(rest.mancano) || 1 }, note: rest.note || '', stato: rest.stato || 'aperta',
      accettati: (rest.accettati || []).slice(), creato: Number(rest.creato) || 0 };
    if (rest.avviso) doc.avviso = rest.avviso;
    if (rest.bookingId) doc.bookingId = rest.bookingId;
    d.partite[id] = doc;
    (risp || []).forEach(x => { d.partiteRisp[`${id}_${x.uid}`] = { pid: id, uid: x.uid, owner: rest.by, stato: x.stato || 'attesa', at: Number(x.at) || 0 }; });
  });
  const arch = [];
  st.tournaments.forEach(t => {
    const { entries, ...rest } = t;
    const docs = entries.map(e => {
      const doc = { tid: t.id, p1: e.p1 || null, p2: e.p2 || null };
      // Giocatore non registrato (inserito dall'organizzatore) e livello di gioco.
      if (e.guest) doc.guest = { nome: e.guest.nome, cognome: e.guest.cognome, sesso: e.guest.sesso || '' };
      if (e.livello) doc.livello = Number(e.livello);
      return [e.id, doc];
    });
    if (archivable(t)) { arch.push(Object.assign({}, rest, { id: t.id, entries: docs.map(([id, x]) => Object.assign({ id }, x, { tid: undefined })) })); return; }
    d.tournaments[t.id] = { json: JSON.stringify(rest), open: !!t.iscrizioniAperte && !t.seeds };
    docs.forEach(([id, x]) => { d.entries[id] = x; });
  });
  d.archivio = packArchive(arch);
  return d;
}

// ---------- archivio dei tornei conclusi ----------
// Un torneo concluso da più di 3 mesi va nell'archivio: pochi documenti da ~600 KB invece di un documento per torneo
// e uno per ogni iscrizione. Se si riapre, torna tra i tornei normali.
const ARCHIVIO_GIORNI = 90, ARCHIVIO_MAX = 600000;
const archiveCut = () => { const x = new Date(); x.setDate(x.getDate() - ARCHIVIO_GIORNI); return x.toLocaleDateString('sv'); };
const archivable = t => !!t.closed && !!t.data && t.data < archiveCut();
function packArchive(list) {
  const out = {};
  let n = 1, cur = [], size = 2;
  const flush = () => { if (cur.length) out['a' + String(n++).padStart(2, '0')] = { json: '[' + cur.join(',') + ']' }; cur = []; size = 2; };
  list.sort((a, b) => ((a.data || '') + a.id).localeCompare((b.data || '') + b.id)).forEach(t => {
    const s = JSON.stringify(t);
    if (size + s.length > ARCHIVIO_MAX) flush();
    cur.push(s); size += s.length + 1;
  });
  flush();
  return out;
}
// Spostamento nell'archivio (e ritorno): lo fa chi gestisce i tornei, appena apre l'app.
// Prima si scrive l'archivio, poi si cancellano i documenti singoli, così non si perde niente.
let archiving = false;
function archiveSync() {
  // solo con tutti i dati arrivati: un archivio non ancora caricato non va mai riscritto
  if (archiving || !user || !(isAdmin || isTourAdmin) || !last || !NEEDED.every(n => loaded.has(n))) return;
  const want = last, wr = [];
  Object.entries(want.archivio).forEach(([id, x]) => { if (!raw.archivio[id] || raw.archivio[id].json !== x.json) wr.push(['archivio', id, x]); });
  const del = [];
  Object.keys(raw.archivio).forEach(id => { if (!want.archivio[id]) del.push(['archivio', id]); });
  ['tournaments', 'entries'].forEach(col => {
    Object.entries(want[col]).forEach(([id, x]) => { if (!raw[col][id]) wr.push([col, id, x]); });
    Object.keys(raw[col]).forEach(id => { if (!want[col][id]) del.push([col, id]); });
  });
  if (!wr.length && !del.length) return;
  archiving = true;
  (async () => {
    for (const [col, id, x] of wr) await setDoc(ref(col, id), x);
    for (const [col, id] of del) await deleteDoc(ref(col, id));
  })().catch(onError).finally(() => { archiving = false; });
}

const ref = (col, id) => (col === 'data' ? doc(db, 'data', id) : doc(db, col, id));

function push(st) {
  if (!user || !last) return;
  const next = shapes(st);
  const writes = [];
  Object.keys(next).forEach(col => {
    const before = last[col] || {}, after = next[col];
    Object.keys(after).forEach(id => {
      if (JSON.stringify(after[id]) === JSON.stringify(before[id])) return;
      const data = Object.assign({}, after[id]);
      if (col === 'enrollments' || col === 'entries') data.at = Date.now();
      writes.push(setDoc(ref(col, id), data));
    });
    Object.keys(before).forEach(id => { if (!(id in after)) writes.push(deleteDoc(ref(col, id))); });
  });
  last = next;
  Promise.all(writes).catch(onError);
}

// ---------- accesso ----------

const AUTH_ERRORS = {
  'auth/invalid-credential': 'Email o password non corretti.',
  'auth/wrong-password': 'Email o password non corretti.',
  'auth/user-not-found': 'Email o password non corretti.',
  'auth/invalid-email': 'Email non valida.',
  'auth/email-already-in-use': 'Esiste già un account con questa email.',
  'auth/weak-password': 'La password deve avere almeno 6 caratteri.',
  'auth/too-many-requests': 'Troppi tentativi: riprova tra qualche minuto.',
  'auth/network-request-failed': 'Connessione assente: riprova.',
  'auth/operation-not-allowed': 'Questo tipo di accesso non è ancora attivo.',
  'auth/unauthorized-domain': 'Accesso con Google non ancora attivo su questo indirizzo.',
  'auth/account-exists-with-different-credential': 'Esiste già un account con questa email: entra con email e password.'
};
const authError = e => new Error(AUTH_ERRORS[e.code] || 'Operazione non riuscita: ' + (e.code || e.message));

// ---------- accesso con il codice personale e con Google ----------
// Il codice (4 caratteri) lo crea il server alla prima richiesta; con nuovo = true lo cambia.
async function myCode(nuovo) {
  try { return (await httpsCallable(fns, 'codiceMio')({ nuovo: !!nuovo })).data.codice; } catch (e) { throw fnError(e); }
}
// Account con solo codice per un giocatore inserito a mano (admin o gestore tornei).
// eliminazione di un utente da parte dell'admin: account di accesso, dati privati e codice (sul server)
async function deleteAccount(uid) {
  try { await httpsCallable(fns, 'eliminaAccount')({ uid }); } catch (e) { throw fnError(e); }
}
async function createCodeAccount(playerId) {
  try { return (await httpsCallable(fns, 'creaAccountCodice')({ playerId })).data.codice; } catch (e) { throw fnError(e); }
}
async function codeLogin(codice) {
  let token;
  try { token = (await httpsCallable(fns, 'codiceAccesso')({ codice })).data.token; } catch (e) { throw fnError(e); }
  try { await signInWithCustomToken(auth, token); } catch (e) { throw authError(e); }
}
// errori dei nostri programmi: messaggio in italiano; programma non ancora pubblicato o non raggiungibile: avviso chiaro
const fnError = e => {
  const m = (e && e.message) || '';
  const ours = /[àèéìòù]|Codice|codice|Accedi|Completa|Troppi|riprova|iocatore|organizzazione/.test(m);
  return new Error(ours ? m : 'Accesso con il codice non ancora attivo (o connessione assente): riprova più tardi.');
};
async function googleLogin() {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try { await signInWithPopup(auth, p); } catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) return signInWithRedirect(auth, p);
    if (e.code === 'auth/popup-closed-by-user') return;
    throw authError(e);
  }
}
// Primo accesso con Google: nome, cognome, sesso (e telefono) del nuovo socio.
async function completeProfile(v) {
  if (!user) throw new Error('Accedi prima.');
  if (!['M', 'F'].includes(v.sesso)) throw new Error('Indica il sesso.');
  await setDoc(doc(db, 'players', user.uid), { nome: v.nome.trim(), cognome: v.cognome.trim(), sesso: v.sesso, iscritto: true });
  await setDoc(doc(db, 'users', user.uid), Object.assign({ email: user.email || '', tel: (v.tel || '').trim(), tema: '' }, user.emailVerified ? { verificata: true } : {}));
}
// Attività del socio per il profilo: prenotazioni fatte (anche passate) e quelle in cui è stato indicato come compagno.
// «Voglio provare»: richiesta di una persona (anche senza account) che vuole essere ricontattata
async function sendTrial(v) {
  const t = x => String(x || '').trim();
  const d = { nome: t(v.nome).slice(0, 40), cognome: t(v.cognome).slice(0, 40), tel: t(v.tel).slice(0, 25), livello: Math.min(5, Math.max(0, Number(v.livello) || 0)),
    giorni: (v.giorni || []).slice(0, 7), fasce: (v.fasce || []).slice(0, 3), note: t(v.note).slice(0, 500), at: Date.now(), stato: 'nuova' };
  await addDoc(collection(db, 'prove'), d);
}
async function trialUpdate(id, fields) {
  if (raw.prove[id]) Object.assign(raw.prove[id], fields);
  rebuild(); refresh();
  await updateDoc(doc(db, 'prove', id), fields);
}
async function trialDelete(id) {
  delete raw.prove[id];
  rebuild(); refresh();
  await deleteDoc(doc(db, 'prove', id));
}

async function myActivity(uid) {
  const [own, mate] = await Promise.all([
    getDocs(query(collection(db, 'bookings'), where('userId', '==', uid), where('first', '==', true))),
    getDocs(query(collection(db, 'bookings'), where('soci', 'array-contains', uid)))
  ]);
  const pick = s => s.docs.map(d => d.data()).map(b => ({ id: b.gid, courtId: b.courtId, date: b.date, from: b.from, to: b.to, userId: b.userId, soci: b.soci || [], blocked: b.blocked || '' }));
  const res = { own: pick(own), mate: pick(mate) };
  // «Cerca partita»: nella prenotazione entrano solo i primi 3 compagni, ma i punti li prendono tutti gli accettati
  try {
    const pm = await getDocs(query(collection(db, 'partite'), where('accettati', 'array-contains', uid)));
    const seen = new Set([...res.own, ...res.mate].map(b => b.id));
    pm.docs.forEach(d => {
      const p = d.data(), id = 'pm' + d.id;
      if (p.stato !== 'prenotata' || seen.has(id)) return;
      res.mate.push({ id, courtId: p.campo, date: p.data, from: p.inizio, to: p.fine, userId: p.by, soci: p.accettati || [], blocked: '' });
    });
  } catch (e) { console.error(e); }
  return res;
}

async function login(email, password) {
  try { await signInWithEmailAndPassword(auth, email.trim(), password); } catch (e) { throw authError(e); }
}

async function register(v) {
  if (!['M', 'F'].includes(v.sesso)) throw new Error('Indica il sesso.');
  let cred;
  try { cred = await createUserWithEmailAndPassword(auth, v.email.trim(), v.password); } catch (e) { throw authError(e); }
  const id = cred.user.uid;
  await setDoc(doc(db, 'players', id), { nome: v.nome.trim(), cognome: v.cognome.trim(), sesso: v.sesso, iscritto: true });
  await setDoc(doc(db, 'users', id), { email: cred.user.email, tel: (v.tel || '').trim(), tema: v.tema || '' });
  try { await sendEmailVerification(cred.user); } catch (e) { console.error(e); }
}

// Email di conferma dell'indirizzo: finché non è confermato l'utente non può prenotare né iscriversi.
async function resendVerification() {
  if (!user) return;
  try { await sendEmailVerification(user); } catch (e) { throw authError(e); }
}

// Dopo aver aperto il link di conferma: si aggiorna lo stato e il permesso nel database.
async function checkVerified() {
  if (!user) return false;
  await user.reload();
  if (user.emailVerified) await user.getIdToken(true);
  refresh();
  return user.emailVerified;
}

// Numero di prenotazioni di un utente (tutte, anche future): si conta solo il primo slot di ciascuna.
// Costa una sola lettura ogni 1000 prenotazioni.
async function countBookings(uid) {
  const snap = await getCountFromServer(query(collection(db, 'bookings'), where('userId', '==', uid), where('first', '==', true)));
  return snap.data().count;
}

// Avviso (prenotazione modificata o cancellata) per un utente o per tutti gli amministratori ("admins").
function notify(to, text, link) {
  if (!user || !to) return;
  const n = { to, text: text.slice(0, 400), at: Date.now(), by: user.uid };
  if (link && /^#\/[\w\/-]{0,90}$/.test(link)) n.link = link;
  addDoc(collection(db, 'notifiche'), n).catch(onError);
}

function dismiss(id) {
  delete raw.notifiche[id];
  rebuild();
  refresh();
  deleteDoc(doc(db, 'notifiche', id)).catch(onError);
}

// Pulsanti Flic via internet: l'app Flic scrive un documento a ogni gesto.
//  - collegamento diretto: un link per gesto, flic/{codice}/{gesto} (gesto = 0c 0d 0h 1c 1d 1h), documento vuoto;
//  - vecchio collegamento: flic/{codice}/ev con il gesto nel testo (campo g).
// Si applicano solo i gesti arrivati dopo l'apertura dello scoresheet; ognuno si cancella subito dopo.
const FLIC_COLS = ['ev', '0c', '0d', '0h', '1c', '1d', '1h'];
function watchFlic(code, onEvent) {
  const subs = FLIC_COLS.map(col => {
    let ready = false;
    return onSnapshot(collection(db, 'flic', code, col), { includeMetadataChanges: true }, snap => {
      const apply = ready;
      if (!snap.metadata.fromCache) ready = true;
      snap.docChanges().forEach(ch => {
        if (ch.type !== 'added' || ch.doc.metadata.hasPendingWrites) return;
        if (apply) onEvent(col === 'ev' ? String(ch.doc.data().g || '') : col);
        deleteDoc(ch.doc.ref).catch(() => {});
      });
    }, onError);
  });
  return () => subs.forEach(u => { try { u(); } catch (e) { /* ignora */ } });
}

// Pulsanti Flic, canali del circolo: il codice del circolo (fisso) e i canali in uso (per l'avviso)
function watchFlicClub(cb) {
  if (!user) { cb('', 'vietato'); return null; }
  return onSnapshot(doc(db, 'flicClub', 'config'), s => cb(s.exists() ? String(s.data().code || '') : '', s.exists() ? '' : 'manca'),
    e => cb('', e && e.code === 'permission-denied' ? 'vietato' : 'offline'));
}
// si crea una volta sola: le regole del database non ne permettono la modifica
const setFlicClub = code => setDoc(doc(db, 'flicClub', 'config'), { code, at: Date.now() });
function watchFlicUso(cb) {
  if (!user) return null;
  return onSnapshot(collection(db, 'flicUso'), s => cb(Object.fromEntries(s.docs.map(d => [d.id, d.data()]))), () => {});
}
const flicUsoPing = (n, sid, nome) => setDoc(doc(db, 'flicUso', 'c' + n), { sid, at: Date.now(), nome: String(nome || '').slice(0, 60) });
async function flicUsoStop(n, sid) {
  const r = doc(db, 'flicUso', 'c' + n), s = await getDoc(r);
  if (s.exists() && s.data().sid === sid) await deleteDoc(r);
}

// Canale 4 privato: lo vede solo l'account del titolare (le regole del database permettono solo a lui di leggere flicClub/privato)
function flicPrivatoOk() {
  if (!user) return Promise.resolve(false);
  return getDoc(doc(db, 'flicClub', 'privato')).then(() => true, e => (e && e.code === 'permission-denied' ? false : Promise.reject(e)));
}

async function resetPassword(email) {
  try { await sendPasswordResetEmail(auth, email.trim()); } catch (e) { throw authError(e); }
}

window.Cloud = {
  projectId: firebaseConfig.projectId,
  watchFlic, watchFlicClub, setFlicClub, watchFlicUso, flicUsoPing, flicUsoStop, flicPrivatoOk,
  myUid: () => (user ? user.uid : ''),
  get user() { return user; },
  get isAdmin() { return isAdmin; },
  get isTourAdmin() { return isTourAdmin; },
  get allUsers() { return allUsers; },
  get lastError() { return lastError; },
  // email confermata oppure registrazione confermata dall'admin
  get verified() { return !!user && (user.emailVerified || !!(raw.users[user.uid] && raw.users[user.uid].approvato)); },
  get scorer() { return scorer; },
  get refertoCur() { return raw.refertoCur; },
  watchReferti, watchReferto, saveReferto, deleteReferto, saveAmichevole, getAmichevole, deleteAmichevole, createScorer, updateScorer, deleteScorer,
  resendVerification,
  checkVerified,
  isMain,
  push,
  notify,
  dismiss,
  countBookings,
  login,
  register,
  sendTrial, trialUpdate, trialDelete,
  myCode, codeLogin, googleLogin, completeProfile, myActivity, createCodeAccount, deleteAccount,
  logout: () => signOut(auth),
  resetPassword
};
window.dispatchEvent(new Event('cloud-ready'));
refresh();
