// Stato dell'app. I dati arrivano dal database online (cloud.js) e le modifiche vi vengono inviate.
const Store = (() => {
  function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function defaultSettings() {
    return {
      nome: 'Pickleball Quattro Mori', apertura: '08:00', chiusura: '23:00', slotMin: 60,
      maxGiorno: 2, giorniAnticipo: 7, avviso: ''
    };
  }

  function empty() {
    return { version: 1, settings: defaultSettings(), users: [], courts: [], bookings: [], courses: [], categories: [], tournaments: [] };
  }

  function isValid(s) {
    return !!s && ['users', 'courts', 'bookings', 'courses', 'categories', 'tournaments'].every(k => Array.isArray(s[k]));
  }

  // Identificativo di una prenotazione: uno solo per campo, giorno e orario (evita doppie prenotazioni).
  const bookingId = (date, courtId, start) => `${date}_${courtId}_${start}`;

  let state = empty();
  let ready = false;

  function save() {
    if (window.Cloud) window.Cloud.push(state);
  }

  // Sostituisce tutti i dati (dati di esempio, backup, azzeramento), mantenendo gli account registrati.
  function replace(s) {
    const accounts = state.users.filter(u => u.email);
    const ids = new Set(accounts.map(u => u.id));
    state = Object.assign(empty(), s, {
      settings: Object.assign(defaultSettings(), s.settings || {}),
      users: accounts.concat((s.users || []).filter(u => !u.email && !ids.has(u.id)).map(u => Object.assign({}, u, { tel: '', tema: '', role: 'user' }))),
      bookings: (s.bookings || []).map(b => Object.assign({}, b, { id: bookingId(b.date, b.courtId, b.start) })),
      tournaments: (s.tournaments || []).map(Logic.normalize),
      courses: (s.courses || []).map(c => Object.assign({ iscritti: [] }, c))
    });
    save();
  }

  function current() {
    const c = window.Cloud;
    if (!c || !c.user) return null;
    const u = state.users.find(x => x.id === c.user.uid);
    if (u) { u.role = c.isAdmin ? 'admin' : 'user'; return u; }
    // Profilo non ancora arrivato dal database.
    return { id: c.user.uid, nome: '', cognome: '', sesso: '', email: c.user.email, tel: '', tema: '', role: c.isAdmin ? 'admin' : 'user', pending: true };
  }

  const cloud = () => {
    if (!window.Cloud) throw new Error('Connessione al database non disponibile. Controlla la rete e ricarica la pagina.');
    return window.Cloud;
  };

  return {
    get state() { return state; },
    set state(s) { state = s; },
    get ready() { return ready; },
    setReady() { ready = true; },
    uid, empty, isValid, bookingId, defaultSettings, save, replace, current,
    login: (email, password) => cloud().login(email, password),
    register: data => cloud().register(data),
    logout: () => cloud().logout(),
    resetPassword: email => cloud().resetPassword(email)
  };
})();
