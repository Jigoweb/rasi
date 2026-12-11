-- Banca dati musicale: righe «da verificare» e ricerca per avente diritto
-- (segnalazioni di RASI dell'11/12/2026).
--
-- 1) Nel file di ottobre ~350 righe hanno nella colonna del ruolo una persona
--    diversa da quella dei dati anagrafici della riga (es. ruolo «Gianni
--    Mauro», anagrafica MARINO CARMELA). L'import ora attribuisce il brano a chi
--    è nominato nel ruolo e segna la partecipazione come da verificare, con la
--    spiegazione in nota_verifica.
-- 2) La ricerca della pagina Musica trova anche gli aventi diritto per nome
--    anagrafico, nome d'arte o nome scritto nel file (prima cercava solo
--    titolo, album, artista principale e ISRC).

ALTER TABLE public.brani_partecipazioni
  ADD COLUMN IF NOT EXISTS da_verificare boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS nota_verifica text;

ALTER TABLE public.brani_partecipazioni
  DROP CONSTRAINT IF EXISTS brani_partecipazioni_metodo_abbinamento_check;
ALTER TABLE public.brani_partecipazioni
  ADD CONSTRAINT brani_partecipazioni_metodo_abbinamento_check
  CHECK (metodo_abbinamento IN ('codice_fiscale', 'nome', 'pseudonimo', 'nome_dichiarato', 'non_trovato', 'manuale'));

CREATE INDEX IF NOT EXISTS idx_brani_partecipazioni_da_verificare
  ON public.brani_partecipazioni (brano_id) WHERE da_verificare;

CREATE OR REPLACE FUNCTION public.musica_importa_brani(p_lotto_id uuid, p_brani jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_brani_nuovi integer := 0;
  v_partecipazioni integer := 0;
BEGIN
  PERFORM public.musica_richiedi_staff();

  IF NOT EXISTS (SELECT 1 FROM public.musica_lotti WHERE id = p_lotto_id AND stato = 'in_revisione') THEN
    RAISE EXCEPTION 'Lotto non trovato o non più in revisione';
  END IF;
  IF jsonb_typeof(p_brani) IS DISTINCT FROM 'array' OR jsonb_array_length(p_brani) > 2000 THEN
    RAISE EXCEPTION 'Blocco non valido (massimo 2000 brani)';
  END IF;

  WITH input AS (
    SELECT *
    FROM jsonb_to_recordset(p_brani) AS x(
      chiave text, isrc text, titolo text, album text, album_altri text[],
      artista_principale text, etichetta text, anno_pubblicazione integer,
      anno_pubblicazione_testo text, paese_pubblicazione text, durata_secondi integer
    )
  ), inseriti AS (
    INSERT INTO public.brani (
      lotto_id, chiave, isrc, titolo, album, album_altri, artista_principale, etichetta,
      anno_pubblicazione, anno_pubblicazione_testo, paese_pubblicazione, durata_secondi
    )
    SELECT p_lotto_id, chiave, isrc, titolo, album, COALESCE(album_altri, '{}'), artista_principale, etichetta,
           anno_pubblicazione, anno_pubblicazione_testo, paese_pubblicazione, durata_secondi
    FROM input
    ON CONFLICT (chiave) DO UPDATE
      SET album_altri = (
            SELECT COALESCE(array_agg(DISTINCT a), '{}')
            FROM unnest(brani.album_altri || COALESCE(EXCLUDED.album_altri, '{}') || ARRAY[EXCLUDED.album]) AS a
            WHERE a IS NOT NULL AND a IS DISTINCT FROM brani.album
          ),
          durata_secondi = COALESCE(brani.durata_secondi, EXCLUDED.durata_secondi),
          etichetta = COALESCE(brani.etichetta, EXCLUDED.etichetta)
    RETURNING (xmax = 0) AS nuovo
  )
  SELECT count(*) FILTER (WHERE nuovo) INTO v_brani_nuovi FROM inseriti;

  WITH input AS (
    SELECT b.chiave, p.*
    FROM jsonb_to_recordset(p_brani) AS b(chiave text, partecipazioni jsonb)
    CROSS JOIN LATERAL jsonb_to_recordset(COALESCE(b.partecipazioni, '[]'::jsonb)) AS p(
      artista_id uuid, metodo text, ruolo text, nome_dichiarato text, cognome_file text,
      nome_file text, pseudonimo_file text, codice_fiscale_file text, id_mandante_file text, riga integer,
      da_verificare boolean, nota_verifica text
    )
  ), inserite AS (
    INSERT INTO public.brani_partecipazioni (
      brano_id, lotto_id, artista_id, ruolo, metodo_abbinamento, persona_chiave, nome_dichiarato,
      cognome_file, nome_file, pseudonimo_file, codice_fiscale_file, id_mandante_file, riga_file,
      da_verificare, nota_verifica
    )
    SELECT br.id, p_lotto_id, i.artista_id, i.ruolo, i.metodo,
           COALESCE(i.artista_id::text, 'file:' || COALESCE(i.codice_fiscale_file, lower(i.cognome_file || ' ' || i.nome_file))),
           i.nome_dichiarato, i.cognome_file, i.nome_file, i.pseudonimo_file, i.codice_fiscale_file,
           i.id_mandante_file, i.riga, COALESCE(i.da_verificare, false), i.nota_verifica
    FROM input i
    JOIN public.brani br ON br.chiave = i.chiave
    ON CONFLICT (brano_id, persona_chiave, ruolo) DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO v_partecipazioni FROM inserite;

  RETURN jsonb_build_object('brani_nuovi', v_brani_nuovi, 'partecipazioni', v_partecipazioni);
END;
$function$;

/**
 * Ricerca dei brani per la pagina Musica (staff). Cerca in titolo, album,
 * artista principale, ISRC e negli aventi diritto (nome anagrafico in
 * entrambi gli ordini, nome d'arte, nome scritto nel file).
 */
CREATE OR REPLACE FUNCTION public.musica_cerca_brani(
  p_ricerca text DEFAULT NULL,
  p_lotto_id uuid DEFAULT NULL,
  p_artista_id uuid DEFAULT NULL,
  p_solo_non_abbinati boolean DEFAULT false,
  p_solo_da_verificare boolean DEFAULT false,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_q text := NULLIF(BTRIM(COALESCE(p_ricerca, '')), '');
  v_like text;
  v_totale integer;
  v_brani jsonb;
BEGIN
  PERFORM public.musica_richiedi_staff();
  v_like := '%' || replace(replace(COALESCE(v_q, ''), '%', ''), '_', '') || '%';

  WITH sel AS (
    SELECT b.id, lower(b.titolo) AS ordine
    FROM public.brani b
    WHERE (p_lotto_id IS NULL OR b.lotto_id = p_lotto_id)
      AND (
        v_q IS NULL
        OR b.titolo ILIKE v_like
        OR b.album ILIKE v_like
        OR b.artista_principale ILIKE v_like
        OR b.isrc ILIKE v_like
        OR EXISTS (
          SELECT 1
          FROM public.brani_partecipazioni bp
          LEFT JOIN public.artisti a ON a.id = bp.artista_id
          WHERE bp.brano_id = b.id
            AND (
              concat_ws(' ', a.nome, a.cognome) ILIKE v_like
              OR concat_ws(' ', a.cognome, a.nome) ILIKE v_like
              OR a.nome_arte ILIKE v_like
              OR concat_ws(' ', bp.nome_file, bp.cognome_file) ILIKE v_like
              OR concat_ws(' ', bp.cognome_file, bp.nome_file) ILIKE v_like
              OR bp.pseudonimo_file ILIKE v_like
              OR bp.nome_dichiarato ILIKE v_like
            )
        )
      )
      AND (p_artista_id IS NULL OR EXISTS (
        SELECT 1 FROM public.brani_partecipazioni bp WHERE bp.brano_id = b.id AND bp.artista_id = p_artista_id
      ))
      AND (NOT p_solo_non_abbinati OR EXISTS (
        SELECT 1 FROM public.brani_partecipazioni bp WHERE bp.brano_id = b.id AND bp.artista_id IS NULL
      ))
      AND (NOT p_solo_da_verificare OR EXISTS (
        SELECT 1 FROM public.brani_partecipazioni bp WHERE bp.brano_id = b.id AND bp.da_verificare
      ))
  ), pagina AS (
    SELECT id, ordine FROM sel ORDER BY ordine, id LIMIT v_limit OFFSET v_offset
  )
  SELECT
    (SELECT count(*) FROM sel),
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', b.id,
          'isrc', b.isrc,
          'titolo', b.titolo,
          'album', b.album,
          'album_altri', b.album_altri,
          'artista_principale', b.artista_principale,
          'etichetta', b.etichetta,
          'anno_pubblicazione', b.anno_pubblicazione,
          'paese_pubblicazione', b.paese_pubblicazione,
          'durata_secondi', b.durata_secondi,
          'pubblicato', b.pubblicato,
          'lotto_id', b.lotto_id,
          'brani_partecipazioni', (
            SELECT COALESCE(jsonb_agg(
              jsonb_build_object(
                'id', bp.id,
                'ruolo', bp.ruolo,
                'artista_id', bp.artista_id,
                'metodo_abbinamento', bp.metodo_abbinamento,
                'cognome_file', bp.cognome_file,
                'nome_file', bp.nome_file,
                'nome_dichiarato', bp.nome_dichiarato,
                'da_verificare', bp.da_verificare,
                'nota_verifica', bp.nota_verifica,
                'riga_file', bp.riga_file,
                'artisti', CASE WHEN a.id IS NULL THEN NULL ELSE jsonb_build_object(
                  'id', a.id, 'nome', a.nome, 'cognome', a.cognome, 'nome_arte', a.nome_arte
                ) END
              )
              ORDER BY bp.ruolo, a.cognome
            ), '[]'::jsonb)
            FROM public.brani_partecipazioni bp
            LEFT JOIN public.artisti a ON a.id = bp.artista_id
            WHERE bp.brano_id = b.id
          )
        )
        ORDER BY pg.ordine, pg.id
      )
      FROM pagina pg
      JOIN public.brani b ON b.id = pg.id
    ), '[]'::jsonb)
  INTO v_totale, v_brani;

  RETURN jsonb_build_object('totale', v_totale, 'brani', v_brani);
END;
$function$;

REVOKE ALL ON FUNCTION public.musica_cerca_brani(text, uuid, uuid, boolean, boolean, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.musica_cerca_brani(text, uuid, uuid, boolean, boolean, integer, integer) TO authenticated, service_role;
