# Pickleball Club Manager 🏓

Web app responsive (telefono, tablet, PC) per gestire le attività di un circolo di pickleball:
prenotazione dei campi, tornei, classifiche, corsi e lezioni. Interfaccia in italiano.

Dati online su **Firebase** (progetto `pickleball-quattromori`): database Firestore condiviso in tempo reale,
accesso con Firebase Authentication (email + password, con **conferma dell'email**), pubblicazione su Firebase Hosting.

App online: https://pickleball-quattromori.web.app

## Pubblicazione

Dalla cartella `pickleball-manager`, con Firebase CLI e l'account del progetto:

```
firebase deploy --only hosting,firestore:rules
```

## Amministratori

- **Principali**: UID indicati in `firestore.rules` e in `js/firebase-config.js` (devono coincidere).
- **Altri**: dall'app, Amministrazione → Utenti → ruolo "Admin" (raccolta `admins`).
- Il codice utente (UID) si legge nella pagina del profilo.

## Sicurezza (firestore.rules)

- Tutti vedono circolo, tornei, classifiche, corsi e occupazione dei campi.
- Email e telefono li vedono solo l'interessato e gli amministratori.
- Gli utenti con email confermata possono prenotare/annullare i propri slot (uno per campo e orario),
  iscriversi ai tornei con iscrizioni aperte e ai corsi; ognuno modifica solo il proprio profilo.
- Tutto il resto solo gli amministratori.

## Prove in locale

Con gli emulatori Firebase (`firebase emulators:start --only auth,firestore --project demo-pickleball`)
e la pagina aperta su `http://localhost:…/?emulatore`. In Amministrazione → Dati si possono caricare
dati di esempio (non toccano gli account registrati).

## Logo

Logo del Quattro Mori Pickleball Team in `img/` (originale in `img/logo-originale.jpg`, non pubblicato): barra in alto,
icona del browser, icona per la schermata Home del telefono (`manifest.webmanifest`).

## Funzioni

- **Utenti**: registrazione (con conferma dell'email), accesso e recupero password; nome, cognome, email, telefono e sesso (serve per i tornei
  maschili, femminili e misti); ruoli utente / amministratore.
- **Prenotazione campi**: griglia giorno per giorno (campi × orari), slot di durata configurabile,
  limite di prenotazioni al giorno e giorni di anticipo; l'admin può prenotare per altri o bloccare slot.
- **Prenotazioni per l'amministratore** (Admin → Prenotazioni): calendario del mese con i giorni prenotati cerchiati
  di rosso (e il numero di prenotazioni), elenco del giorno e "Visualizza tutte le prenotazioni" divise giorno per giorno;
  per ognuna nome e telefono, Modifica e Cancella. Solo prenotazioni future.
- **Tornei** maschili, femminili, misti o open, con iscrizione online e controllo del sesso
  (nel doppio misto la coppia deve essere uomo + donna):
  - gironi + eliminazione diretta, anche con **gironi “zoppi”** (es. 4-3-3, con bye);
    per **ogni girone** si sceglie **tutti contro tutti** oppure **formula FIVB** (1-4, 2-3, vincenti/perdenti; gironi da 3 o 4)
  - girone unico, eliminazione diretta, doppia eliminazione (con bye automatici)
  - **all'americana**: iscrizione individuale, compagni a rotazione senza ripetere compagni/avversari, riposi a rotazione
  - **torneo fantasma**: iscrizione individuale e compagno sorteggiato a ogni gara. Gironi individuali
    (classifica sulle medie per partita), poi fase finale con i migliori 4/8/16/32: a ogni turno nuovo sorteggio,
    la coppia vincente passa e quella perdente esce; con 4 giocatori rimasti finale secca, con coppie sorteggiate
    o scelte dall'organizzatore (posizioni per coppie: vincitori 1°, sconfitti 2°,
    coppie eliminate nel turno precedente 3°, poi 5°…)
  - **americana a tempo**: squadre fisse (coppie iscritte oppure sorteggiate a inizio torneo), gare a tempo in cui
    vince chi fa più punti (pareggio possibile); calendario a turni senza ripetere gli avversari fino al numero massimo
    di partite per squadra; classifica con punti fatti/subiti, vince il miglior **quoziente punti** o chi ha fatto
    **più punti** (scelta dell'organizzatore); il torneo si può anche interrompere prima
  - nei tornei **misti** americana e fantasma formano quante più coppie uomo + donna possibile (anche le squadre sorteggiate dell'americana a tempo)
  - partite a **1 set** o **2 set su 3**, ai **9, 11, 15 o 21** punti (terzo set configurabile), 2 punti di scarto
  - ritiro / forfait, classifiche dei gironi con scontro diretto e classifica avulsa, finale 3°/4° opzionale
- **Classifica sociale** (interna al circolo): per ogni torneo si sceglie se **non assegna punti**, se usa la
  tabella di una **tipologia** oppure una **tabella personalizzata**; punti del piazzamento × coefficiente.
  I punti delle tabelle sono **di coppia**: nel doppio (anche americana e fantasma) ogni giocatore ne riceve **metà**.
- **Ranking interno per categoria**: Generale maschile e femminile (tutti i tornei, Open compresi), Singolare
  maschile/femminile, Doppio maschile/femminile/misto, Open; nella scheda del giocatore totale e classifiche parziali.
- **Premi**: fedeltà (prenotazioni giocate → ⭐ stelle, 10 stelle = ☄️ cometa, 10 comete = 🪐 pianeta, poi ☀️ e 🌌; soglie
  decise dall'admin), medagliere 🥇🥈🥉 automatico sui podi, 🏆 trofei per punti e 🏓 racchette per tornei giocati
  (livelli Bronzo → Diamante, soglie decise dall'admin).
- **Spazio editoriale in home**: due articoli “In evidenza” con foto (ridotta e salvata nel database; senza foto una palla da pickleball), titolo, testo e link facoltativo, gestiti in Amministrazione.
- **Corsi e lezioni**: creazione, promozione in home (“in evidenza”), iscrizione online con posti limitati.
- **26 temi grafici** a scelta di ogni utente (pulsante 🎨, salvato nel profilo): colori, caratteri e decorazioni —
  Moderno, Notte, Quattro Mori, American Diner, College USA, Funny, Tropicale, Neon Arcade, Pastello, Tennis Club Vintage,
  Fumetto, Minimal Nordico, Aurora, Sport Energy, Natura, Brutalista, Lusso, Pop Memphis, Retro '70, Oceano,
  Cartoon Classico, Kawaii, Cartoon Avventura, Pro Tour, Kitchen, Semplice. I caratteri si scaricano solo per il tema scelto.

## Struttura

```
index.html        pagina principale
css/style.css     grafica
css/temi.css      temi grafici (generati)
js/temi.js        elenco dei temi e caricamento dei caratteri
mockups/          anteprime dei temi (non pubblicate)
js/logic.js       regole dei tornei (formule, gironi, tabelloni, americana, piazzamenti, ranking)
js/store.js       stato dell'app
js/cloud.js       collegamento a Firebase (dati in tempo reale, accesso)
js/firebase-config.js  configurazione del progetto e amministratori principali
firestore.rules   regole di sicurezza del database
js/demo.js        dati di esempio
js/app.js         interfaccia
```
