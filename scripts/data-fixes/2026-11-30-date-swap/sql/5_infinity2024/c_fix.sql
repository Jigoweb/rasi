-- INFINITY AMAZON 2024 (692ccb52, ricaricata il 27/11) — (c) CORREZIONE — SCRITTURA IN PROD, NON ESEGUIRE SENZA OK ESPLICITO DI MATTEO
-- Campagna programmazione: 692ccb52-165c-4e64-881c-ee9baba37e1a   Colonna: data_inizio   Strategia: SWAP IN PLACE
-- Generato il 30/11/2026 da gen_sql.py. Progetto Supabase prod: jdflzupcfwdcajxfobfj.
-- Da lanciare con psql su connessione diretta (non pooler transaction-mode), come ruolo postgres:
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -f c_fix.sql
-- Ogni blocco DO è una transazione atomica: se un'asserzione fallisce, quel blocco fa ROLLBACK da solo.
-- Valori attesi presi dal dry-run del 30/11/2026: righe da correggere = 70356, individuazioni da riallineare = 10177.
\set ON_ERROR_STOP on
SET statement_timeout = '15min';
SET lock_timeout = '10s';

-- c0) Preflight + backup (una transazione). Fallisce se la campagna è cambiata dal dry-run.
BEGIN;
DO $$
DECLARE v_stato text; v_proc uuid; v_started timestamptz; v_jobs int; v_tot int; v_chg int; v_excl int; v_ind_val int;
BEGIN
  SELECT stato::text, processing_by, processing_started_at INTO v_stato, v_proc, v_started FROM public.campagne_programmazione WHERE id = '692ccb52-165c-4e64-881c-ee9baba37e1a' FOR UPDATE;
  IF v_stato IS NULL THEN RAISE EXCEPTION 'campagna 692ccb52-165c-4e64-881c-ee9baba37e1a non trovata'; END IF;
  IF v_stato NOT IN ('individuata','in_review') THEN RAISE EXCEPTION 'stato inatteso: %', v_stato; END IF;
  -- processing_by è rimasto valorizzato da run vecchi (lock mai rilasciato, 39 campagne al 30/11): blocca solo se recente.
  IF v_proc IS NOT NULL AND v_started > now() - interval '6 hours' THEN RAISE EXCEPTION 'campagna in elaborazione da %', v_started; END IF;
  SELECT count(*) INTO v_jobs FROM public.upload_jobs WHERE campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a' AND stato NOT IN ('completed','error','cancelled');
  IF v_jobs > 0 THEN RAISE EXCEPTION 'upload_jobs attivi: %', v_jobs; END IF;
  SELECT count(*) INTO v_tot FROM public.programmazioni p WHERE p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a';
  IF v_tot <> 83234 THEN RAISE EXCEPTION 'righe totali % <> attese 83234', v_tot; END IF;
  SELECT count(*) INTO v_chg FROM public.programmazioni p WHERE p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a' AND p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12 AND p.data_fine = (make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) + interval '1 month' - interval '1 day')::date;
  IF v_chg <> 70356 THEN RAISE EXCEPTION 'righe da correggere % <> attese 70356', v_chg; END IF;
  SELECT count(*) INTO v_excl FROM public.programmazioni p WHERE p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a' AND p.data_inizio IS NOT NULL AND NOT ((p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12 AND p.data_fine = (make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) + interval '1 month' - interval '1 day')::date) OR (p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int = 1 AND p.data_fine = make_date(extract(year from p.data_inizio)::int, 1, 31)));
  IF v_excl <> 0 THEN RAISE EXCEPTION 'righe fuori criterio: % (la colonna non è più tutta nel pattern invertito)', v_excl; END IF;
  SELECT count(*) INTO v_ind_val FROM public.individuazioni i
    WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a')
      AND i.stato = 'validato';
  IF v_ind_val > 0 THEN RAISE EXCEPTION 'ci sono % individuazioni validate: fermarsi e sentire Matteo', v_ind_val; END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public_backup.rasi_fix_backup_20261130_infinity2024') IS NOT NULL
     OR to_regclass('public_backup.rasi_fix_backup_20261130_infinity2024_ind') IS NOT NULL THEN
    RAISE EXCEPTION 'tabelle di backup già presenti per infinity2024: c_fix non è rilanciabile';
  END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS public_backup;

CREATE TABLE public_backup.rasi_fix_backup_20261130_infinity2024 AS
SELECT p.id, p.campagna_programmazione_id, p.data_inizio AS old_value, make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) AS new_value, now() AS backed_up_at
FROM public.programmazioni p
WHERE p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a' AND p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12 AND p.data_fine = (make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) + interval '1 month' - interval '1 day')::date;
ALTER TABLE public_backup.rasi_fix_backup_20261130_infinity2024 ADD PRIMARY KEY (id);

CREATE TABLE public_backup.rasi_fix_backup_20261130_infinity2024_ind AS
SELECT i.id, i.programmazione_id, i.data_inizio AS old_value, b.new_value, now() AS backed_up_at
FROM public.individuazioni i
JOIN public_backup.rasi_fix_backup_20261130_infinity2024 b ON b.id = i.programmazione_id
WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a')
  AND i.data_inizio = b.old_value;
ALTER TABLE public_backup.rasi_fix_backup_20261130_infinity2024_ind ADD PRIMARY KEY (id);
REVOKE ALL ON public_backup.rasi_fix_backup_20261130_infinity2024, public_backup.rasi_fix_backup_20261130_infinity2024_ind FROM PUBLIC, anon, authenticated;

DO $$
DECLARE n int; ni int;
BEGIN
  SELECT count(*) INTO n FROM public_backup.rasi_fix_backup_20261130_infinity2024;
  SELECT count(*) INTO ni FROM public_backup.rasi_fix_backup_20261130_infinity2024_ind;
  IF n <> 70356 THEN RAISE EXCEPTION 'backup programmazioni % <> 70356', n; END IF;
  IF ni <> 10177 THEN RAISE EXCEPTION 'backup individuazioni % <> 10177', ni; END IF;
END $$;
COMMIT;

-- c1) Aggiornamento programmazioni, a lotti per valore vecchio (ogni lotto = 1 transazione con asserzione sul numero di righe).
--     Il trigger del conteggio righe viene saltato (SET LOCAL): la campagna non cambia, quindi programmazioni_count resta uguale.
BEGIN;
SET LOCAL rasi.skip_programmazioni_count_trigger = 'on';
DO $$
DECLARE n int;
BEGIN
  UPDATE public.programmazioni p SET data_inizio = b.new_value
  FROM public_backup.rasi_fix_backup_20261130_infinity2024 b
  WHERE p.id = b.id AND p.data_inizio = b.old_value
    AND p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 70356 THEN RAISE EXCEPTION 'lotto tutte le righe: aggiornate % righe, attese 70356', n; END IF;
END $$;
COMMIT;


-- c2) Riallineamento individuazioni (stessa logica di copia del matching: la data è una copia della programmazione).
BEGIN;
DO $$
DECLARE n int;
BEGIN
  UPDATE public.individuazioni i SET data_inizio = b.new_value
  FROM public_backup.rasi_fix_backup_20261130_infinity2024_ind b
  WHERE i.id = b.id AND i.data_inizio = b.old_value;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 10177 THEN RAISE EXCEPTION 'individuazioni aggiornate % <> attese 10177', n; END IF;
END $$;
COMMIT;

-- c3) Verifica finale (sola lettura, ma fallisce rumorosamente se qualcosa non torna).
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.programmazioni p WHERE p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a';
  IF n <> 83234 THEN RAISE EXCEPTION 'righe totali % <> 83234', n; END IF;
  SELECT count(*) INTO n FROM public.programmazioni p WHERE p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a' AND p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12 AND p.data_fine = (make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) + interval '1 month' - interval '1 day')::date;
  IF n <> 0 THEN RAISE EXCEPTION 'restano % righe nel pattern invertito', n; END IF;
  SELECT count(*) INTO n FROM public.programmazioni p JOIN public_backup.rasi_fix_backup_20261130_infinity2024 b ON b.id = p.id WHERE p.data_inizio IS DISTINCT FROM b.new_value;
  IF n <> 0 THEN RAISE EXCEPTION '% righe non hanno il valore nuovo', n; END IF;
  SELECT count(*) INTO n FROM public.programmazioni p JOIN public_backup.rasi_fix_backup_20261130_infinity2024 b ON b.id = p.id WHERE extract(year FROM p.data_inizio) <> extract(year FROM b.old_value);
  IF n <> 0 THEN RAISE EXCEPTION 'anno cambiato su % righe', n; END IF;
  SELECT count(*) INTO n FROM public.programmazioni p WHERE p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a'
    AND NOT (p.data_inizio <= p.data_fine AND date_trunc('month', p.data_inizio) = date_trunc('month', p.data_fine));
  IF n <> 0 THEN RAISE EXCEPTION 'righe con data_inizio fuori dal mese di data_fine: %', n; END IF;
  SELECT count(*) INTO n FROM public.individuazioni i JOIN public.programmazioni p ON p.id = i.programmazione_id
    WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a')
      AND i.data_inizio IS DISTINCT FROM p.data_inizio;
  IF n <> 0 THEN RAISE EXCEPTION '% individuazioni non allineate alla programmazione', n; END IF;
  RAISE NOTICE 'OK infinity2024: verifica finale superata';
END $$;
-- Dopo la verifica: rilanciare a_precount.sql e confrontare con la colonna "dopo" di counts.csv.
