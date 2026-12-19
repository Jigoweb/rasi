# Correzione date invertite — 30/11/2026

Script operativi, una tantum, per le 5 campagne RASI con giorno e mese scambiati: **761.684** righe di `programmazioni` e **28.136** `individuazioni` da riallineare. Il dettaglio del dry-run, incluso il ricaricamento INFINITY `692ccb52` del 27/11, è in `PLAN.md`.

**Non è una migrazione.** Questi file non stanno in `supabase/migrations/` e non vanno applicati da Supabase CLI, da un deploy o da un job. Si lanciano a mano con `psql`, solo dopo l'OK esplicito di Matteo, su connessione diretta (ruolo `postgres`, non il pooler in transaction mode). Consiglio: dopo il merge delle PR #81 e #82, così un nuovo caricamento non ricrea il problema. Lo swap in sé non dipende da quelle PR.

Non eseguire nulla in produzione da questo repository in automatico. La variabile di connessione resta nella shell di chi lancia lo script e non va committata.

## Ordine

1. Preflight comune. Ogni riga deve avere `ok = true`.
2. INFINITY `692ccb52` (pilota), poi DISNEY PLUS 2024 `a08a7766`, poi `f406204b`, poi DISNEY PLUS 2023.
3. Dopo ogni `c_fix.sql`, lanciare `sql/99_verifica_post_fix_tabella_B.sql` e confrontare con `counts_tabella_B.md`.
4. Sky PrimaFila 2018 si ricarica dal file completo. `sql/1_primafila2018/c_fix.sql` è solo un ponte opzionale, se Matteo lo chiede: corregge 891 date e non recupera le 3.371 righe mancanti. Lo scambio giorno/mese è simmetrico: dopo il ponte `a_precount.sql` segna ancora 891 righe. A bloccare un secondo passaggio è la tabella di backup. Non va eliminata per rilanciare `c_fix.sql`: senza backup lo script scambierebbe di nuovo le date.

Per ogni campagna: `a_precount.sql` (lettura), `b_dryrun.sql` (lettura), `c_fix.sql` (scrittura), `d_rollback.sql` (scrittura). Il fix crea `public_backup.rasi_fix_backup_20261130_<campagna>` e la tabella `_ind`, controlla i conteggi e fa rollback del lotto se non tornano. Un secondo lancio di `c_fix.sql` si ferma: prima perché i conteggi non sono più quelli attesi, e comunque perché le tabelle di backup esistono già. Il rollback rifiuta di partire se i backup non ci sono, aggiorna solo le righe che hanno ancora il valore nuovo e non elimina i backup.

## Invocazione psql

Dalla root del repository, con la connessione diretta nella variabile `DB_URL` (già esportata, mai committata):

```bash
psql "$DB_URL" -v ON_ERROR_STOP=1 \
  -f scripts/data-fixes/2026-11-30-date-swap/sql/00_preflight_tutte.sql

psql "$DB_URL" -v ON_ERROR_STOP=1 \
  -f scripts/data-fixes/2026-11-30-date-swap/sql/5_infinity2024/a_precount.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 \
  -f scripts/data-fixes/2026-11-30-date-swap/sql/5_infinity2024/b_dryrun.sql

# Solo dopo l'OK esplicito di Matteo:
psql "$DB_URL" -v ON_ERROR_STOP=1 \
  -f scripts/data-fixes/2026-11-30-date-swap/sql/5_infinity2024/c_fix.sql

# Se il risultato non torna:
psql "$DB_URL" -v ON_ERROR_STOP=1 \
  -f scripts/data-fixes/2026-11-30-date-swap/sql/5_infinity2024/d_rollback.sql

psql "$DB_URL" -v ON_ERROR_STOP=1 \
  -f scripts/data-fixes/2026-11-30-date-swap/sql/99_verifica_post_fix_tabella_B.sql
```

Gli script di scrittura contengono già `\set ON_ERROR_STOP on`, `statement_timeout = 15min` e `lock_timeout = 10s`. Il `-v ON_ERROR_STOP=1` sulla riga di comando copre anche un errore prima di quelle istruzioni. Non usare l'SQL editor del pannello: `c_fix.sql` è una sequenza di transazioni e supera il timeout del connector.

Le tabelle di backup si eliminano solo a checklist chiusa, con un altro OK di Matteo. Il comando è commentato in fondo a ogni `d_rollback.sql`.

## Verifica locale

I test Jest della suite (struttura, guardie, conteggi 761.684 / 28.136, nessun file sotto `supabase/migrations/`) girano con `npm test`.

Il ciclo Postgres usa solo un database temporaneo creato dallo script. Ignora `DB_URL` e `DATABASE_URL`.

```bash
bash scripts/data-fixes/2026-11-30-date-swap/test/run_local_pg_test.sh
```

Serve `psql` e un Postgres locale su cui l'utente possa fare `createdb`, oppure Docker. Il fixture `test_locale/` copre tutte e 5 le campagne con i totali dell'audit. `raw/` e `test_locale/test_run.log` non sono nel repository: sono output di lettura, non servono per eseguire o fare rollback.
