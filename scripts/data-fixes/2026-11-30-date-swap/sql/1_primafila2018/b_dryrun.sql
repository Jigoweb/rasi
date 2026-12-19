-- Sky PrimaFila 2018 — (b) DRY-RUN — SOLA LETTURA
-- Campagna programmazione: 4ad66673-8ce5-4365-9218-e7c7b1e1df56   Colonna: data_trasmissione   Strategia: RELOAD (swap = solo ponte opzionale)
-- Generato il 30/11/2026 da gen_sql.py. Progetto Supabase prod: jdflzupcfwdcajxfobfj.
-- Mostra valore attuale -> valore dopo lo swap, e i conteggi "dopo" simulati. Solo SELECT.
\set ON_ERROR_STOP on
SET statement_timeout = '300s';
SET lock_timeout = '10s';

-- b1) gruppi vecchio -> nuovo (solo righe che cambierebbero)
SELECT p.data_trasmissione::text AS valore_attuale, make_date(extract(year from p.data_trasmissione)::int, extract(day from p.data_trasmissione)::int, extract(month from p.data_trasmissione)::int)::text AS valore_nuovo, count(*) AS righe
FROM public.programmazioni p
WHERE p.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56' AND p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int <= 12 AND extract(day from p.data_trasmissione)::int <> extract(month from p.data_trasmissione)::int
GROUP BY 1, 2 ORDER BY 1;

-- b2) riepilogo prima/dopo simulato sull'intera campagna
WITH sim AS (
  SELECT p.*, CASE WHEN p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int <= 12 AND extract(day from p.data_trasmissione)::int <> extract(month from p.data_trasmissione)::int THEN make_date(extract(year from p.data_trasmissione)::int, extract(day from p.data_trasmissione)::int, extract(month from p.data_trasmissione)::int) ELSE p.data_trasmissione END AS nuovo,
         (p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int <= 12 AND extract(day from p.data_trasmissione)::int <> extract(month from p.data_trasmissione)::int) AS cambia
  FROM public.programmazioni p
  WHERE p.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56'
)
SELECT
  'primafila2018' AS campagna,
  count(*) AS righe_totali,
  count(*) FILTER (WHERE cambia) AS righe_che_cambiano,
  count(*) FILTER (WHERE NOT cambia AND data_trasmissione IS NOT NULL) AS righe_invariate,
  min(nuovo)::text AS dopo_min, max(nuovo)::text AS dopo_max,
  count(DISTINCT extract(month FROM nuovo)) AS dopo_mesi_distinti,
  count(DISTINCT extract(day FROM nuovo)) AS dopo_giorni_distinti,
  count(DISTINCT nuovo) AS dopo_date_distinte,
  count(*) FILTER (WHERE extract(year FROM nuovo) <> extract(year FROM data_trasmissione)) AS anno_cambiato,
  count(*) FILTER (WHERE cambia AND extract(day FROM nuovo) <> extract(month FROM data_trasmissione)) AS violazioni_swap
FROM sim p;

-- b3) individuazioni che verrebbero riallineate (copia della data dalla programmazione corretta)
SELECT count(*) AS individuazioni_che_cambiano,
       count(*) FILTER (WHERE i.stato = 'validato') AS di_cui_validate
FROM public.individuazioni i
JOIN public.programmazioni p ON p.id = i.programmazione_id
WHERE i.campagna_individuazioni_id IN (SELECT id FROM public.campagne_individuazione WHERE campagne_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56')
  AND p.campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56'
  AND p.data_trasmissione IS NOT NULL AND extract(day from p.data_trasmissione)::int <= 12 AND extract(day from p.data_trasmissione)::int <> extract(month from p.data_trasmissione)::int
  AND i.data_trasmissione = p.data_trasmissione;
