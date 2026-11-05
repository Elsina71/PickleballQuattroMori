# Pulsanti Flic per lo scoresheet

Un pulsante Flic 2 per squadra (al polso di un giocatore):

| Gesto | Cosa fa |
|---|---|
| 1 pressione | la squadra vince l'azione (punto o cambio palla); a inizio game fa partire il game con quella squadra al servizio |
| 2 pressioni rapide | annulla l'ultima azione (ripetendo si annullano più azioni) |
| pressione lunga | chiede di azzerare la partita: si conferma con una seconda pressione lunga entro 5 secondi (o sullo schermo). Subito dopo, 2 pressioni rapide la ripristinano |

Il punteggio si può sempre tenere anche toccando lo schermo: pulsanti e tocchi si possono usare insieme.

## Collegamento A — tablet, telefono o PC: Flic come tastiera Bluetooth (consigliato)

1. Nell'app Flic imposta il pulsante come **tastiera (HID)** e scegli un tasto diverso per ogni pulsante.
2. Abbina il pulsante al tablet/PC dalle impostazioni Bluetooth, come una tastiera.
3. Nello scoresheet: **Pulsanti Flic e voce → Abbina tasto** accanto a "Pulsante 1", premi il Flic; poi lo stesso per il pulsante 2.

Se il Flic manda un tasto diverso per click, doppio click e pressione lunga, si abbinano in
"Tasti separati per i gesti". Da verificare con i pulsanti veri: quale delle due modalità offre l'app Flic.

## Collegamento B — PC Windows/Linux con il programma ufficiale Flic

1. Avvia il programma Flic: su Windows `FlicSDK.exe 127.0.0.1 5551`
   (https://github.com/50ButtonsEach/fliclib-windows), su Linux `flicd -f flic.sqlite3`.
2. Abbina ogni pulsante una volta: `python ponte_flic.py abbina` (tieni premuto il Flic finché si collega).
3. Avvia il ponte: `python ponte_flic.py`
4. Nello scoresheet: **Pulsanti Flic e voce → Collega**, poi **Abbina dal ponte** e premi il pulsante della squadra.

Il ponte usa solo Python 3 (nessun pacchetto da installare) e accetta collegamenti solo dallo stesso PC.

## Prove senza i pulsanti

- **Simulatore sullo schermo**: Pulsanti Flic e voce → Mostra simulatore. I due pulsanti grandi
  si comportano come i Flic (tocco, doppio tocco, tenuto premuto).
- **Tastiera del PC**: di serie il pulsante 1 è il tasto `1` e il pulsante 2 il tasto `2`
  (tocco, doppio tocco, tenuto premuto un secondo).
- **Ponte simulato**: `python ponte_flic.py --simula`, poi nello scoresheet Collega e abbina
  scrivendo `1` e `2`; i gesti si scrivono `1`, `1d`, `1h`, `2`, `2d`, `2h`.

La libreria `fliclib.py` è quella ufficiale di Flic (licenza CC0).
