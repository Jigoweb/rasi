-- DISNEY PLUS 2024 (a08a7766) — (d) ROLLBACK — SCRITTURA IN PROD, SOLO CON OK DI MATTEO
-- Campagna programmazione: a08a7766-c376-49fc-bbe2-a595e0a92bf3   Colonna: data_inizio   Strategia: SWAP IN PLACE
-- Generato il 30/11/2026 da gen_sql.py. Progetto Supabase prod: jdflzupcfwdcajxfobfj.
-- Ripristina i valori originali dalle tabelle di backup create da c_fix.sql.
-- Tocca solo le righe che hanno ancora il valore "nuovo" (non sovrascrive modifiche successive fatte da altri).
\set ON_ERROR_STOP on
SET statement_timeout = '15min';
SET lock_timeout = '10s';
BEGIN;
SET LOCAL rasi.skip_programmazioni_count_trigger = 'on';
DO $$
DECLARE n int; ni int; nb int; nbi int;
BEGIN
  IF to_regclass('public_backup.rasi_fix_backup_20261130_disney2024_a08a7766') IS NULL
     OR to_regclass('public_backup.rasi_fix_backup_20261130_disney2024_a08a7766_ind') IS NULL THEN
    RAISE EXCEPTION 'tabelle di backup assenti per disney2024_a08a7766: rollback impossibile';
  END IF;
  SELECT count(*) INTO nb FROM public_backup.rasi_fix_backup_20261130_disney2024_a08a7766;
  SELECT count(*) INTO nbi FROM public_backup.rasi_fix_backup_20261130_disney2024_a08a7766_ind;
  UPDATE public.programmazioni p SET data_inizio = b.old_value
  FROM public_backup.rasi_fix_backup_20261130_disney2024_a08a7766 b WHERE p.id = b.id AND p.data_inizio = b.new_value;
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE public.individuazioni i SET data_inizio = b.old_value
  FROM public_backup.rasi_fix_backup_20261130_disney2024_a08a7766_ind b WHERE i.id = b.id AND i.data_inizio = b.new_value;
  GET DIAGNOSTICS ni = ROW_COUNT;
  RAISE NOTICE 'rollback disney2024_a08a7766: programmazioni %/% , individuazioni %/%', n, nb, ni, nbi;
  IF n <> nb OR ni <> nbi THEN
    RAISE EXCEPTION 'rollback parziale (programmazioni %/%, individuazioni %/%): verificare a mano prima di forzare', n, nb, ni, nbi;
  END IF;
END $$;
COMMIT;
-- Le tabelle di backup NON vengono eliminate qui. Si eliminano solo dopo la chiusura della checklist, con OK di Matteo:
--   DROP TABLE public_backup.rasi_fix_backup_20261130_disney2024_a08a7766_ind; DROP TABLE public_backup.rasi_fix_backup_20261130_disney2024_a08a7766;
