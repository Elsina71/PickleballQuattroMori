# Pickleball Club Manager 🏓

Web app responsive (telefono, tablet, PC) per gestire le attività di un circolo di pickleball:
prenotazione dei campi, tornei, classifiche, corsi e lezioni. Interfaccia in italiano.

> **Stato: bozza.** Per ora dati e account sono salvati nel browser del dispositivo (localStorage).
> Il passo successivo è collegarla a un progetto **Firebase dedicato** (database Firestore, login con
> Firebase Authentication e pubblicazione su Firebase Hosting).

## Come si prova

Apri `index.html` con un piccolo server locale (ad esempio `python -m http.server` nella cartella)
e tocca **Carica dati di esempio** nella home. Account di prova:

- amministratore: `admin@demo.it` / `admin123`
- giocatore: `giocatore@demo.it` / `demo123`

Senza dati di esempio, il primo account registrato diventa amministratore.

## Funzioni

- **Utenti**: registrazione e accesso; ruoli utente / amministratore; profilo con livello di gioco.
- **Prenotazione campi**: griglia giorno per giorno (campi × orari), slot di durata configurabile,
  limite di prenotazioni al giorno e giorni di anticipo; l'admin può prenotare per altri o bloccare slot.
- **Tornei** con iscrizione online (singolo, doppio con scelta del compagno, americana individuale):
  - gironi + eliminazione diretta, anche con **gironi “zoppi”** (es. 4-3-3, con bye);
    per **ogni girone** si sceglie **tutti contro tutti** oppure **formula FIVB** (1-4, 2-3, vincenti/perdenti; gironi da 3 o 4)
  - girone unico, eliminazione diretta, doppia eliminazione (con bye automatici)
  - **all'americana**: compagni a rotazione, senza ripetere compagni/avversari, riposi a rotazione
  - **torneo fantasma**: in arrivo
  - partite a **1 set** o **2 set su 3**, ai **9, 11, 15 o 21** punti (terzo set configurabile), 2 punti di scarto
  - ritiro / forfait, classifiche dei gironi con scontro diretto e classifica avulsa, finale 3°/4° opzionale
- **Classifiche per giocatore**: tipologie di torneo con tabella punti per piazzamento × coefficiente;
  filtri per tipologia, disciplina e sesso; storico del giocatore.
- **Corsi e lezioni**: creazione, promozione in home (“in evidenza”), iscrizione online con posti limitati.
- **Stili grafici** a scelta di ogni utente: Moderno, Funny, Semplice, Notte.

## Struttura

```
index.html        pagina principale
css/style.css     grafica e temi
js/logic.js       regole dei tornei (formule, gironi, tabelloni, americana, piazzamenti, ranking)
js/store.js       dati e accesso (bozza locale, da collegare a Firebase)
js/demo.js        dati di esempio
js/app.js         interfaccia
```
