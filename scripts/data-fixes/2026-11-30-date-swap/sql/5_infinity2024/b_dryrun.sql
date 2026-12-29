-- INFINITY AMAZON 2024 (692ccb52, ricaricata il 27/11) — (b) DRY-RUN — SOLA LETTURA
-- Campagna programmazione: 692ccb52-165c-4e64-881c-ee9baba37e1a   Colonna: data_inizio   Strategia: SWAP IN PLACE
-- Generato il 30/11/2026 da gen_sql.py. Progetto Supabase prod: jdflzupcfwdcajxfobfj.
-- Mostra valore attuale -> valore dopo lo swap, e i conteggi "dopo" simulati. Solo SELECT.
\set ON_ERROR_STOP on
SET statement_timeout = '300s';
SET lock_timeout = '10s';

-- b1) gruppi vecchio -> nuovo (solo righe che cambierebbero)
SELECT p.data_inizio::text AS valore_attuale, make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1)::text AS valore_nuovo, count(*) AS righe
FROM public.programmazioni p
WHERE p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a' AND p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12 AND p.data_fine = (make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) + interval '1 month' - interval '1 day')::date
GROUP BY 1, 2 ORDER BY 1;

-- b2) riepilogo prima/dopo simulato sull'intera campagna
WITH sim AS (
  SELECT p.*, CASE WHEN p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12 AND p.data_fine = (make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) + interval '1 month' - interval '1 day')::date THEN make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) ELSE p.data_inizio END AS nuovo,
         (p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12 AND p.data_fine = (make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) + interval '1 month' - interval '1 day')::date) AS cambia
  FROM public.programmazioni p
  WHERE p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a'
)
SELECT
  'infinity2024' AS campagna,
  count(*) AS righe_totali,
  count(*) FILTER (WHERE cambia) AS righe_che_cambiano,
  count(*) FILTER (WHERE NOT cambia AND data_inizio IS NOT NULL) AS righe_invariate,
  min(nuovo)::text AS dopo_min, max(nuovo)::text AS dopo_max,
  count(DISTINCT extract(month FROM nuovo)) AS dopo_mesi_distinti,
  count(DISTINCT extract(day FROM nuovo)) AS dopo_giorni_distinti,
  count(DISTINCT nuovo) AS dopo_date_distinte,
  count(*) FILTER (WHERE extract(year FROM nuovo) <> extract(year FROM data_inizio)) AS anno_cambiato,
  count(*) FILTER (WHERE cambia AND extract(day FROM nuovo) <> extract(month FROM data_inizio)) AS violazioni_swap,
  count(*) FILTER (WHERE nuovo <= p.data_fine AND date_trunc('month', nuovo) = date_trunc('month', p.data_fine)) AS dopo_di_le_df_stesso_mese,
  count(*) FILTER (WHERE p.data_fine IS NOT NULL) AS righe_con_data_fine
FROM sim p;

-- b3) individuazioni che verrebbero riallineate (copia della data dalla programmazione corretta)
SELECT count(*) AS individuazioni_che_cambiano,
       count(*) FILTER (WHERE i.stato = 'validato') AS di_cui_validate
FROM public.individuazioni i
JOIN public.programmazioni p ON p.id = i.programmazione_id
WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a')
  AND p.campagna_programmazione_id = '692ccb52-165c-4e64-881c-ee9baba37e1a'
  AND p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12 AND p.data_fine = (make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) + interval '1 month' - interval '1 day')::date
  AND i.data_inizio = p.data_inizio;
