-- DISNEY PLUS 2024 (f406204b) — (b) DRY-RUN — SOLA LETTURA
-- Campagna programmazione: f406204b-84a2-47c7-9c9b-4236f1ad132f   Colonna: data_inizio   Strategia: SWAP IN PLACE
-- Generato il 30/11/2026 da gen_sql.py. Progetto Supabase prod: jdflzupcfwdcajxfobfj.
-- Mostra valore attuale -> valore dopo lo swap, e i conteggi "dopo" simulati. Solo SELECT.
\set ON_ERROR_STOP on
SET statement_timeout = '300s';
SET lock_timeout = '10s';

-- b1) gruppi vecchio -> nuovo (solo righe che cambierebbero)
SELECT p.data_inizio::text AS valore_attuale, make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1)::text AS valore_nuovo, count(*) AS righe
FROM public.programmazioni p
WHERE p.campagna_programmazione_id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f' AND p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12
GROUP BY 1, 2 ORDER BY 1;

-- b2) riepilogo prima/dopo simulato sull'intera campagna
WITH sim AS (
  SELECT p.*, CASE WHEN p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12 THEN make_date(extract(year from p.data_inizio)::int, extract(day from p.data_inizio)::int, 1) ELSE p.data_inizio END AS nuovo,
         (p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12) AS cambia
  FROM public.programmazioni p
  WHERE p.campagna_programmazione_id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f'
)
SELECT
  'disney2024_f406204b' AS campagna,
  count(*) AS righe_totali,
  count(*) FILTER (WHERE cambia) AS righe_che_cambiano,
  count(*) FILTER (WHERE NOT cambia AND data_inizio IS NOT NULL) AS righe_invariate,
  min(nuovo)::text AS dopo_min, max(nuovo)::text AS dopo_max,
  count(DISTINCT extract(month FROM nuovo)) AS dopo_mesi_distinti,
  count(DISTINCT extract(day FROM nuovo)) AS dopo_giorni_distinti,
  count(DISTINCT nuovo) AS dopo_date_distinte,
  count(*) FILTER (WHERE extract(year FROM nuovo) <> extract(year FROM data_inizio)) AS anno_cambiato,
  count(*) FILTER (WHERE cambia AND extract(day FROM nuovo) <> extract(month FROM data_inizio)) AS violazioni_swap
FROM sim p;

-- b3) individuazioni che verrebbero riallineate (copia della data dalla programmazione corretta)
SELECT count(*) AS individuazioni_che_cambiano,
       count(*) FILTER (WHERE i.stato = 'validato') AS di_cui_validate
FROM public.individuazioni i
JOIN public.programmazioni p ON p.id = i.programmazione_id
WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f')
  AND p.campagna_programmazione_id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f'
  AND p.data_inizio IS NOT NULL AND extract(month from p.data_inizio)::int = 1 AND extract(day from p.data_inizio)::int BETWEEN 2 AND 12
  AND i.data_inizio = p.data_inizio;
