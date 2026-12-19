-- Sky PrimaFila 2018 — (a) PRE-CONTEGGI — SOLA LETTURA
-- Campagna programmazione: 4ad66673-8ce5-4365-9218-e7c7b1e1df56   Colonna: data_trasmissione   Strategia: RELOAD (swap = solo ponte opzionale)
-- Generato il 30/11/2026 da gen_sql.py. Progetto Supabase prod: jdflzupcfwdcajxfobfj.
-- Eseguibile in qualsiasi momento: solo SELECT.
-- Per PrimaFila lo scambio giorno/mese è simmetrico: dopo il ponte "righe_da_correggere" resta 891.
-- Il segno che la correzione è stata applicata è la tabella di backup, non questo conteggio.
-- Per le Disney e INFINITY, invece, dopo la correzione "righe_da_correggere" deve essere 0.
\set ON_ERROR_STOP on
SET statement_timeout = '300s';
SET lock_timeout = '10s';
WITH p AS (
  SELECT p.* FROM public.programmazioni p WHERE p.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56'
), ci AS (
  SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56'
), ind AS (
  SELECT i.id, i.stato, i.programmazione_id, i.data_trasmissione AS i_val, p.data_trasmissione AS p_val,
         (p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int <= 12 AND extract(day from p.data_trasmissione)::int <> extract(month from p.data_trasmissione)::int) AS su_riga_da_correggere
  FROM public.individuazioni i
  LEFT JOIN public.programmazioni p ON p.id = i.programmazione_id
  WHERE i.campagna_individuazioni_id IN (SELECT id FROM ci)
)
SELECT
  'primafila2018' AS campagna,
  (SELECT stato::text FROM public.campagne_programmazione WHERE id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56') AS stato,
  (SELECT programmazioni_count FROM public.campagne_programmazione WHERE id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56') AS programmazioni_count,
  (SELECT processing_by::text FROM public.campagne_programmazione WHERE id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56') AS processing_by,
  (SELECT count(*) FROM public.upload_jobs j WHERE j.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56' AND j.stato NOT IN ('completed','error','cancelled')) AS upload_jobs_attivi,
  (SELECT count(*) FROM p) AS righe_totali,
  (SELECT count(data_trasmissione) FROM p) AS righe_con_colonna,
  (SELECT min(data_trasmissione)::text FROM p) AS col_min,
  (SELECT max(data_trasmissione)::text FROM p) AS col_max,
  (SELECT count(DISTINCT extract(month FROM data_trasmissione)) FROM p) AS mesi_distinti,
  (SELECT count(DISTINCT extract(day FROM data_trasmissione)) FROM p) AS giorni_distinti,
  (SELECT count(DISTINCT data_trasmissione) FROM p) AS date_distinte,
  (SELECT count(*) FROM p WHERE extract(day FROM data_trasmissione) > 12) AS righe_giorno_gt12,
  (SELECT count(*) FROM p WHERE p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int <= 12 AND extract(day from p.data_trasmissione)::int <> extract(month from p.data_trasmissione)::int) AS righe_da_correggere,
  (SELECT count(*) FROM p WHERE p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int = extract(month from p.data_trasmissione)::int) AS righe_invariate_giorno_eq_mese,
  (SELECT count(*) FROM p WHERE p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int > 12) AS righe_fuori_criterio,
  (SELECT count(*) FROM ind) AS individuazioni_totali,
  (SELECT count(*) FROM ind WHERE stato = 'validato') AS individuazioni_validate,
  (SELECT count(*) FROM ind WHERE stato = 'respinto') AS individuazioni_respinte,
  (SELECT count(*) FROM ind WHERE programmazione_id IS NULL) AS individuazioni_senza_programmazione,
  (SELECT count(*) FROM ind WHERE i_val IS DISTINCT FROM p_val AND programmazione_id IS NOT NULL) AS individuazioni_gia_disallineate,
  (SELECT count(*) FROM ind WHERE su_riga_da_correggere AND i_val = p_val) AS individuazioni_da_correggere;
