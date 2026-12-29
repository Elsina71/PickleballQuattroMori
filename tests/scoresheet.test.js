// Test dello scoresheet: chiamata del punteggio con il lato, frasi della voce, gesti dei pulsanti Flic.
// Si eseguono con: node --test tests/   (dalla cartella pickleball-manager)
const test = require('node:test');
const assert = require('node:assert');
global.window = global.window || {};
const Score = require('../js/score.js');
const Voce = require('../js/voce.js');
const { Detector, HOLD_MS, DOUBLE_MS } = require('../js/flic.js');

const doppio = { sistema: 'sideout', doppio: true, giochi: 1, punti: [11], cc: { durante: 'no' } };
const singolo = { sistema: 'sideout', doppio: false, giochi: 1, punti: [11], cc: { durante: 'no' } };
const rally = { sistema: 'rally', doppio: true, giochi: 1, punti: [11], cc: { durante: 'no' } };
const call = (cfg, ev) => { const G = Score.replay(cfg, ev).cur; return `${G.call} ${G.side}`; };

test('doppio classico: 0-0-2 da destra, poi lato e battitore corretti', () => {
  const ev = ['G000'];
  assert.strictEqual(call(doppio, ev), '0-0-2 destra');
  ev.push('A');                       // punto: chi serve cambia lato
  assert.strictEqual(call(doppio, ev), '1-0-2 sinistra');
  ev.push('B');                       // cambio palla: serve chi è a destra nell'altra squadra
  assert.strictEqual(call(doppio, ev), '0-1-1 destra');
  ev.push('A');                       // passa al secondo battitore, che è a sinistra
  assert.strictEqual(call(doppio, ev), '0-1-2 sinistra');
  ev.push('B');                       // punto del secondo battitore: cambia lato
  assert.strictEqual(call(doppio, ev), '1-1-2 destra');
});

test('doppio classico: la chiamata 9-7-2 sinistra', () => {
  const ev = ['G000'];
  const win = (t, n) => { for (let i = 0; i < n; i++) ev.push(t ? 'B' : 'A'); };
  win(0, 9);           // 9-0-2: chi serve ha cambiato lato 9 volte, ora è a sinistra
  ev.push('B');        // cambio palla: 0-9-1
  win(1, 7);           // 7-9-1
  ev.push('A');        // secondo battitore: 7-9-2
  ev.push('A');        // cambio palla: serve chi è a destra, 9-7-1 destra
  assert.strictEqual(call(doppio, ev), '9-7-1 destra');
  ev.push('B');        // secondo battitore, che è a sinistra
  const G = Score.replay(doppio, ev).cur;
  assert.strictEqual(`${G.call} ${G.side}`, '9-7-2 sinistra');
  assert.strictEqual(Voce.callText(G), 'nove, sette, due, sinistra');
});

test('singolo: destra con punteggio pari, sinistra con dispari', () => {
  const ev = ['G000'];
  assert.strictEqual(call(singolo, ev), '0-0 destra');
  ev.push('A');
  assert.strictEqual(call(singolo, ev), '1-0 sinistra');
  ev.push('B');                       // cambio palla: serve la squadra 1 con 0 punti
  assert.strictEqual(call(singolo, ev), '0-1 destra');
});

test('rally scoring: niente numero del battitore', () => {
  const ev = ['G000', 'A', 'B'];
  const G = Score.replay(rally, ev).cur;
  assert.strictEqual(G.call, '1-1');
  assert.strictEqual(Voce.callText(G).split(', ').length, 3);
});

test('voce: annulla, fine game e fine partita', () => {
  const nomi = [['Rossi', 'Bianchi'], ['Verdi', 'Neri']];
  const ev = ['G000', 'A'];
  const a = Score.replay(doppio, ev), b = Score.replay(doppio, ev.slice(0, 1));
  assert.match(Voce.announce(a, b, nomi, 'undo'), /^Annullato\. zero, zero, due, destra\.$/);
  // 11-0 per la squadra 0: partita finita (game unico)
  const ev2 = ['G000']; for (let i = 0; i < 10; i++) ev2.push('A');
  const pre = Score.replay(doppio, ev2); ev2.push('A');
  const post = Score.replay(doppio, ev2);
  assert.strictEqual(post.phase, 'end');
  assert.match(Voce.announce(pre, post, nomi), /Partita finita\. Vince Rossi e Bianchi\. undici a zero\./);
  // due game su tre: alla fine del primo game si annuncia il game
  const cfg3 = Object.assign({}, doppio, { giochi: 3, punti: [11, 11, 11] });
  const ev3 = ['G000']; for (let i = 0; i < 10; i++) ev3.push('A');
  const p3 = Score.replay(cfg3, ev3); ev3.push('A');
  assert.match(Voce.announce(p3, Score.replay(cfg3, ev3), nomi), /^Game a Rossi e Bianchi, undici a zero\.$/);
  assert.match(Voce.announce(null, Score.replay(doppio, ['G100']), nomi), /^Game uno\. Serve Verdi e Neri\. zero, zero, due, destra\.$/);
});

test('voce: avviso del cambio campo', () => {
  const cfg = Object.assign({}, doppio, { cc: { durante: 'decisivo', a: 6 } });
  const ev = ['G000']; for (let i = 0; i < 5; i++) ev.push('A');
  const pre = Score.replay(cfg, ev); ev.push('A');
  const post = Score.replay(cfg, ev);
  assert.ok(post.cur.needCC);
  assert.match(Voce.announce(pre, post, [['a'], ['b']]), /Cambio campo\.$/);
});

// orologio finto per i gesti
function fakeClock() {
  let t = 0, id = 0; const timers = new Map();
  return {
    now: () => t, set: (f, ms) => { timers.set(++id, { f, at: t + ms }); return id; }, clear: i => timers.delete(i),
    advance(ms) {
      const end = t + ms;
      for (;;) {
        const next = [...timers.entries()].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        t = next[1].at; timers.delete(next[0]); next[1].f();
      }
      t = end;
    }
  };
}
function setup() {
  const out = [], C = fakeClock();
  const d = Detector((b, g) => out.push(`${b}:${g}`), C);
  const press = (b, ms) => { d.down(b); C.advance(ms); d.up(b); };
  return { out, C, d, press };
}

test('gesti: una pressione = click (dopo l’attesa del doppio)', () => {
  const { out, C, press } = setup();
  press(0, 120);
  assert.deepStrictEqual(out, []);
  C.advance(DOUBLE_MS + 10);
  assert.deepStrictEqual(out, ['0:click']);
});

test('gesti: due pressioni rapide = doppio (nessun click)', () => {
  const { out, C, press } = setup();
  press(1, 100); C.advance(150); press(1, 100);
  C.advance(DOUBLE_MS + 10);
  assert.deepStrictEqual(out, ['1:double']);
});

test('gesti: doppi ripetuti = più annullamenti', () => {
  const { out, C, press } = setup();
  for (let i = 0; i < 3; i++) { press(0, 80); C.advance(120); press(0, 80); C.advance(600); }
  assert.deepStrictEqual(out, ['0:double', '0:double', '0:double']);
});

test('gesti: pressione lunga = hold subito, al rilascio niente altro', () => {
  const { out, C, d } = setup();
  d.down(0); C.advance(HOLD_MS + 5);
  assert.deepStrictEqual(out, ['0:hold']);
  C.advance(2000); d.up(0); C.advance(1000);
  assert.deepStrictEqual(out, ['0:hold']);
});

test('gesti: i due pulsanti sono indipendenti e la ripetizione del tasto è ignorata', () => {
  const { out, C, d } = setup();
  d.down(0); d.down(0); d.down(0);   // tasto tenuto: la tastiera ripete il "giù"
  d.down(1); C.advance(100); d.up(1);
  C.advance(50); d.up(0);
  C.advance(DOUBLE_MS + 10);
  assert.deepStrictEqual(out.sort(), ['0:click', '1:click']);
});

test('gesti: pressione lenta (oltre l’attesa) seguita da un’altra = due click', () => {
  const { out, C, press } = setup();
  press(0, 100); C.advance(DOUBLE_MS + 50); press(0, 100); C.advance(DOUBLE_MS + 10);
  assert.deepStrictEqual(out, ['0:click', '0:click']);
});

// ---------- gare a tempo ----------
const tempo = { sistema: 'rally', doppio: true, giochi: 3, punti: [11, 11, 11], minuti: 15, cc: { durante: 'decisivo' } };
const pts = (w, n) => Array(n).fill(w);
test('a tempo: game unico e nessun limite di punteggio', () => {
  const st = Score.replay(tempo, ['G000', 'K1000', ...pts('A', 14), ...pts('B', 3)]);
  assert.strictEqual(Score.giochi(tempo), 1);
  assert.strictEqual(st.phase, 'play');
  assert.deepStrictEqual(st.cur.score, [14, 3]);
  assert.strictEqual(st.timer, 1000);
  assert.strictEqual(st.cur.cc, false);   // nessun cambio campo a metà punteggio
});
test('a tempo: allo scadere si gioca l’ultimo scambio e vince chi è avanti', () => {
  const ev = ['G000', 'K1', ...pts('A', 9), ...pts('B', 7), 'E'];
  let st = Score.replay(tempo, ev);
  assert.strictEqual(st.phase, 'play'); assert.strictEqual(st.timeUp, true);
  ev.push('B');                                   // ultimo scambio: 9-8
  st = Score.replay(tempo, ev);
  assert.strictEqual(st.phase, 'end'); assert.strictEqual(st.winner, 0); assert.strictEqual(st.byTime, true);
  const res = Score.result(tempo, st);
  assert.deepStrictEqual(res.sets, [[9, 8]]); assert.strictEqual(res.tempo, true);
  assert.strictEqual(Score.replay(tempo, ev.concat('A')).cur.score[0], 9);   // dopo la fine non si segna più
});
test('a tempo: parità dopo l’ultimo scambio → punto secco a chi vince lo scambio', () => {
  const ev = ['G000', ...pts('A', 7), ...pts('B', 6), 'E', 'B'];   // 7-7
  let st = Score.replay(tempo, ev);
  assert.strictEqual(st.phase, 'play'); assert.strictEqual(st.golden, true);
  st = Score.replay(tempo, ev.concat('B'));
  assert.strictEqual(st.phase, 'end'); assert.strictEqual(st.winner, 1); assert.deepStrictEqual(st.cur.score, [7, 8]);
});
test('a tempo, classico: punto secco anche se vince chi riceve; chiusura senza scambio in corso', () => {
  const cls = Object.assign({}, tempo, { sistema: 'sideout' });
  let st = Score.replay(cls, ['G000', 'A', 'A', 'B', 'B', 'B', 'B', 'B', 'E', 'X']);   // 2-1? controllo solo la chiusura
  assert.strictEqual(st.phase, 'end');
  st = Score.replay(cls, ['G000', 'E', 'X']);                       // 0-0 → punto secco
  assert.strictEqual(st.golden, true);
  st = Score.replay(cls, ['G000', 'E', 'X', 'B']);                  // chi riceve vince lo scambio → vince la gara
  assert.strictEqual(st.phase, 'end'); assert.strictEqual(st.winner, 1); assert.deepStrictEqual(st.cur.score, [0, 1]);
});
