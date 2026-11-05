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
  function voice() {
    const vs = window.speechSynthesis.getVoices();
    return vs.find(v => /^it[-_]IT/i.test(v.lang) && v.localService) || vs.find(v => /^it/i.test(v.lang)) || null;
  }
  // Una frase nuova interrompe quella precedente: con azioni rapide si sente sempre il punteggio aggiornato.
  function say(text, force) {
    if (!text || (!on && !force) || !supported()) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'it-IT';
      const v = voice();
      if (v) u.voice = v;
      u.rate = 1;
      window.speechSynthesis.speak(u);
    } catch (e) { /* voce non disponibile */ }
  }
  function setOn(v) {
    on = !!v;
    try { localStorage.setItem(LS, on ? '1' : '0'); } catch (e) { /* ignora */ }
  }

  const Voce = { callText, announce, teamText, say, setOn, supported, get on() { return on; } };
  if (typeof window !== 'undefined') window.Voce = Voce;
  if (typeof module !== 'undefined') module.exports = Voce;
})();
