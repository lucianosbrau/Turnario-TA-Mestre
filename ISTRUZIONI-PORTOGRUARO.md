# ISTRUZIONI PORTOGRUARO — consegna alla nuova sessione

> Questo file e' il documento di CONSEGNA per il progetto "Turnario TA Portogruaro".
> La sessione che legge questo file NON ha la memoria della sessione di Mestre: qui c'e'
> tutto quello che serve per partire, costruire e mantenere l'app con le stesse garanzie.
> Prima regola di questa consegna: il progetto Portogruaro vive in una REPO NUOVA
> (es. `Turnario-Portogruaro`), separata da `Turnario-TA-Mestre`. Non toccare mai Mestre.

## 1. Il progetto in una frase

PWA "Turnario TA Portogruaro": gestionale dell'avvicendamento del personale del turno,
derivata dall'app di Mestre (repo `lucianosbrau/Turnario-TA-Mestre`, versione di partenza
**1.5.1**) ma con usi diversi:

- si apre da **UN SOLO PC** (niente sincronizzazione multi-dispositivo, niente cloud);
- la sincronizzazione e' un MODULO FACOLTATIVO (js/sync.js): in Portogruaro resta
  semplicemente escluso dall'import — nessun Supabase, nessun codice-link, nessuna
  password del dispositivo, nessuna fusione fra PC;
- i dati vivono nel browser di quel PC; la sicurezza contro la perdita di dati e'
  il **backup JSON** con un click (e il promemoria periodico, vedi 6).

## 2. Specifica: cosa ELIMINARE rispetto a Mestre (deciso dal committente)

1. **Pagina "Sala Operativa" intera**:
   - lenzuolo SO (`#lenzuolo-so`), riga TURNI SO, causali SO e Mis riservate SO;
   - archivio rinforzi esterni (`soRinforzi`, finestre aggiunta/eliminazione);
   - l'export Excel con foglio "Sala Operativa" (resta solo il foglio Presenze);
   - le voci di menu/navigazione che portano a quella pagina;
   - i riferimenti SO nel conteggio (riga SO115, spec SO115 nelle persone).
2. **Righe di conteggio a piè del foglio Presenze (lenzuolo)**: via quasi tutte.
   Resta SOLO:
   - **PERSONALE IN TURNO** (quanti in servizio per ogni turno);
   - **AUTISTI 3°/4° in sede** (autisti di 3° o 4° grado presenti);
   - l'**allarme/rosso sugli autisti 3°/4°** resta, ma con SOGLIA NUOVA
     (a Mestre e' "<5: rosso"): **numero da definire col committente** (placeholder
     in js/config.js, es. `SOGLIA_AUTISTI_MIN = null` finche' non deciso);
   - il banner delle criticita' future resta agganciato SOLO a questa soglia
     (stessa logica di Mestre: unico, con data e motivo, solo dopo inserimento causale,
     chiudibile con la X).
3. Le colonne per persona a fondo riga (L, L estive, R): **da confermare col
   committente** se tenerle; in prima ipotesi si tengono (costo zero, utile lettura).

## 3. Specifica: cosa TENERE da Mestre

- Motore dei turni IDENTICO (js/engine.js): ciclo 4 giorni (delta%4: 0=D, 1=N,
  2-3=non turno), slot A1-A8, `attivoIn` con dal/al/eliminato, `rpEffettivo`
  (eccezione > storico > base), data LOCALE (todayIso con TZ Europe/Rome).
  L'ANCORA di calibrazione di Portogruaro e' **DA DEFINIRE** (a Mestre: 2026-09-01 = D A3).
- Lenzuolo anno intero a scorrimento orizzontale, nomi fissi a sinistra, intestazioni
  sticky, colori (L verde acceso bordo nero, righe grigie per non attivi).
- Gestione del personale: inserimento (obbligatori solo cognome+nome), cancellazione
  reversibile, cambio RP con decorrenza, filtro "solo in servizio", gestione omonimi.
- Causali: da confermare l'elenco Portogruaro (ipotesi: RP, L, R; Mis da chiedere).
- Export Excel SpreadsheetML (foglio Presenze) + backup/import JSON.
- Anno di default: DA CHIEDERE al committente (a Mestre e' 2027).

## 4. Architettura e convenzioni tecniche EREDITATE (non negoziabili)

- PWA statica pura: HTML/CSS/vanilla JS (moduli ES). **NESSUNA libreria, NESSUN
  strumento di build nel repository**: i bundle esistono SOLO in /tmp per i test.
- File: js/config.js (APP_VERSION, ANCORA, CAUSALI, SLOT, GRADI, soglie),
  js/engine.js, js/store.js (localStorage, chiave tipo "turnario-pg-v1"), js/ui.js,
  js/main.js, sw.js, index.html, css/style.css. js/sync.js NON va nemmeno copiato.
- **APP_VERSION e CACHE del service worker si incrementano INSIEME**
  (es. "1.0.0" + "turnario-pg-v1.0.0"): il collaudo statico verifica la coppia.
- Sostituzioni in blocco di selettori CSS VIETATE (incidente "pagina rossa" v0.15):
  ogni selettore del lenzuolo esiste sempre anche se la pagina SO non c'e' piu'.
- Dati personali MAI nel repository (seed fittizio di collaudo, dati veri solo nel
  browser). Il repository e' pubblico: niente cognomi veri nel codice, nei test,
  nelle PR, nei verbali.

## 5. Collaudi (regola d'oro: OGNI FIX NASCE COL SUO TEST)

- Cartella `test/` con suite `reg-*.js/.mjs` + `test/run.sh` che le esegue tutte
  (TZ=Europe/Rome; bundle esbuild in /tmp con NODE_PATH=/tmp/node_modules;
  fallimento = uscita con codice != 0). Struttura copiabile da Mestre:
  - reg-statico.js: coppia APP_VERSION/CACHE, id JS<->HTML, selettori CSS, menu causali;
  - reg-motore: baseline turni (quando avremo l'ancora), invarianti delta%4, attivoIn;
  - reg-conteggi-soglie: righe di conteggio con valori attesi e SOGLIA AUTISTI rossa,
    banner criticita' unico/databile/chiudibile;
  - reg-cancellazione: eliminazione reversibile + recupero + omonimi;
  - reg-export-excel: XML SpreadsheetML valido, foglio Presenze, backup JSON;
  - reg-oggi: data locale Europe/Rome alle 00:30.
- CI GitHub Actions (workflow come "Collaudi automatici" di Mestre) a OGNI PR:
  suite + (opzionale) e2e Playwright/Chromium con service worker. Il nome del job
  della CI va inserito nel ruleset come check richiesto (vedi 7).
- jsdom: stub di alert/confirm/prompt/scrollIntoView; APP_BUNDLE per le suite UI.

## 6. Procedure di sicurezza e verifica (quando si modifica o si cerca un bug)

1. **Prima di toccare**: leggere CONTINUITA.md e test/README.md; `git status`;
   aprire i file coinvolti e i pattern vicini (niente modifiche alla cieca).
2. **Cercare un bug**: riprodurlo prima in un test che FALLISCE, poi correggere
   finche' il test passa (regressione); quindi suite completa: `sh test/run.sh`
   deve dare "TUTTE LE SUITE PASSATE".
3. **Ogni rilascio**: APP_VERSION + CACHE insieme; nota in CONTINUITA.md (cosa,
   perche', come verificato); PR con titolo/corpo via file (heredoc /tmp, MAI
   inline con backtick); CI verde.
4. **Backup per il committente** (niente cloud): bottone "Copia di sicurezza" =
   scarico JSON datato; promemoria ogni N settimane se l'ultimo backup e' vecchio;
   il PC di Portogruaro tiene le copie anche su una cartella di rete se esiste.
5. **Lezioni imparate a Mestre** (evitare di reimpararle a spese del committente):
   - `(campo + "" || "")` produce la STRINGA "undefined" per i campi assenti:
     usare la coercizione sicura;
   - il seed non deve MAI sovrascrivere il lavoro (in Portogruaro vale comunque
     contro l'import di un backup vuoto sopra uno pieno);
   - togliere una causale che deve "restare tolta" richiede che la cancellazione
     porti informazione (a Mestre: lapidi con orario) — non serve perche' qui
     non c'e' fusione fra PC, ma NON reintrodurre mai unioni di archivi;
   - i timer del polling vanno azzerati nelle finally (loading-freeze);
   - le password/lock: non applicare qui (un solo PC), ma se un domani servisse,
     prima regola: mai restare senza lucchetto (cambio rifiutato = vecchia valida).

## 7. Regole di rilascio e protezione della repo (dal giorno UNO)

- Il committente crea la repo NUOVA pubblica (con README) e collega la sessione.
- **Ruleset su main ATTIVATO E VERIFICATO prima del primo rilascio**: Require PR
  (0 approvazioni) + Require status checks con il job della CI + Block force pushes
  + Restrict deletions. Verificare via API: enforcement = "active" e
  required_status_checks NON vuoto (a Mestre il ruleset era rimasto DISABLED per
  settimane senza accorgersene: verificare sempre via API, non a occhio).
- Flusso: branch `vibe/<slug>` -> PR -> CI verde -> il committente preme
  "Enable auto-merge" (o merge web) -> dopo la fusione: pull di main, cancellazione
  del ramo, aggiornamento CONTINUITA. I merge via CLI/API sono bloccati
  dall'account GitHub ("Merging pull requests via CLI is not allowed"): non
  insistere, non sono aggirabili da permessi.
- MAI push diretto su main; MAI forzature; il ramo del task si cancella dopo il merge.

## 8. Checklist di partenza (in ordine)

1. Repo nuova + sessione collegata (fatto dal committente).
2. Chiedere al committente: ANCORA (data -> fase/salto), elenco PERSONALE, anno
   di default, elenco CAUSALI, SOGLIA allarme autisti 3°/4°, soglia "L estive" (se resta).
3. Ossatura: copiare da Mestre engine/store/ui/main/config adattati (SENZA sync,
   SENZA Sala Operativa, con i tagli del punto 2), seed fittizio, sw.js, Pages.
4. Ruleset (punto 7) + CI + test/ con le prime suite (statico, motore, conteggi).
5. Prima release 1.0.0 con verbale in CONTINUITA e verifica Pages dal PC del turno.
