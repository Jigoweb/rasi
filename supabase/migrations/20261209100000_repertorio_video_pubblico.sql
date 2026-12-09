-- Repertorio video pubblico per gli utilizzatori (richiesta RASI del 09/12/2026).
--
-- Pagina pubblica, senza login, che sostituisce il link al vecchio sistema
-- (award.reteartistispettacolo.com/rasi/pubblico/cinema): elenco delle opere
-- con le partecipazioni degli artisti RASI. Il cast esterno NON si mostra:
-- oggi è completo solo su una piccola parte delle opere.
--
-- Regole concordate:
-- * opere video (film, serie, animazione) validate da RASI;
-- * solo partecipazioni di artisti con stato «attivo»;
-- * ruoli mostrati: Primario, Comprimario, Doppiatore primario, Doppiatore
--   comprimario (la Direzione doppiaggio è esclusa);
-- * dell'artista solo il nome (d'arte se c'è, altrimenti «Cognome Nome»),
--   il ruolo e il personaggio. Nessun altro dato anagrafico.
--
-- La pagina è renderizzata dal server Next.js con la chiave di servizio:
-- la funzione NON è eseguibile da anon/authenticated, il browser non tocca
-- il database.

CREATE OR REPLACE FUNCTION public.repertorio_video_pubblico(
  p_ricerca text DEFAULT NULL,
  p_tipo text DEFAULT NULL,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  -- Unico punto da cambiare per includere anche le opere «da validare».
  v_solo_validate constant boolean := true;
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 1000);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_ricerca text := NULLIF(BTRIM(COALESCE(p_ricerca, '')), '');
  v_tipo text := NULLIF(BTRIM(COALESCE(p_tipo, '')), '');
  v_totale integer;
  v_opere jsonb;
BEGIN
  IF v_tipo IS NOT NULL AND v_tipo NOT IN ('film', 'serie_tv', 'animazione') THEN
    v_tipo := NULL;
  END IF;

  WITH sel AS (
    SELECT o.id, lower(o.titolo) AS ordine_titolo
    FROM public.opere o
    WHERE o.tipo::text IN ('film', 'serie_tv', 'animazione')
      AND (NOT v_solo_validate OR o.stato_validazione = 'validato')
      AND (v_tipo IS NULL OR o.tipo::text = v_tipo)
      AND (
        v_ricerca IS NULL
        OR o.titolo ILIKE '%' || v_ricerca || '%'
        OR o.titolo_originale ILIKE '%' || v_ricerca || '%'
        OR array_to_string(o.regista, ' ') ILIKE '%' || v_ricerca || '%'
      )
      AND EXISTS (
        SELECT 1
        FROM public.partecipazioni p
        JOIN public.artisti a ON a.id = p.artista_id AND a.stato = 'attivo'
        JOIN public.ruoli_tipologie r ON r.id = p.ruolo_id AND r.nome <> 'Direzione doppiaggio'
        WHERE p.opera_id = o.id
      )
  ), pagina AS (
    SELECT id, ordine_titolo
    FROM sel
    ORDER BY ordine_titolo, id
    LIMIT v_limit
    OFFSET v_offset
  )
  SELECT
    (SELECT count(*) FROM sel),
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', o.id,
          'titolo', o.titolo,
          'titolo_originale', o.titolo_originale,
          'tipo', o.tipo,
          'anno', o.anno_produzione,
          'regia', NULLIF(array_to_string(o.regista, ', '), ''),
          'artisti', (
            SELECT COALESCE(jsonb_agg(
                     jsonb_build_object('nome', x.nome, 'ruolo', x.ruolo, 'personaggio', x.personaggi)
                     ORDER BY x.ordine_ruolo, x.nome
                   ), '[]'::jsonb)
            FROM (
              SELECT
                COALESCE(NULLIF(BTRIM(a.nome_arte), ''), BTRIM(CONCAT_WS(' ', a.cognome, a.nome))) AS nome,
                r.nome AS ruolo,
                CASE r.nome
                  WHEN 'Primario' THEN 1
                  WHEN 'Comprimario' THEN 2
                  WHEN 'Doppiatore primario' THEN 3
                  WHEN 'Doppiatore comprimario' THEN 4
                  ELSE 5
                END AS ordine_ruolo,
                NULLIF(string_agg(DISTINCT NULLIF(BTRIM(p.personaggio), ''), ', '), '') AS personaggi
              FROM public.partecipazioni p
              JOIN public.artisti a ON a.id = p.artista_id AND a.stato = 'attivo'
              JOIN public.ruoli_tipologie r ON r.id = p.ruolo_id AND r.nome <> 'Direzione doppiaggio'
              WHERE p.opera_id = o.id
              GROUP BY a.id, a.nome_arte, a.cognome, a.nome, r.nome
            ) x
          )
        )
        ORDER BY pg.ordine_titolo, pg.id
      )
      FROM pagina pg
      JOIN public.opere o ON o.id = pg.id
    ), '[]'::jsonb)
  INTO v_totale, v_opere;

  RETURN jsonb_build_object('totale', v_totale, 'opere', v_opere);
END;
$function$;

REVOKE ALL ON FUNCTION public.repertorio_video_pubblico(text, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.repertorio_video_pubblico(text, text, integer, integer) TO service_role;
