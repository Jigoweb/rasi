# RASI: piano di correzione delle date invertite (giorno ↔ mese), pronto da eseguire

> **Nel repository:** `scripts/data-fixes/2026-11-30-date-swap/`. I percorsi `sql/...` qui sotto sono relativi a questa cartella.
> **Non è una migrazione.** Gli script non stanno in `supabase/migrations/` e non partono da soli.
> Si eseguono solo con `psql` diretto, dopo l'OK esplicito di Matteo. I comandi completi sono in `README.md`.
> `$DB_URL` è una variabile di shell locale: non va scritta nel repository.

Data: 30/11/2026, dalle 9:15 alle 10:00 circa (ora di Roma). Sprint del 30/11 chiesto da Boss.
**Lavoro solo in lettura.** Su Supabase prod `jdflzupcfwdcajxfobfj` ho eseguito solo `SELECT`: nessun INSERT, UPDATE, DELETE o DDL, nessuna migrazione. Non ho toccato le PR #81 e #82 e non ho scritto a RASI.
Gli script di scrittura (c, d) li ho provati **solo su un Postgres 17 locale** sul box, con dati finti che hanno gli stessi conteggi di prod (vedi `test_locale/`).

## TL;DR
- **I conteggi coincidono con l'audit del 27/11:** con il dry-run le righe da correggere sono **761.684**, con differenza 0 su ogni campagna. Le righe a rischio sono 909.076. In nessuna delle 5 campagne c'è una riga con giorno > 12 o fuori dal pattern invertito.
- **Novità da segnalare subito:** il 27/11 alle 16:59 un operatore RASI ha **eliminato e ricaricato INFINITY AMAZON 2024**.
  - La nuova campagna è `692ccb52`; la vecchia `ac05cdc2` non esiste più.
  - Ha usato lo stesso mapping, senza trasformazione su `data_inizio`, quindi è **ancora invertita**: 70.356 righe, come prima.
  - Alle 19:47 la campagna è passata a **`individuata`**, con **12.065 individuazioni**.
  - Non vale più la premessa «INFINITY è in `in_review` e ha 0 individuazioni».
- **Strategia:**

  | Campagna | Strategia | Righe da correggere | Individuazioni da riallineare |
  |---|---|---:|---:|
  | Sky PrimaFila 2018 | **Eliminare e ricaricare** dal file completo di RASI. Lo swap SQL è solo un ponte opzionale. | 891 (su 1.000; ne mancano 3.371) | 2, rigenerate rilanciando l'individuazione |
  | DISNEY PLUS 2023 | **Swap SQL in place** | 358.293 | 7.411 |
  | DISNEY PLUS 2024 `a08a7766` | **Swap SQL in place** | 106.862 | 3.391 |
  | DISNEY PLUS 2024 `f406204b` | **Swap SQL in place** | 225.282 | 7.155 |
  | INFINITY AMAZON 2024 `692ccb52` | **Swap SQL in place** | 70.356 | 10.177 |
- **Individuazioni:** le riallineo con SQL, copiando la data corretta dalla programmazione, nello stesso script della campagna. **Non serve rilanciare l'individuazione**, perché il matching non usa mai le date (vedi §4).
  - Oggi le individuazioni collegate sono 34.020: le 21.955 dell'audit più le 12.065 della nuova INFINITY.
  - Ne cambiano **28.136**; validate: 0.
- **Tempo stimato:** circa 15–35 minuti di scrittura in tutto, a lotti, con lock solo sulle righe toccate. Il portale resta utilizzabile (§6).

## 1. Cosa ho controllato (sola lettura)
- Lo schema di `programmazioni`, `individuazioni`, `campagne_programmazione` e `campagne_individuazione`: colonne, FK, indici e trigger.
- Tutte le funzioni `public` che leggono `data_inizio`, `data_fine` o `data_trasmissione`, e le viste e viste materializzate: **non ce n'è nessuna** che legga queste colonne.
- `upload_jobs`, `storage.objects` (file sorgente), `audit_log` (chi ha ricaricato INFINITY) e le statistiche delle tabelle (dimensioni, HOT update, vacuum).
- Il codice del repo (clone della #81 del 27/11, sola lettura): l'uso di `data_inizio` negli export e nella UI e il calcolo di `import_row_uid`.
- Per ogni campagna ho eseguito la parte (a), i pre-conteggi, e la parte (b), il dry-run. Più `00_preflight_tutte.sql` e `99_verifica_post_fix_tabella_B.sql`.
- Ho ricontrollato anche le campagne create o aggiornate dopo l'audit:
  - CHILI Avod & Fast 2024 e CHILI Tvod 2024 (27/11): nessuna colonna data valorizzata, quindi nessun rischio;
  - 20 MEDIASET 2024 e CINE32/CINE34: OK, come già visto.

## 2. Strategia per campagna

### 2.1 Sky PrimaFila 2018 (`4ad66673-8ce5-4365-9218-e7c7b1e1df56`): ELIMINARE E RICARICARE
- **Perché:**
  - la campagna è incompleta: 1.000 righe su 4.371, perché il job si è fermato su `"13/01/2018"`;
  - lo swap correggerebbe le 891 date sbagliate, ma **non recupera le 3.371 righe mancanti**;
  - il file non è più nello storage: l'ho verificato, non c'è alcun oggetto per questa campagna.
- **Formato del file:** testo `GG/MM/AAAA`. Lo dimostra l'errore Postgres sul 13/01.
  - Con la #81 il ricaricamento è corretto: nel file ci sono giorni > 12, quindi la #81 decide `dmy`.
- **Precondizioni:**
  - #81 unita e in produzione;
  - il file completo inviato da RASI;
  - l'OK di Matteo.
- **Procedura:**
  1. Eliminare la campagna dal portale. Le 2 individuazioni perdono il collegamento (FK `ON DELETE SET NULL`), oppure vengono eliminate dal flusso di cancellazione della campagna.
  2. Ricaricare il file con `apply_existing`.
  3. Rilanciare l'individuazione.
  4. Controllare con `99_verifica_post_fix_tabella_B.sql` che ci siano 4.371 righe e giorni 13–31.
  - Se la campagna ricaricata ha un id nuovo, aggiornare l'id nel file 99.
- **Ponte opzionale (solo su richiesta esplicita di Matteo):** `sql/1_primafila2018/c_fix.sql` corregge subito le 891 date esistenti e le 2 individuazioni. È inutile se il file arriva a breve.
  - Lo scambio giorno/mese è simmetrico: la data corretta ha ancora giorno ≤ 12 e giorno ≠ mese, quindi `a_precount.sql` continua a contare 891 righe. La verifica finale controlla il round-trip contro il backup, non l'azzeramento del pattern. Un secondo lancio è bloccato dalla tabella di backup: cancellarla e rilanciare `c_fix.sql` scambierebbe le date un'altra volta.

### 2.2–2.4 DISNEY PLUS 2023 / 2024 `a08a7766` / 2024 `f406204b`: SWAP SQL IN PLACE
- **Formato dei file sorgente, verificato:** **i file non esistono nello storage.**
  - Ho cercato in `storage.objects` per id campagna e per «disney»: nessun risultato.
  - Le 3 campagne non hanno alcun `upload_job`: sono state caricate dal vecchio import lato client (23/12/2025, 29/12/2025 e 12/01/2026), prima che esistessero il worker e lo storage.
  - Quindi non si può stabilire dal file se fossero date Excel vere o testo US.
- **Perché la decisione non dipende dal formato:**
  - Entrambe le ipotesi producono lo stesso pattern: celle Excel rese `m/d/yy` da SheetJS prima della #76, oppure testo US `M/1/AAAA`, letti come GG/MM.
  - Il valore giusto è comunque deterministico: «giorno D di gennaio» diventa «1° del mese D».
  - Il dry-run lo conferma:
    - Disney 2023: 12 mesi, sempre il giorno 1;
    - Disney 2024 `a08a7766`: Q1 e Q2 (1/1, 1/4);
    - Disney 2024 `f406204b`: Q3 e Q4 (1/7, 1/10).
  - L'anno non cambia mai e non c'è nessuna riga fuori criterio.
- **Perché non ricaricare:**
  - servirebbero i 3 file da RASI;
  - con la sola #81 un file in testo US tutto ambiguo verrebbe **invertito di nuovo**: serve il follow-up della #82;
  - eliminare le 3 campagne sgancia 21.953 individuazioni, che andrebbero rigenerate.
  - Lo swap ottiene lo stesso risultato senza nessuna di queste dipendenze.
- **Criterio dello swap**, rigido e senza euristiche:
  - si toccano solo le righe con `data_inizio` a gennaio e giorno tra 2 e 12, che diventano `make_date(anno, giorno, 1)`;
  - prima di scrivere, si interrompe tutto se nella campagna c'è anche una sola riga fuori da questo pattern (giorno > 12 o mese ≠ 1).
- **Precondizioni:**
  - l'OK di Matteo;
  - nessuna individuazione validata, verificata dallo script (oggi 0);
  - meglio se la #81/#82 è già unita, così nessun nuovo caricamento ricrea il problema. Lo swap però non ne dipende.

### 2.5 INFINITY AMAZON 2024 (`692ccb52-165c-4e64-881c-ee9baba37e1a`): SWAP SQL IN PLACE
- **Che cosa è cambiato:**
  - `audit_log`: il 27/11 alle 16:59 un operatore RASI ha fatto `DELETE` della campagna `ac05cdc2`, poi `INSERT` della nuova `692ccb52`;
  - job `f24544ed`: file `INFINITY AMAZON 2024_normalizzato.xlsx`, `apply_existing`, nessuna trasformazione su `data_inizio`, `data_fine` con `eu_date_to_iso`;
  - individuazione completata alle 19:47, con 12.065 individuazioni (0 validate).
- **Formato del file:** **testo `01/MM/2024`**, dedotto.
  - Dal 16/11 (#76) il worker converte le celle data Excel vere in ISO prima del parsing.
  - Un caricamento del 27/11 con date Excel sarebbe quindi corretto. Siccome è invertito, la colonna `data_inizio` è testo.
  - I file sono ancora nello storage, sia il vecchio sia il nuovo. Non li ho aperti, perché servirebbe la service key e la consegna era di sola lettura. Se serve la prova diretta, si apre il file dalla dashboard.
- **Perché lo swap:**
  - c'è la prova interna al 100%: dopo lo swap, su 83.234 righe su 83.234 `data_inizio` cade nel mese di `data_fine` ed è ≤ `data_fine`;
  - lo swap preserva le 12.065 individuazioni.
  - Eliminare e ricaricare dopo la #81 funzionerebbe (colonna tutta ambigua → `dmy` di default, corretto per questo file). Però richiede un'azione di RASI e il rilancio dell'individuazione, e oggi la campagna è già in uso.
- **Criterio:** quello delle Disney, più un vincolo: `data_fine` deve essere uguale all'ultimo giorno del nuovo mese.
- **Precondizioni:**
  - l'OK di Matteo;
  - chiedere a RASI di **non ricaricare né approvare** INFINITY fino alla correzione. Con l'upload attuale, un nuovo caricamento senza #81/#82 la reinverte.

## 3. Ordine di esecuzione (con l'OK di Matteo)
1. `sql/00_preflight_tutte.sql`: tutte le righe devono avere `ok = true`. Oggi è così.
2. **INFINITY** (`sql/5_infinity2024/c_fix.sql`): la più piccola e con la prova più forte, ci fa da campagna pilota.
   - Facoltativo, per la checklist A («rollback testato su una campagna»):
     - lanciare `d_rollback.sql` e controllare con `a_precount.sql` che si torni a 70.356 righe da correggere;
     - eliminare le 2 tabelle di backup di INFINITY;
     - rilanciare `c_fix.sql`.
   - Lo stesso ciclo è già stato provato in locale (`test_locale/test_run.log`).
3. **DISNEY PLUS 2024 `a08a7766`**, poi **`f406204b`**, poi **DISNEY PLUS 2023**, la più grande.
4. Dopo ogni campagna, lanciare `99_verifica_post_fix_tabella_B.sql` e confrontare con la colonna «Dopo» di `counts_tabella_B.md`.
5. **PrimaFila**: quando arriva il file e la #81 è in produzione, eliminare e ricaricare, poi rilanciare l'individuazione (§2.1).
6. Facoltativo: `VACUUM (ANALYZE) public.programmazioni;`. L'autovacuum parte comunque da solo (scale factor 0,02).
7. Le tabelle di backup restano finché la checklist non è chiusa. Si eliminano dopo, con l'OK di Matteo.

**Come si esegue:**
- con `psql` su connessione diretta (non pooler in transaction mode), come ruolo `postgres`. Dalla root del repository, con `$DB_URL` già esportata nella shell e mai committata:

```bash
psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/data-fixes/2026-11-30-date-swap/sql/00_preflight_tutte.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/data-fixes/2026-11-30-date-swap/sql/5_infinity2024/a_precount.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/data-fixes/2026-11-30-date-swap/sql/5_infinity2024/b_dryrun.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/data-fixes/2026-11-30-date-swap/sql/5_infinity2024/c_fix.sql
```

  Stesso schema per le altre campagne, nell'ordine del punto 2–3. Il rollback è `d_rollback.sql` della stessa cartella. I flag `\set ON_ERROR_STOP on` e `lock_timeout` sono anche dentro gli script.
- il `statement_timeout` di default in prod è 120 s, e gli script di scrittura lo alzano a 15 minuti per sessione.
- L'`execute_sql` del connector non va bene: ha un limite di tempo, e lo script è fatto di più transazioni in sequenza.

## 4. Individuazioni: riallineamento SQL, non rilancio
- **Come salvano le date:** `process_programmazioni_chunk` **copia** `data_trasmissione`, `data_inizio`, `data_fine` e `sales_month` dalla programmazione al momento del match. Non le ricalcola mai.
  - Oggi la copia è identica: le individuazioni già disallineate dalla loro programmazione sono 0.
- **Il matching non usa le date:** `match_programmazione_to_partecipazioni` usa titoli, `anno*`, stagione ed episodio.
  - Il mandato si controlla con `artist_mandate_covers_year(artista, anno della campagna di individuazione)`, cioè con l'anno della campagna, non con le date della riga.
  - L'anno, comunque, non cambia mai con lo swap.
  - Quindi rilanciare l'individuazione darebbe **le stesse individuazioni**, cambiando solo le date copiate. Il riallineamento SQL dà lo stesso risultato senza ricreare righe (id, note e stati restano).
- **La RPC esistente `riallinea_individuazioni_da_programmazioni` non basta:** copia solo `data_trasmissione` e gli orari, non `data_inizio`. Per questo ogni `c_fix.sql` ha un suo passo c2.
- **Come lo fa lo script:**
  - un backup dedicato (`..._ind`) con id, valore vecchio e valore nuovo;
  - aggiorna solo le individuazioni che hanno ancora il valore vecchio;
  - verifica che il numero di righe aggiornate sia quello atteso;
  - verifica finale: 0 individuazioni disallineate dalla programmazione.
- **Transazione:** è lo stesso script della campagna, ma una transazione separata, dopo i lotti delle programmazioni.
  - Se fallisce, le programmazioni sono già corrette e le individuazioni restano vecchie ma intatte. Si rilancia solo c2, oppure si fa il rollback completo con `d_rollback.sql`.
- **Eccezione PrimaFila (ricaricamento):** le righe vengono ricreate con id nuovi, quindi l'individuazione va rilanciata. Erano 2 individuazioni.

## 5. Impatto su tabelle derivate, trigger, RPC e dashboard
| Oggetto | Effetto dello swap |
|---|---|
| Trigger `update_programmazioni_search_vector` (BEFORE UPDATE, per riga) | Ricalcola il tsvector dal titolo: stesso valore, solo costo CPU. |
| Trigger `programmazioni_match_keys_sync` | Non scatta: è `UPDATE OF titolo, anno`. |
| Trigger `trg_programmazioni_count_update` (per statement, con transition table) | Saltato con `SET LOCAL rasi.skip_programmazioni_count_trigger = 'on'`: la campagna non cambia, quindi `programmazioni_count` resta uguale. Senza lo skip calcolerebbe delta 0 dopo aver letto 2 transition table da centinaia di migliaia di righe. |
| `individuazioni`: `audit_log_trigger('solo_update_utente')` | Non scrive nulla: `auth.uid()` è NULL da psql. Fanno da traccia le tabelle di backup. |
| `individuazioni`: `individuazioni_notify` | 28.136 `pg_notify('individuazione_insert')`. Nel codice dell'app non c'è nessun listener (compare solo in `db/init`), quindi è innocuo. |
| Viste e viste materializzate | Nessuna legge queste colonne. |
| `get_dashboard_metrics` / `get_dashboard_stats` | Usano solo `data_trasmissione` nel mese corrente: nessun effetto. |
| `get_individuazione_episode_alerts*` | Mostrano `data_trasmissione`: cambia solo per PrimaFila, che però viene ricaricata. |
| `riprocessa_campi_programmazioni` / «Correggi dati dal file» | Non coinvolti: aggiornano solo `data_trasmissione`. |
| `campagne_programmazione.data_inizio/data_fine/statistiche` | Vuoti (`{}`) per tutte e 5: nessun riallineamento. |
| `campagne_individuazione.statistiche` | Contano match e righe, non date: invariati. |
| `import_row_uid` | È l'hash della riga grezza del file, non del valore salvato: lo swap non lo tocca. |
| UI: periodo della campagna | Calcolato da min/max di `data_trasmissione`. Disney e INFINITY non hanno `data_trasmissione`, quindi la UI non mostra il loro periodo né prima né dopo. Il controllo D della checklist («Disney 2023 gennaio–dicembre») va fatto sui dati, con il file 99, non a vista. |
| Export individuazioni (`individuazioni-export.service.ts`) | Esporta `data_inizio` e `data_trasmissione`: **gli export già consegnati a RASI hanno le date sbagliate** e vanno rifatti dopo la correzione. |

## 6. Tempi, lotti e lock
- **Volumi:**
  - `programmazioni`: 5,8 milioni di righe, heap 2,8 GB più 3,0 GB di indici (14 indici, di cui 3 GIN: search, trgm sul titolo, metadati). Il DB è di 7,1 GB.
  - Solo circa il 9% degli update storici è HOT. Va quindi messo in conto che quasi ogni riga aggiornata inserisca nuove voci in tutti gli indici.
- **Lotti:** uno per valore vecchio, ognuno in una transazione con asserzione sul numero di righe.
  - Disney 2023: 11 lotti da circa 31–34 mila righe;
  - Disney 2024 `f406204b`: 2 lotti da 110–115 mila righe;
  - Disney 2024 `a08a7766`: 1 lotto da 106.862 righe;
  - INFINITY: 1 lotto da 70.356 righe;
  - (PrimaFila ponte: 1 lotto da 891 righe.)
- **Stima, da confermare:**
  - circa 0,5–2 ms a riga sugli indici: **Disney 2023 6–12 minuti, il resto 5–15 minuti, in tutto 15–35 minuti**;
  - in locale, su una tabella senza indici: 5 secondi per Disney 2023.
  - WAL: circa 1–2 GB (max_wal_size 4 GB).
  - Bloat temporaneo: circa 0,75 GB di tuple morte, che l'autovacuum recupera. Il disco deve avere almeno 2 GB liberi.
- **Lock:**
  - `UPDATE` prende ROW EXCLUSIVE sulla tabella: **non blocca letture né insert** di altre campagne, e blocca le righe toccate solo per la durata del lotto;
  - c0 prende `FOR UPDATE` sulla riga della campagna per pochi secondi;
  - `lock_timeout = 10s`: se qualcosa tiene un lock, lo script fallisce invece di mettersi in coda.
- **Rischio di conflitto:** con un'individuazione, un ricaricamento o un «Correggi dati» lanciati in parallelo sulle stesse campagne. Il preflight lo controlla.
  - **Finestra consigliata:** fuori orario RASI, chiedendo a RASI di non lavorare su queste campagne.
- **Lock vecchi:** 39 campagne hanno `processing_by` ancora valorizzato da run vecchi, comprese le 3 Disney (gennaio 2026 e dicembre 2025). Gli script lo ignorano se più vecchio di 6 ore. È una scoperta a margine, da non correggere ora.

## 7. File
- `PLAN.md`: questo documento.
- `counts.csv`: per campagna, conteggi prima e dopo, audit, delta e individuazioni.
- `counts_tabella_B.md` / `counts_tabella_B.csv`: stessi numeri nel formato della tabella B della checklist (le prime 4 colonne sono identiche).
- `sql/00_preflight_tutte.sql`: preflight comune (sola lettura).
- `sql/<n>_<campagna>/` per ogni campagna:
  - `a_precount.sql` (lettura);
  - `b_dryrun.sql` (lettura: gruppi vecchio → nuovo, riepilogo «dopo» simulato, individuazioni);
  - `c_fix.sql` (**scrittura**: preflight, backup in `public_backup.rasi_fix_backup_20261130_<campagna>` e `_ind`, lotti con asserzioni, riallineamento delle individuazioni, verifica finale);
  - `d_rollback.sql` (**scrittura**: ripristino dai backup, tocca solo le righe che hanno ancora il valore nuovo).
- `sql/99_verifica_post_fix_tabella_B.sql`: verifica dopo la correzione (lettura).
- `gen_sql.py`: genera gli SQL, così ogni modifica vale per tutte le campagne.
- `raw/`: output grezzi delle SELECT di oggi.
- `test_locale/`:
  - schema e dati finti, con gli stessi conteggi di prod per Disney 2023 e INFINITY;
  - `test_run.log`: ciclo a → c → a → c di nuovo, che deve fallire (lo script non si può rilanciare per errore) → d → a, tutto superato.

## 8. Cosa serve da Matteo (blocchi aperti)
1. **OK esplicito** a eseguire `c_fix.sql` su INFINITY e sulle 3 Disney: è una scrittura in prod su dati del cliente. Va deciso anche chi lo lancia: serve una connessione psql diretta, con credenziali che io non ho e non chiedo.
2. **INFINITY ricaricata e individuata da RASI il 27/11:**
   - va aggiornata la bozza di mail (punto «ancora in revisione»);
   - va chiesto a RASI di non ricaricarla né usarla per ripartizioni finché non è corretta.
3. **#81/#82:** consiglio di unirle **prima** dello swap, così un nuovo caricamento non ricrea il problema. Non è un requisito tecnico dello swap.
4. **PrimaFila:** serve il file completo da RASI (mail già in bozza, da mandare solo con il suo OK). Swap ponte nel frattempo: sì o no.
5. **Export già consegnati:** le individuazioni di Disney e INFINITY sono già state esportate o usate per ripartizioni? Se sì, vanno rifatte dopo la correzione.
6. **Bozza della comunicazione a RASI:** il punto «[DA CONFERMARE] individuazioni riallineate, non serve rifarle a mano» si può confermare: è vero per Disney e INFINITY; per PrimaFila l'individuazione si rilancia dopo il ricaricamento.

## 9. Discrepanze rispetto all'audit del 27/11
- **INFINITY:** id cambiato (`ac05cdc2` → `692ccb52`), stato `in_review` → `individuata`, individuazioni da 0 a 12.065. Righe e date sbagliate sono identiche: 83.234 / 70.356.
- **Individuazioni coinvolte:** oggi 34.020 collegate, non più 21.955. Ne cambiano davvero 28.136: quelle collegate a righe con giorno = mese non cambiano (per esempio, su 8.068 in Disney 2023 ne cambiano 7.411). Il «21.953» che compare nell'audit (§Raccomandazioni) è giusto: conta solo le 3 Disney. Con le 2 di PrimaFila il totale è 21.955.
- **PrimaFila:** dopo lo swap le date cadono tra il 01/01 e il **01/07/2018**. Nell'audit c'è scritto «10/07»: è un refuso giorno/mese, i dati sono coerenti.
- Nessun'altra differenza: 761.684 righe sbagliate e 909.076 a rischio, campagna per campagna.
