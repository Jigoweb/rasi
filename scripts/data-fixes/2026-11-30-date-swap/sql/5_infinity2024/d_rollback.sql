-- INFINITY AMAZON 2024 (692ccb52, ricaricata il 27/11) — (d) ROLLBACK — SCRITTURA IN PROD, SOLO CON OK DI MATTEO
-- Campagna programmazione: 692ccb52-165c-4e64-881c-ee9baba37e1a   Colonna: data_inizio   Strategia: SWAP IN PLACE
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
  IF to_regclass('public_backup.rasi_fix_backup_20261130_infinity2024') IS NULL
     OR to_regclass('public_backup.rasi_fix_backup_20261130_infinity2024_ind') IS NULL THEN
    RAISE EXCEPTION 'tabelle di backup assenti per infinity2024: rollback impossibile';
  END IF;
  SELECT count(*) INTO nb FROM public_backup.rasi_fix_backup_20261130_infinity2024;
  SELECT count(*) INTO nbi FROM public_backup.rasi_fix_backup_20261130_infinity2024_ind;
  UPDATE public.programmazioni p SET data_inizio = b.old_value
  FROM public_backup.rasi_fix_backup_20261130_infinity2024 b WHERE p.id = b.id AND p.data_inizio = b.new_value;
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE public.individuazioni i SET data_inizio = b.old_value
  FROM public_backup.rasi_fix_backup_20261130_infinity2024_ind b WHERE i.id = b.id AND i.data_inizio = b.new_value;
  GET DIAGNOSTICS ni = ROW_COUNT;
  RAISE NOTICE 'rollback infinity2024: programmazioni %/% , individuazioni %/%', n, nb, ni, nbi;
  IF n <> nb OR ni <> nbi THEN
    RAISE EXCEPTION 'rollback parziale (programmazioni %/%, individuazioni %/%): verificare a mano prima di forzare', n, nb, ni, nbi;
  END IF;
END $$;
COMMIT;
-- Le tabelle di backup NON vengono eliminate qui. Si eliminano solo dopo la chiusura della checklist, con OK di Matteo:
--   DROP TABLE public_backup.rasi_fix_backup_20261130_infinity2024_ind; DROP TABLE public_backup.rasi_fix_backup_20261130_infinity2024;
