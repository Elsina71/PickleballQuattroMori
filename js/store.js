// Stato dell'app e accesso utenti.
// BOZZA: i dati e gli account sono salvati nel browser di questo dispositivo (localStorage).
// Quando il progetto Firebase dedicato sarà pronto, questo modulo verrà collegato a Firestore
// e a Firebase Authentication, senza cambiare il resto dell'app.
const Store = (() => {
  const KEY = 'pbm-data', SESSION = 'pbm-session';

  function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function defaultSettings() {
    return {
      nome: 'Pickleball Club', apertura: '08:00', chiusura: '23:00', slotMin: 60,
      maxGiorno: 2, giorniAnticipo: 7, avviso: ''
    };
  }

  function empty() {
    return { version: 1, settings: defaultSettings(), users: [], courts: [], bookings: [], courses: [], categories: [], tournaments: [] };
  }

  function isValid(s) {
    return !!s && ['users', 'courts', 'bookings', 'courses', 'categories', 'tournaments'].every(k => Array.isArray(s[k]));
  }

  function normalize(s) {
    s.settings = Object.assign(defaultSettings(), s.settings || {});
    s.tournaments.forEach(Logic.normalize);
    s.courses.forEach(c => { if (!c.iscritti) c.iscritti = []; });
    return s;
  }

  let state = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (isValid(saved)) state = normalize(saved);
  } catch (e) { /* dati assenti o illeggibili: si parte vuoti */ }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error(e); }
  }

  function replace(s) {
    state = normalize(s);
    save();
  }

  // ---------- accesso (bozza locale) ----------

  async function hash(email, password) {
    const data = new TextEncoder().encode('pbm|' + email.toLowerCase() + '|' + password);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  let sessionId = null;
  try { sessionId = localStorage.getItem(SESSION); } catch (e) { /* nessuna sessione */ }

  function current() {
    return state.users.find(u => u.id === sessionId && u.email) || null;
  }

  function setSession(id) {
    sessionId = id;
    try { if (id) localStorage.setItem(SESSION, id); else localStorage.removeItem(SESSION); } catch (e) { /* ignora */ }
  }

  async function login(email, password) {
    const e = email.trim().toLowerCase();
    const u = state.users.find(x => x.email === e);
    if (!u || u.pw !== await hash(e, password)) throw new Error('Email o password non corretti.');
    setSession(u.id);
    return u;
  }

  async function register(data) {
    const e = data.email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) throw new Error('Email non valida.');
    if ((data.password || '').length < 6) throw new Error('La password deve avere almeno 6 caratteri.');
    if (state.users.some(x => x.email === e)) throw new Error('Esiste già un account con questa email.');
    if (!['M', 'F'].includes(data.sesso)) throw new Error('Indica il sesso.');
    // Il primo account registrato diventa amministratore.
    const role = state.users.some(x => x.role === 'admin') ? 'user' : 'admin';
    const u = {
      id: uid('u'), nome: data.nome.trim(), cognome: data.cognome.trim(), email: e, tel: (data.tel || '').trim(),
      sesso: data.sesso, role, pw: await hash(e, data.password), creato: Date.now()
    };
    state.users.push(u);
    save();
    setSession(u.id);
    return u;
  }

  function logout() { setSession(null); }

  return {
    get state() { return state; },
    uid, empty, isValid, save, replace, hash, current, login, register, logout
  };
})();
