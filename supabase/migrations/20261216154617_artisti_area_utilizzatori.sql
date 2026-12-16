-- Area utilizzatori: elenco e scheda artisti in sola lettura.
--
-- Allowlist esplicita: solo le colonne elencate sotto.
-- Elenco: id (solo per l'URL), nome, cognome, nome d'arte.
-- Scheda: gli stessi campi più le opere video interpretate
-- (id opera, titolo, tipo, anno, ruolo, personaggio).
--
-- Entrano solo artisti con stato «attivo» e rappresentati da RASI
-- (is_rasi). Le opere sono solo film, serie TV e animazione, così il
-- link alla scheda opere dell'area risolve. È esclusa la Direzione
-- doppiaggio. Non si leggono e non si restituiscono anagrafica riservata,
-- recapiti, date di mandato, codici interni, annotazioni, stato di
-- validazione, cast non RASI, opere musicali.
--
-- Il ruolo applicativo «utilizzatore» vive solo in app_metadata.ruolo,
-- come gli altri ruoli. Non si aggiunge a ruolo_utente e non si modifica
-- get_user_role(): le policy RLS restano identiche e queste funzioni non
-- le allargano. Sono eseguibili solo da service_role; il server le chiama
-- dopo aver verificato che la sessione sia utilizzatore o staff interno.
-- Applicare solo dopo l'ok del proprietario. Non applicare da questo ramo
-- in automatico.

CREATE OR REPLACE FUNCTION public.artisti_area_utilizzatori(
  p_ricerca text DEFAULT NULL,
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
  v_totale integer;
  v_artisti jsonb;
BEGIN
  IF v_ricerca IS NOT NULL THEN
    v_ricerca := replace(replace(replace(v_ricerca, '\', '\\'), '%', '\%'), '_', '\_');
  END IF;

  WITH sel AS (
    SELECT a.id, lower(a.cognome) AS ordine_cognome, lower(a.nome) AS ordine_nome
    FROM public.artisti a
    WHERE a.stato = 'attivo'
      AND a.is_rasi = true
      AND (
        v_ricerca IS NULL
        OR a.nome ILIKE '%' || v_ricerca || '%' ESCAPE '\'
        OR a.cognome ILIKE '%' || v_ricerca || '%' ESCAPE '\'
        OR a.nome_arte ILIKE '%' || v_ricerca || '%' ESCAPE '\'
      )
  ), pagina AS (
    SELECT id, ordine_cognome, ordine_nome
    FROM sel
    ORDER BY ordine_cognome, ordine_nome, id
    LIMIT v_limit
    OFFSET v_offset
  )
  SELECT
    (SELECT count(*) FROM sel),
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', a.id,
          'nome', a.nome,
          'cognome', a.cognome,
          'nome_arte', NULLIF(BTRIM(a.nome_arte), '')
        )
        ORDER BY pg.ordine_cognome, pg.ordine_nome, pg.id
      )
      FROM pagina pg
      JOIN public.artisti a ON a.id = pg.id
    ), '[]'::jsonb)
  INTO v_totale, v_artisti;

  RETURN jsonb_build_object('totale', v_totale, 'artisti', v_artisti);
END;
$function$;

REVOKE ALL ON FUNCTION public.artisti_area_utilizzatori(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.artisti_area_utilizzatori(text, integer, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.artisti_area_utilizzatori_dettaglio(p_id uuid)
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
    'id', a.id,
    'nome', a.nome,
    'cognome', a.cognome,
    'nome_arte', NULLIF(BTRIM(a.nome_arte), ''),
    'opere', (
      SELECT COALESCE(jsonb_agg(
               jsonb_build_object(
                 'id', x.opera_id,
                 'titolo', x.titolo,
                 'tipo', x.tipo,
                 'anno', x.anno,
                 'ruolo', x.ruolo,
                 'personaggio', x.personaggio
               )
               ORDER BY x.ordine_titolo, x.opera_id, x.ordine_ruolo, x.ruolo
             ), '[]'::jsonb)
      FROM (
        SELECT
          o.id AS opera_id,
          o.titolo,
          o.tipo::text AS tipo,
          o.anno_produzione AS anno,
          lower(o.titolo) AS ordine_titolo,
          r.nome AS ruolo,
          CASE r.nome
            WHEN 'Primario' THEN 1
            WHEN 'Comprimario' THEN 2
            WHEN 'Doppiatore primario' THEN 3
            WHEN 'Doppiatore comprimario' THEN 4
            ELSE 5
          END AS ordine_ruolo,
          NULLIF(string_agg(DISTINCT NULLIF(BTRIM(p.personaggio), ''), ', '), '') AS personaggio
        FROM public.partecipazioni p
        JOIN public.opere o ON o.id = p.opera_id
          AND o.tipo::text IN ('film', 'serie_tv', 'animazione')
        JOIN public.ruoli_tipologie r ON r.id = p.ruolo_id
          AND r.nome <> 'Direzione doppiaggio'
        WHERE p.artista_id = a.id
        GROUP BY o.id, o.titolo, o.tipo, o.anno_produzione, r.nome
      ) x
    )
  )
  INTO v_result
  FROM public.artisti a
  WHERE a.id = p_id
    AND a.stato = 'attivo'
    AND a.is_rasi = true;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.artisti_area_utilizzatori_dettaglio(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.artisti_area_utilizzatori_dettaglio(uuid) TO service_role;

COMMENT ON FUNCTION public.artisti_area_utilizzatori(text, integer, integer) IS
  'Elenco area utilizzatori: artisti RASI attivi, solo nome cognome e nome d''arte. Solo service_role.';

COMMENT ON FUNCTION public.artisti_area_utilizzatori_dettaglio(uuid) IS
  'Scheda area utilizzatori: nome e opere video (titolo, tipo, anno, ruolo, personaggio). NULL se l''artista non è attivo RASI. Solo service_role.';
