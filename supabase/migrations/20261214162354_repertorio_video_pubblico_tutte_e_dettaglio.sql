-- Repertorio video pubblico: tutte le opere video e scheda di dettaglio.
--
-- Richiesta RASI: l'elenco non è più limitato alle opere validate. Restano
-- film, serie TV e animazione, con le stesse regole sugli artisti
-- (stato «attivo», esclusa la Direzione doppiaggio, solo nome / ruolo /
-- personaggio). Paginazione e filtri restano nella funzione (LIMIT/OFFSET):
-- su circa 7.500 opere e 30.000 partecipazioni la prima pagina, conteggio
-- incluso, sta sotto i 100 ms con gli indici già presenti.
--
-- La scheda pubblica è un'allowlist esplicita. Non si legge e non si
-- restituisce: cast esterno, metadati, dettagli_serie, note e
-- note_validazione, stato di validazione, codici interni (codice opera,
-- ISAN, IMDb, match key), audit, né alcun dato anagrafico dell'artista
-- (codice fiscale, nascita, contatti, indirizzo, partita IVA, documenti,
-- IBAN). Non esiste una colonna genere, sinossi o durata sull'opera: la
-- descrizione e la durata, quando ci sono, stanno sugli episodi.
--
-- Entrambe le funzioni sono eseguibili solo da service_role. Il browser non
-- le chiama. Applicare in produzione solo dopo l'ok del proprietario.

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

CREATE OR REPLACE FUNCTION public.repertorio_video_pubblico_dettaglio(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'titolo', o.titolo,
    'titolo_originale', NULLIF(BTRIM(o.titolo_originale), ''),
    'altri_titoli', COALESCE((
      SELECT jsonb_agg(to_jsonb(BTRIM(x.titolo)) ORDER BY x.ord)
      FROM unnest(COALESCE(o.alias_titoli, ARRAY[]::text[])) WITH ORDINALITY AS x(titolo, ord)
      WHERE NULLIF(BTRIM(x.titolo), '') IS NOT NULL
    ), '[]'::jsonb),
    'tipo', o.tipo,
    'anno', o.anno_produzione,
    'anno_fine', o.anno_produzione_fine,
    'regia', NULLIF(array_to_string(o.regista, ', '), ''),
    'paesi', COALESCE((
      SELECT jsonb_agg(to_jsonb(BTRIM(x.paese)) ORDER BY x.ord)
      FROM unnest(COALESCE(o.paesi_produzione, ARRAY[]::text[])) WITH ORDINALITY AS x(paese, ord)
      WHERE NULLIF(BTRIM(x.paese), '') IS NOT NULL
    ), '[]'::jsonb),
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
    ),
    'episodi', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'numero_stagione', e.numero_stagione,
          'numero_episodio', e.numero_episodio,
          'titolo', NULLIF(BTRIM(e.titolo_episodio), ''),
          'titolo_originale', NULLIF(BTRIM(e.titolo_episodio_originale), ''),
          'descrizione', NULLIF(BTRIM(e.descrizione), ''),
          'durata_minuti', e.durata_minuti
        )
        ORDER BY e.numero_stagione, e.numero_episodio
      )
      FROM public.episodi e
      WHERE e.opera_id = o.id
    ), '[]'::jsonb)
  )
  INTO v_result
  FROM public.opere o
  WHERE o.id = p_id
    AND o.tipo::text IN ('film', 'serie_tv', 'animazione')
    AND EXISTS (
      SELECT 1
      FROM public.partecipazioni p
      JOIN public.artisti a ON a.id = p.artista_id AND a.stato = 'attivo'
      JOIN public.ruoli_tipologie r ON r.id = p.ruolo_id AND r.nome <> 'Direzione doppiaggio'
      WHERE p.opera_id = o.id
    );

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.repertorio_video_pubblico_dettaglio(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.repertorio_video_pubblico_dettaglio(uuid) TO service_role;

COMMENT ON FUNCTION public.repertorio_video_pubblico(text, text, integer, integer) IS
  'Elenco pubblico opere video (anche non validate) con artisti RASI attivi. Solo service_role.';

COMMENT ON FUNCTION public.repertorio_video_pubblico_dettaglio(uuid) IS
  'Scheda pubblica di un''opera video: allowlist descrittiva e artisti RASI attivi. NULL se assente o non pubblicabile. Solo service_role.';
