-- Durata delle programmazioni calcolata da ora di fine − ora di inizio quando
-- il file dell'emittente non la dichiara (riunione RASI 30/11/2026: la durata
-- da orari tiene conto di tagli e pubblicità meglio di quella dell'opera).
--
-- Dal 30/11 il worker e l'import dal browser la calcolano già in caricamento
-- (src/features/programmazioni/utils/durata-da-orari.ts). Questa funzione
-- recupera le righe caricate prima, una campagna alla volta e a blocchi:
-- programmazioni conta ~5,8 milioni di righe e un UPDATE unico supererebbe lo
-- statement timeout. Stessa regola: passaggio della mezzanotte +24 h, durata
-- uguale a 0 ignorata, metadati_trasmissione.durata_da_orari = true.
-- Aggiorna anche le individuazioni collegate che non hanno la durata.

CREATE OR REPLACE FUNCTION public.backfill_durata_da_orari(
  p_campagna_programmazione_id uuid,
  p_limit integer DEFAULT 5000
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 5000), 1), 50000);
  v_programmazioni integer := 0;
  v_individuazioni integer := 0;
BEGIN
  IF public.get_user_role() IS DISTINCT FROM 'admin'::public.ruolo_utente
     AND current_user NOT IN ('postgres', 'service_role') THEN
    RAISE EXCEPTION 'insufficient_privilege' USING ERRCODE = '42501';
  END IF;

  WITH da_aggiornare AS (
    SELECT p.id,
           ROUND(EXTRACT(EPOCH FROM (
             p.ora_fine - p.ora_inizio
             + CASE WHEN p.ora_fine < p.ora_inizio THEN INTERVAL '24 hours' ELSE INTERVAL '0' END
           )) / 60)::integer AS durata
    FROM public.programmazioni p
    WHERE p.campagna_programmazione_id = p_campagna_programmazione_id
      AND p.durata_minuti IS NULL
      AND p.ora_inizio IS NOT NULL
      AND p.ora_fine IS NOT NULL
      AND p.ora_fine <> p.ora_inizio
      -- meno di 30 secondi arrotonda a 0: righe escluse, altrimenti verrebbero
      -- riselezionate a ogni blocco
      AND ABS(EXTRACT(EPOCH FROM (p.ora_fine - p.ora_inizio))) >= 30
    LIMIT v_limit
  )
  UPDATE public.programmazioni p
  SET durata_minuti = d.durata,
      metadati_trasmissione = COALESCE(p.metadati_trasmissione, '{}'::jsonb) || jsonb_build_object('durata_da_orari', true)
  FROM da_aggiornare d
  WHERE p.id = d.id
    AND d.durata > 0;
  GET DIAGNOSTICS v_programmazioni = ROW_COUNT;

  UPDATE public.individuazioni i
  SET durata_minuti = p.durata_minuti
  FROM public.programmazioni p
  WHERE i.programmazione_id = p.id
    AND p.campagna_programmazione_id = p_campagna_programmazione_id
    AND i.durata_minuti IS NULL
    AND p.durata_minuti IS NOT NULL
    AND (p.metadati_trasmissione->>'durata_da_orari')::boolean IS TRUE;
  GET DIAGNOSTICS v_individuazioni = ROW_COUNT;

  RETURN jsonb_build_object(
    'programmazioni_aggiornate', v_programmazioni,
    'individuazioni_aggiornate', v_individuazioni,
    'altre_da_fare', v_programmazioni = v_limit
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.backfill_durata_da_orari(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.backfill_durata_da_orari(uuid, integer) TO service_role;
