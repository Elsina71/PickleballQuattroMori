// Accesso con il codice personale di 4 caratteri (in alternativa a email o Google).
//   codiceMio     (utente collegato) dà il suo codice; se non ce l'ha, lo crea. Con { nuovo: true } lo cambia.
//   codiceAccesso (chiunque) riceve il codice e, se è giusto, restituisce un "token" per entrare come quell'utente.
// Dati: codici/{CODICE} = { uid }  ·  codiciUtente/{uid} = { codice }  ·  codiciTentativi/{chiave} = { n, fino }
// Protezione: dopo 5 codici sbagliati di fila lo stesso dispositivo/rete aspetta 15 minuti.
const { onCall, HttpsError } = require('firebase-functions/v2/https');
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
