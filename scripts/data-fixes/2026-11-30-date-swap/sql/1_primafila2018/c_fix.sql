-- Sky PrimaFila 2018 — (c) CORREZIONE — SCRITTURA IN PROD, NON ESEGUIRE SENZA OK ESPLICITO DI MATTEO
-- Campagna programmazione: 4ad66673-8ce5-4365-9218-e7c7b1e1df56   Colonna: data_trasmissione   Strategia: RELOAD (swap = solo ponte opzionale)
-- Generato il 30/11/2026 da gen_sql.py. Progetto Supabase prod: jdflzupcfwdcajxfobfj.
-- !!! ATTENZIONE: per Sky PrimaFila 2018 la strategia scelta è il RICARICAMENTO dal file completo
-- !!! (4.371 righe) che RASI deve mandare. Questo script è solo un PONTE opzionale: corregge le 891
-- !!! date delle 1.000 righe presenti, ma non recupera le 3.371 righe mancanti. Usarlo solo se Matteo
-- !!! lo chiede esplicitamente in attesa del file.
-- Da lanciare con psql su connessione diretta (non pooler transaction-mode), come ruolo postgres:
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -f c_fix.sql
-- Ogni blocco DO è una transazione atomica: se un'asserzione fallisce, quel blocco fa ROLLBACK da solo.
-- Valori attesi presi dal dry-run del 30/11/2026: righe da correggere = 891, individuazioni da riallineare = 2.
\set ON_ERROR_STOP on
SET statement_timeout = '15min';
SET lock_timeout = '10s';

-- c0) Preflight + backup (una transazione). Fallisce se la campagna è cambiata dal dry-run.
BEGIN;
DO $$
DECLARE v_stato text; v_proc uuid; v_started timestamptz; v_jobs int; v_tot int; v_chg int; v_excl int; v_ind_val int;
BEGIN
  SELECT stato::text, processing_by, processing_started_at INTO v_stato, v_proc, v_started FROM public.campagne_programmazione WHERE id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56' FOR UPDATE;
  IF v_stato IS NULL THEN RAISE EXCEPTION 'campagna 4ad66673-8ce5-4365-9218-e7c7b1e1df56 non trovata'; END IF;
  IF v_stato NOT IN ('individuata','in_review') THEN RAISE EXCEPTION 'stato inatteso: %', v_stato; END IF;
  -- processing_by è rimasto valorizzato da run vecchi (lock mai rilasciato, 39 campagne al 30/11): blocca solo se recente.
  IF v_proc IS NOT NULL AND v_started > now() - interval '6 hours' THEN RAISE EXCEPTION 'campagna in elaborazione da %', v_started; END IF;
  SELECT count(*) INTO v_jobs FROM public.upload_jobs WHERE campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56' AND stato NOT IN ('completed','error','cancelled');
  IF v_jobs > 0 THEN RAISE EXCEPTION 'upload_jobs attivi: %', v_jobs; END IF;
  SELECT count(*) INTO v_tot FROM public.programmazioni p WHERE p.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56';
  IF v_tot <> 1000 THEN RAISE EXCEPTION 'righe totali % <> attese 1000', v_tot; END IF;
  SELECT count(*) INTO v_chg FROM public.programmazioni p WHERE p.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56' AND p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int <= 12 AND extract(day from p.data_trasmissione)::int <> extract(month from p.data_trasmissione)::int;
  IF v_chg <> 891 THEN RAISE EXCEPTION 'righe da correggere % <> attese 891', v_chg; END IF;
  SELECT count(*) INTO v_excl FROM public.programmazioni p WHERE p.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56' AND p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int > 12;
  IF v_excl <> 0 THEN RAISE EXCEPTION 'righe fuori criterio: % (la colonna non è più tutta nel pattern invertito)', v_excl; END IF;
  SELECT count(*) INTO v_ind_val FROM public.individuazioni i
    WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56')
      AND i.stato = 'validato';
  IF v_ind_val > 0 THEN RAISE EXCEPTION 'ci sono % individuazioni validate: fermarsi e sentire Matteo', v_ind_val; END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public_backup.rasi_fix_backup_20261130_primafila2018') IS NOT NULL
     OR to_regclass('public_backup.rasi_fix_backup_20261130_primafila2018_ind') IS NOT NULL THEN
    RAISE EXCEPTION 'tabelle di backup già presenti per primafila2018: c_fix non è rilanciabile';
  END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS public_backup;

CREATE TABLE public_backup.rasi_fix_backup_20261130_primafila2018 AS
SELECT p.id, p.campagna_programmazione_id, p.data_trasmissione AS old_value, make_date(extract(year from p.data_trasmissione)::int, extract(day from p.data_trasmissione)::int, extract(month from p.data_trasmissione)::int) AS new_value, now() AS backed_up_at
FROM public.programmazioni p
WHERE p.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56' AND p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int <= 12 AND extract(day from p.data_trasmissione)::int <> extract(month from p.data_trasmissione)::int;
ALTER TABLE public_backup.rasi_fix_backup_20261130_primafila2018 ADD PRIMARY KEY (id);

CREATE TABLE public_backup.rasi_fix_backup_20261130_primafila2018_ind AS
SELECT i.id, i.programmazione_id, i.data_trasmissione AS old_value, b.new_value, now() AS backed_up_at
FROM public.individuazioni i
JOIN public_backup.rasi_fix_backup_20261130_primafila2018 b ON b.id = i.programmazione_id
WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56')
  AND i.data_trasmissione = b.old_value;
ALTER TABLE public_backup.rasi_fix_backup_20261130_primafila2018_ind ADD PRIMARY KEY (id);
REVOKE ALL ON public_backup.rasi_fix_backup_20261130_primafila2018, public_backup.rasi_fix_backup_20261130_primafila2018_ind FROM PUBLIC, anon, authenticated;

DO $$
DECLARE n int; ni int;
BEGIN
  SELECT count(*) INTO n FROM public_backup.rasi_fix_backup_20261130_primafila2018;
  SELECT count(*) INTO ni FROM public_backup.rasi_fix_backup_20261130_primafila2018_ind;
  IF n <> 891 THEN RAISE EXCEPTION 'backup programmazioni % <> 891', n; END IF;
  IF ni <> 2 THEN RAISE EXCEPTION 'backup individuazioni % <> 2', ni; END IF;
END $$;
COMMIT;

-- c1) Aggiornamento programmazioni, a lotti per valore vecchio (ogni lotto = 1 transazione con asserzione sul numero di righe).
--     Il trigger del conteggio righe viene saltato (SET LOCAL): la campagna non cambia, quindi programmazioni_count resta uguale.
BEGIN;
SET LOCAL rasi.skip_programmazioni_count_trigger = 'on';
DO $$
DECLARE n int;
BEGIN
  UPDATE public.programmazioni p SET data_trasmissione = b.new_value
  FROM public_backup.rasi_fix_backup_20261130_primafila2018 b
  WHERE p.id = b.id AND p.data_trasmissione = b.old_value
    AND p.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 891 THEN RAISE EXCEPTION 'lotto tutte le righe: aggiornate % righe, attese 891', n; END IF;
END $$;
COMMIT;


-- c2) Riallineamento individuazioni (stessa logica di copia del matching: la data è una copia della programmazione).
BEGIN;
DO $$
DECLARE n int;
BEGIN
  UPDATE public.individuazioni i SET data_trasmissione = b.new_value
  FROM public_backup.rasi_fix_backup_20261130_primafila2018_ind b
  WHERE i.id = b.id AND i.data_trasmissione = b.old_value;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 2 THEN RAISE EXCEPTION 'individuazioni aggiornate % <> attese 2', n; END IF;
END $$;
COMMIT;

-- c3) Verifica finale (sola lettura, ma fallisce rumorosamente se qualcosa non torna).
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.programmazioni p WHERE p.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56';
  IF n <> 1000 THEN RAISE EXCEPTION 'righe totali % <> 1000', n; END IF;
  -- Lo scambio giorno/mese è simmetrico: la data corretta ha ancora giorno <= 12 e giorno <> mese.
  -- Il pattern non può dire "già corretto" (un secondo passaggio senza backup le rimescolerebbe).
  -- Si verifica il round-trip: applicando di nuovo lo scambio si torna al valore di backup.
  SELECT count(*) INTO n FROM public.programmazioni p
    JOIN public_backup.rasi_fix_backup_20261130_primafila2018 b ON b.id = p.id
    WHERE make_date(extract(year FROM p.data_trasmissione)::int, extract(day FROM p.data_trasmissione)::int, extract(month FROM p.data_trasmissione)::int)
          IS DISTINCT FROM b.old_value;
  IF n <> 0 THEN RAISE EXCEPTION 'round-trip giorno/mese fallito su % righe', n; END IF;
  SELECT count(*) INTO n FROM public.programmazioni p JOIN public_backup.rasi_fix_backup_20261130_primafila2018 b ON b.id = p.id WHERE p.data_trasmissione IS DISTINCT FROM b.new_value;
  IF n <> 0 THEN RAISE EXCEPTION '% righe non hanno il valore nuovo', n; END IF;
  SELECT count(*) INTO n FROM public.programmazioni p JOIN public_backup.rasi_fix_backup_20261130_primafila2018 b ON b.id = p.id WHERE extract(year FROM p.data_trasmissione) <> extract(year FROM b.old_value);
  IF n <> 0 THEN RAISE EXCEPTION 'anno cambiato su % righe', n; END IF;
  SELECT count(*) INTO n FROM public.individuazioni i JOIN public.programmazioni p ON p.id = i.programmazione_id
    WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56')
      AND i.data_trasmissione IS DISTINCT FROM p.data_trasmissione;
  IF n <> 0 THEN RAISE EXCEPTION '% individuazioni non allineate alla programmazione', n; END IF;
  RAISE NOTICE 'OK primafila2018: verifica finale superata';
END $$;
-- Dopo la verifica: rilanciare a_precount.sql e confrontare con la colonna "dopo" di counts.csv.
