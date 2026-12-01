// Accesso con il codice personale di 4 caratteri (in alternativa a email o Google).
//   codiceMio     (utente collegato) dà il suo codice; se non ce l'ha, lo crea. Con { nuovo: true } lo cambia.
//   codiceAccesso (chiunque) riceve il codice e, se è giusto, restituisce un "token" per entrare come quell'utente.
//   giocatore inserito a mano (scheda in players senza account): il server crea un account "solo codice", senza email.
//   creaAccountCodice (admin o gestore tornei) fa lo stesso per un giocatore già inserito.
// Dati: codici/{CODICE} = { uid }  ·  codiciUtente/{uid} = { codice }  ·  codiciTentativi/{chiave} = { n, fino }
//       users/{uid}.codice = codice (lo vedono il socio e gli admin) · users/{uid}.soloCodice = account senza email
// Protezione: dopo 5 codici sbagliati di fila lo stesso dispositivo/rete aspetta 15 minuti.
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onDocumentCreated, onDocumentDeleted } = require('firebase-functions/v2/firestore');
const { setGlobalOptions, logger } = require('firebase-functions/v2');
const admin = require('firebase-admin');
const crypto = require('crypto');

admin.initializeApp();
const db = admin.firestore();
setGlobalOptions({ region: 'europe-west1', maxInstances: 5, memory: '256MiB', timeoutSeconds: 15 });

// niente lettere e cifre che si confondono (0/O, 1/I/L)
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LUNGHEZZA = 4;
const MAX_ERRORI = 5;
const ATTESA_MS = 15 * 60 * 1000;
const pulisci = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const nuovo = () => Array.from(crypto.randomBytes(LUNGHEZZA), x => ALFABETO[x % ALFABETO.length]).join('');

async function assegna(uid, cambia) {
  const mio = db.doc(`codiciUtente/${uid}`);
  for (let i = 0; i < 20; i++) {
    const c = nuovo();
    const ok = await db.runTransaction(async tx => {
      const [cur, occ] = await Promise.all([tx.get(mio), tx.get(db.doc(`codici/${c}`))]);
      if (cur.exists && cur.data().codice && !cambia) return cur.data().codice;
      if (occ.exists) return null;
      if (cur.exists && cur.data().codice) tx.delete(db.doc(`codici/${cur.data().codice}`));
      tx.set(db.doc(`codici/${c}`), { uid, creato: Date.now() });
      tx.set(mio, { codice: c, creato: Date.now() });
      tx.set(db.doc(`users/${uid}`), { codice: c }, { merge: true });
      return c;
    });
    if (ok) return ok;
  }
  throw new HttpsError('resource-exhausted', 'Non riesco a creare un codice libero: riprova.');
}

exports.codiceMio = onCall(async req => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Accedi prima con email o Google.');
  // solo i soci con il profilo (non gli account dei campi)
  const p = await db.doc(`players/${req.auth.uid}`).get();
  if (!p.exists) throw new HttpsError('failed-precondition', 'Completa prima il profilo.');
  return { codice: await assegna(req.auth.uid, !!(req.data && req.data.nuovo)) };
});

// Account "solo codice" per un giocatore inserito a mano: stesso id della sua scheda, nessuna email.
// La registrazione è confermata dall'organizzazione (approvato), così può prenotare e iscriversi.
async function accountSoloCodice(uid) {
  const p = await db.doc(`players/${uid}`).get();
  if (!p.exists) return null;
  try { await admin.auth().getUser(uid); return null; } catch (e) { if (e.code !== 'auth/user-not-found') throw e; }
  const d = p.data();
  await admin.auth().createUser({ uid, displayName: `${d.nome || ''} ${d.cognome || ''}`.trim() || undefined });
  await db.doc(`users/${uid}`).set({ email: '', tel: '', tema: '', approvato: true, soloCodice: true }, { merge: true });
  await db.doc(`players/${uid}`).set({ iscritto: true }, { merge: true });
  return assegna(uid, false);
}

// Nuova richiesta «Voglio provare»: avviso a tutti gli admin nella app.
exports.richiestaProva = onDocumentCreated('prove/{id}', async ev => {
  const p = ev.data && ev.data.data();
  if (!p) return;
  const chi = `${p.nome || ''} ${p.cognome || ''}`.trim().slice(0, 80);
  await db.collection('notifiche').add({ to: 'admins', text: `Nuova richiesta «Voglio provare»: ${chi}${p.tel ? `, tel. ${String(p.tel).slice(0, 25)}` : ''}. Ricontattala dalla pagina delle richieste.`, at: Date.now(), by: 'sistema', link: '#/prove' });
});

exports.giocatoreInserito = onDocumentCreated('players/{uid}', async ev => {
  try { await accountSoloCodice(ev.params.uid); } catch (e) { logger.error('account solo codice', ev.params.uid, e); }
});

// Scheda cancellata (es. doppione unito a un altro): si cancella anche l'account "solo codice" e il suo codice.
exports.giocatoreCancellato = onDocumentDeleted('players/{uid}', async ev => {
  const uid = ev.params.uid, u = await db.doc(`users/${uid}`).get();
  if (!u.exists || !u.data().soloCodice) return;
  const c = (await db.doc(`codiciUtente/${uid}`).get()).data();
  await Promise.all([
    c && c.codice ? db.doc(`codici/${c.codice}`).delete() : null,
    db.doc(`codiciUtente/${uid}`).delete(), db.doc(`users/${uid}`).delete(),
    admin.auth().deleteUser(uid).catch(() => {})
  ]);
});

// L'admin elimina un utente: account di accesso, dati privati (email, telefono) e codice personale.
// La scheda del giocatore la toglie l'app subito dopo. L'admin principale non si può eliminare.
exports.eliminaAccount = onCall(async req => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Accedi prima.');
  const me = req.auth.uid, MAIN = ['Pu0RJkGBqOStqBR2IRzpsieBeqw2'];
  if (!MAIN.includes(me) && !(await db.doc(`admins/${me}`).get()).exists) throw new HttpsError('permission-denied', 'Solo un admin può eliminare gli utenti.');
  const uid = String((req.data && req.data.uid) || '');
  if (!/^[A-Za-z0-9_-]{4,128}$/.test(uid)) throw new HttpsError('invalid-argument', 'Utente non valido.');
  if (uid === me) throw new HttpsError('failed-precondition', 'Non puoi eliminare te stesso.');
  if (MAIN.includes(uid)) throw new HttpsError('permission-denied', 'L’admin principale non si può eliminare.');
  // un admin lo può eliminare solo l'admin principale
  if ((await db.doc(`admins/${uid}`).get()).exists && !MAIN.includes(me)) throw new HttpsError('permission-denied', 'Un altro admin lo può eliminare solo l’admin principale.');
  const c = (await db.doc(`codiciUtente/${uid}`).get()).data();
  await Promise.all([
    c && c.codice ? db.doc(`codici/${c.codice}`).delete() : null,
    db.doc(`codiciUtente/${uid}`).delete(), db.doc(`users/${uid}`).delete(),
    db.doc(`admins/${uid}`).delete(), db.doc(`tourAdmins/${uid}`).delete(),
    admin.auth().deleteUser(uid).catch(e => { if (e.code !== 'auth/user-not-found') throw e; })
  ]);
  return { ok: true };
});

exports.creaAccountCodice = onCall(async req => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Accedi prima.');
  const me = req.auth.uid;
  const [a, t] = await Promise.all([db.doc(`admins/${me}`).get(), db.doc(`tourAdmins/${me}`).get()]);
  const main = ['Pu0RJkGBqOStqBR2IRzpsieBeqw2'].includes(me);
  if (!main && !a.exists && !t.exists) throw new HttpsError('permission-denied', 'Solo l’organizzazione può creare gli account.');
  const uid = String((req.data && req.data.playerId) || '');
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(uid)) throw new HttpsError('invalid-argument', 'Giocatore non valido.');
  if (!(await db.doc(`players/${uid}`).get()).exists) throw new HttpsError('not-found', 'Scheda del giocatore non ancora salvata: riprova.');
  const codice = await accountSoloCodice(uid);
  if (!codice) {
    const c = (await db.doc(`codiciUtente/${uid}`).get()).data();
    if (c && c.codice) return { codice: c.codice };
    throw new HttpsError('failed-precondition', 'Questo giocatore ha già un account: il codice lo trova nel suo profilo.');
  }
  return { codice };
});

exports.codiceAccesso = onCall(async req => {
  const codice = pulisci(req.data && req.data.codice);
  const ip = String((req.rawRequest && (req.rawRequest.headers['x-forwarded-for'] || req.rawRequest.ip)) || 'x').split(',')[0].trim();
  const chiave = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 32);
  const tRef = db.doc(`codiciTentativi/${chiave}`);
  const t = (await tRef.get()).data() || {};
  if (t.fino && t.fino > Date.now()) throw new HttpsError('resource-exhausted', `Troppi codici sbagliati: riprova tra ${Math.ceil((t.fino - Date.now()) / 60000)} minuti.`);
  const doc = codice.length === LUNGHEZZA ? await db.doc(`codici/${codice}`).get() : null;
  if (!doc || !doc.exists) {
    const n = (t.fino && t.fino <= Date.now() ? 0 : Number(t.n) || 0) + 1;
    await tRef.set(n >= MAX_ERRORI ? { n: 0, fino: Date.now() + ATTESA_MS } : { n, fino: 0 });
    throw new HttpsError('not-found', n >= MAX_ERRORI ? 'Codice non valido. Troppi tentativi: riprova tra 15 minuti.' : `Codice non valido (tentativi rimasti: ${MAX_ERRORI - n}).`);
  }
  if (t.n) await tRef.delete();
  const uid = doc.data().uid;
  try {
    return { token: await admin.auth().createCustomToken(uid) };
  } catch (e) {
    logger.error('createCustomToken', e);
    throw new HttpsError('internal', 'Accesso con il codice non ancora configurato sul server.');
  }
});
