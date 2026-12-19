-- PREFLIGHT comune (SOLA LETTURA) — da lanciare subito prima della finestra di correzione.
-- Tutte le righe devono avere ok = true. Se una è false, fermarsi.
\set ON_ERROR_STOP on
SET statement_timeout = '120s';
SET lock_timeout = '10s';
SELECT 'campagne presenti e stato atteso' AS controllo,
       count(*) = 5 AND bool_and(stato::text IN ('individuata','in_review')) AS ok,
       string_agg(left(id::text,8)||'='||stato::text, ', ') AS dettaglio
FROM public.campagne_programmazione
WHERE id IN ('4ad66673-8ce5-4365-9218-e7c7b1e1df56','081f1fc2-bee2-468f-8187-3fd44b0338f2','a08a7766-c376-49fc-bbe2-a595e0a92bf3','f406204b-84a2-47c7-9c9b-4236f1ad132f','692ccb52-165c-4e64-881c-ee9baba37e1a')
UNION ALL
SELECT 'nessun upload_job attivo su tutto il DB', count(*) = 0, count(*)::text
FROM public.upload_jobs WHERE stato NOT IN ('completed','error','cancelled')
UNION ALL
SELECT 'nessuna individuazione in corso (lock recenti < 6h)', count(*) = 0, count(*)::text
FROM public.campagne_programmazione WHERE processing_by IS NOT NULL AND processing_started_at > now() - interval '6 hours'
UNION ALL
SELECT 'nessuna individuazione validata sulle 5 campagne', count(*) = 0, count(*)::text
FROM public.individuazioni i JOIN public.campagne_individuazione ci ON ci.id = i.campagna_individuazioni_id
WHERE ci.campagne_programmazione_id IN ('4ad66673-8ce5-4365-9218-e7c7b1e1df56','081f1fc2-bee2-468f-8187-3fd44b0338f2','a08a7766-c376-49fc-bbe2-a595e0a92bf3','f406204b-84a2-47c7-9c9b-4236f1ad132f','692ccb52-165c-4e64-881c-ee9baba37e1a')
  AND i.stato = 'validato'
UNION ALL
SELECT 'tabelle di backup non ancora presenti', count(*) = 0, coalesce(string_agg(table_name, ', '), '-')
FROM information_schema.tables WHERE table_schema = 'public_backup' AND table_name LIKE 'rasi_fix_backup_20261130_%'
UNION ALL
SELECT 'DateStyle (solo informativo: ISO, MDY è la causa del bug, NON va cambiato in questa finestra)', true, current_setting('DateStyle');
