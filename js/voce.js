// Lettura vocale dello scoresheet (sintesi vocale del browser, in italiano).
// Chiamata: punti di chi serve, punti di chi riceve, numero del battitore (solo nel doppio classico), lato del servizio.
// Esempio: "nove, sette, due, sinistra".
(function () {
  const LS = 'pbm-voce';
  const NUM = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici', 'tredici',
    'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove', 'venti', 'ventuno', 'ventidue', 'ventitré', 'ventiquattro',
    'venticinque', 'ventisei', 'ventisette', 'ventotto', 'ventinove', 'trenta'];
  const num = n => NUM[n] || String(n);

  // Testo della chiamata per il game in corso (G = game calcolato da Score.replay).
  function callText(G) {
    if (!G) return '';
    const parts = [num(G.score[G.serve]), num(G.score[1 - G.serve])];
    if (G.sn) parts.push(num(G.sn));
    if (G.side) parts.push(G.side);
    return parts.join(', ');
  }
  // Nome della squadra da leggere: "Rossi / Bianchi" diventa "Rossi e Bianchi".
  const teamText = nomi => (nomi || []).filter(Boolean).join(' e ');

  // Cosa dire dopo un'azione, confrontando lo stato prima (a) e dopo (b). nomi = nomi delle due squadre.
  function announce(a, b, nomi, kind) {
    const G = b.cur, out = [];
    if (kind === 'undo') out.push('Annullato.');
    if (kind === 'reset') return 'Partita azzerata.';
    if (b.phase === 'end' && (!a || a.phase !== 'end')) {
      if (b.retired != null) return `Ritiro. Vince ${teamText(nomi[b.winner])}.`;
      const sets = b.games.filter(g => g.winner != null).map(g => `${num(g.score[0])} a ${num(g.score[1])}`).join(', ');
      return `Partita finita. Vince ${teamText(nomi[b.winner])}. ${sets}.`;
    }
    if (b.phase === 'gameover' && (!a || a.phase !== 'gameover' || a.games.length !== b.games.length)) {
      const g = b.games[b.games.length - 1];
      return `Game a ${teamText(nomi[g.winner])}, ${num(g.score[g.winner])} a ${num(g.score[1 - g.winner])}.`;
    }
    if (b.phase === 'setup' || b.phase === 'gameover') { out.push('In attesa dell’inizio del game.'); return out.join(' '); }
    if (b.phase === 'end') { out.push(`Partita finita. Vince ${teamText(nomi[b.winner])}.`); return out.join(' '); }
    if (G && G.log.length === 0 && kind !== 'undo') out.push(`Game ${num(G.n + 1)}. Serve ${teamText(nomi[G.serve])}.`);
    out.push(callText(G) + '.');
    if (G && G.needCC && (!a || !a.cur || !a.cur.needCC || a.cur.n !== G.n)) out.push('Cambio campo.');
    return out.join(' ');
  }

  let on = false;
  try { on = localStorage.getItem(LS) === '1'; } catch (e) { on = false; }
  const supported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

  // ---------- stili di voce ----------
  // g = donna/uomo, pitch = tono (basso = caldo, alto = squillante), rate = velocità
  const STILI = [
    { id: 'donna-calda', label: 'Donna · calda', g: 'F', pitch: 0.85, rate: 0.95 },
    { id: 'donna', label: 'Donna · naturale', g: 'F', pitch: 1.0, rate: 1.0 },
    { id: 'donna-squillante', label: 'Donna · squillante', g: 'F', pitch: 1.35, rate: 1.08 },
    { id: 'arbitra', label: 'Donna · arbitra rapida', g: 'F', pitch: 1.15, rate: 1.25 },
    { id: 'uomo-caldo', label: 'Uomo · caldo', g: 'M', pitch: 0.8, rate: 0.93 },
    { id: 'uomo', label: 'Uomo · naturale', g: 'M', pitch: 1.0, rate: 1.0 },
    { id: 'uomo-squillante', label: 'Uomo · squillante', g: 'M', pitch: 1.25, rate: 1.08 },
    { id: 'speaker', label: 'Uomo · speaker da stadio', g: 'M', pitch: 0.65, rate: 0.86 }
  ];
  // nomi delle voci italiane più diffuse (iPhone/Mac, Windows/Edge, Android, Chrome)
  const DONNE = /alice|federica|elsa|isabella|paola|emma|silvia|lucia|giorgia|chiara|bianca|elena|fiamma|palmira|pia\b|irma|gianna|imelda|fabiola|pierina|benigna|calimera|google italiano|-ita-|-itb-|female|donna/i;
  const UOMINI = /luca|cosimo|diego|giuseppe|benigno|rinaldo|gianni|marcello|cataldo|lisandro|calimero|-itc-|-itd-|male\b|uomo/i;
  const genderOf = v => (UOMINI.test(v.name + ' ' + v.voiceURI) && !/female/i.test(v.name) ? 'M' : DONNE.test(v.name + ' ' + v.voiceURI) ? 'F' : '');
  const LSS = 'pbm-voce-stile';
  const defStile = () => ({ stile: 'donna', voce: '', tono: 0, vel: 1 });
  let pref = defStile();
  try { pref = Object.assign(defStile(), JSON.parse(localStorage.getItem(LSS) || '{}')); } catch (e) { pref = defStile(); }
  const savePref = () => { try { localStorage.setItem(LSS, JSON.stringify(pref)); } catch (e) { /* ignora */ } };
  const stile = () => STILI.find(x => x.id === pref.stile) || STILI[1];
  function voices() {
    if (!supported()) return [];
    const vs = window.speechSynthesis.getVoices().filter(v => /^it/i.test(v.lang));
    return vs.map(v => ({ v, name: v.name, uri: v.voiceURI, g: genderOf(v), local: v.localService }));
  }
  // voce da usare e regolazioni finali (con la correzione del tono se manca una voce del sesso giusto)
  function setup() {
    const S = stile(), vs = voices();
    let pick = pref.voce ? vs.find(x => x.uri === pref.voce) : null;
    if (!pick) pick = vs.find(x => x.g === S.g && x.local) || vs.find(x => x.g === S.g) || vs.find(x => x.local) || vs[0] || null;
    let pitch = S.pitch + 0.1 * (Number(pref.tono) || 0);
    if (pick && !pref.voce && pick.g && pick.g !== S.g) pitch *= S.g === 'M' ? 0.7 : 1.3;
    if (!pick || (!pick.g && !pref.voce)) pitch *= S.g === 'M' ? 0.8 : 1.1;
    return { voice: pick ? pick.v : null, pitch: Math.max(0.1, Math.min(2, pitch)), rate: Math.max(0.5, Math.min(2, S.rate * (Number(pref.vel) || 1))), sameGender: !!pick && pick.g === S.g };
  }
  if (supported()) try { window.speechSynthesis.getVoices(); } catch (e) { /* ignora */ }
  // Una frase nuova interrompe quella precedente: con azioni rapide si sente sempre il punteggio aggiornato.
  function say(text, force) {
    if (!text || (!on && !force) || !supported()) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'it-IT';
      const k = setup();
      if (k.voice) u.voice = k.voice;
      u.pitch = k.pitch;
      u.rate = k.rate;
      window.speechSynthesis.speak(u);
    } catch (e) { /* voce non disponibile */ }
  }
  function setOn(v) {
    on = !!v;
    try { localStorage.setItem(LS, on ? '1' : '0'); } catch (e) { /* ignora */ }
  }

  function setPref(k, v) { pref[k] = v; savePref(); }
  // le voci del dispositivo arrivano dopo l'apertura della pagina: chi mostra l'elenco si aggiorna
  function onVoices(fn) { if (supported() && window.speechSynthesis.addEventListener) window.speechSynthesis.addEventListener('voiceschanged', fn); }

  const Voce = { callText, announce, teamText, say, setOn, supported, STILI, voices, setup, setPref, onVoices, genderOf,
    get pref() { return Object.assign({}, pref); }, get on() { return on; } };
  if (typeof window !== 'undefined') window.Voce = Voce;
  if (typeof module !== 'undefined') module.exports = Voce;
})();
