-- VERIFICA POST-CORREZIONE (SOLA LETTURA) — produce le colonne della tabella B della CHECKLIST-POST-FIX.
-- Lanciare dopo c_fix di ogni campagna (e dopo il ricaricamento di PrimaFila, aggiornando l'id se cambia).
\set ON_ERROR_STOP on
SET statement_timeout = '300s';
SET lock_timeout = '10s';
WITH camp(ord, nome, id, col, righe_attese) AS (VALUES
  (1, 'Sky PrimaFila 2018',          '4ad66673-8ce5-4365-9218-e7c7b1e1df56'::uuid, 'data_trasmissione', 4371),
  (2, 'DISNEY PLUS 2023',            '081f1fc2-bee2-468f-8187-3fd44b0338f2'::uuid, 'data_inizio', 388656),
  (3, 'DISNEY PLUS 2024 a08a7766',   'a08a7766-c376-49fc-bbe2-a595e0a92bf3'::uuid, 'data_inizio', 210904),
  (4, 'DISNEY PLUS 2024 f406204b',   'f406204b-84a2-47c7-9c9b-4236f1ad132f'::uuid, 'data_inizio', 225282),
  (5, 'INFINITY AMAZON 2024',        '692ccb52-165c-4e64-881c-ee9baba37e1a'::uuid, 'data_inizio', 83234)
), v AS (
  SELECT c.ord, c.nome, c.col, c.righe_attese, p.id, p.data_fine,
         CASE c.col WHEN 'data_trasmissione' THEN p.data_trasmissione ELSE p.data_inizio END AS d
  FROM camp c JOIN public.programmazioni p ON p.campagna_programmazione_id = c.id
)
SELECT ord, nome AS "Campagna", col AS "Colonna", righe_attese AS "Righe attese",
  count(*) AS righe_oggi,
  count(*) = righe_attese AS righe_ok,
  min(d)::text AS min, max(d)::text AS max,
  count(DISTINCT extract(month FROM d)) AS mesi_distinti,
  count(DISTINCT extract(day FROM d)) AS giorni_distinti,
  count(*) FILTER (WHERE extract(day FROM d) > 12) AS righe_giorno_gt12,
  count(*) FILTER (WHERE col = 'data_inizio' AND extract(day FROM d) <> 1) AS di_non_primo_del_mese,
  count(*) FILTER (WHERE data_fine IS NOT NULL AND NOT (d <= data_fine AND date_trunc('month', d) = date_trunc('month', data_fine))) AS di_fuori_mese_df
FROM v GROUP BY ord, nome, col, righe_attese ORDER BY ord;
