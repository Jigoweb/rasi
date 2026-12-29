-- DISNEY PLUS 2024 (f406204b) — (a) PRE-CONTEGGI — SOLA LETTURA
-- Campagna programmazione: f406204b-84a2-47c7-9c9b-4236f1ad132f   Colonna: data_inizio   Strategia: SWAP IN PLACE
-- Generato il 30/11/2026 da gen_sql.py. Progetto Supabase prod: jdflzupcfwdcajxfobfj.
-- Eseguibile in qualsiasi momento: solo SELECT. Dopo la correzione "righe_da_correggere" deve essere 0 e "righe_fuori_criterio" = righe corrette (non sono più nel pattern invertito).
\set ON_ERROR_STOP on
SET statement_timeout = '300s';
SET lock_timeout = '10s';
WITH p AS (
  SELECT p.* FROM public.programmazioni p WHERE p.campagna_programmazione_id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f'
), ci AS (
  SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f'
), ind AS (
  SELECT i.id, i.stato, i.programmazione_id, i.data_inizio AS i_val, p.data_inizio AS p_val,
         (p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12) AS su_riga_da_correggere
  FROM public.individuazioni i
  LEFT JOIN public.programmazioni p ON p.id = i.programmazione_id
  WHERE i.campagna_individuazioni_id IN (SELECT id FROM ci)
)
SELECT
  'disney2024_f406204b' AS campagna,
  (SELECT stato::text FROM public.campagne_programmazione WHERE id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f') AS stato,
  (SELECT programmazioni_count FROM public.campagne_programmazione WHERE id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f') AS programmazioni_count,
  (SELECT processing_by::text FROM public.campagne_programmazione WHERE id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f') AS processing_by,
  (SELECT count(*) FROM public.upload_jobs j WHERE j.campagna_programmazione_id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f' AND j.stato NOT IN ('completed','error','cancelled')) AS upload_jobs_attivi,
  (SELECT count(*) FROM p) AS righe_totali,
  (SELECT count(data_inizio) FROM p) AS righe_con_colonna,
  (SELECT min(data_inizio)::text FROM p) AS col_min,
  (SELECT max(data_inizio)::text FROM p) AS col_max,
  (SELECT count(DISTINCT extract(month FROM data_inizio)) FROM p) AS mesi_distinti,
  (SELECT count(DISTINCT extract(day FROM data_inizio)) FROM p) AS giorni_distinti,
  (SELECT count(DISTINCT data_inizio) FROM p) AS date_distinte,
  (SELECT count(*) FROM p WHERE extract(day FROM data_inizio) > 12) AS righe_giorno_gt12,
  (SELECT count(*) FROM p WHERE p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12) AS righe_da_correggere,
  (SELECT count(*) FROM p WHERE p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int = 1) AS righe_invariate_giorno_eq_mese,
  (SELECT count(*) FROM p WHERE p.data_inizio IS NOT NULL AND NOT ((p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12) OR (p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int = 1))) AS righe_fuori_criterio,
  (SELECT count(*) FROM ind) AS individuazioni_totali,
  (SELECT count(*) FROM ind WHERE stato = 'validato') AS individuazioni_validate,
  (SELECT count(*) FROM ind WHERE stato = 'respinto') AS individuazioni_respinte,
  (SELECT count(*) FROM ind WHERE programmazione_id IS NULL) AS individuazioni_senza_programmazione,
  (SELECT count(*) FROM ind WHERE i_val IS DISTINCT FROM p_val AND programmazione_id IS NOT NULL) AS individuazioni_gia_disallineate,
  (SELECT count(*) FROM ind WHERE su_riga_da_correggere AND i_val = p_val) AS individuazioni_da_correggere;
