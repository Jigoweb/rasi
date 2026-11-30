-- Banca dati musicale di RASI (riunione 30/11/2026, file di Veronica del 22/10).
--
-- Tabelle dedicate, non `opere`: nessuna funzione di individuazione filtra le
-- opere per tipo, quindi ~25.000 brani in `opere` verrebbero confrontati con i
-- titoli dei programmi TV e creerebbero falsi abbinamenti.
--
-- «Copia di prova» richiesta da RASI: ogni import è un lotto. Finché il lotto
-- è «in_revisione» brani e partecipazioni sono visibili solo allo staff
-- (admin, operatore); con «pubblica» diventano visibili agli artisti nella
-- loro area e al ruolo readonly. «Scarta» elimina il lotto.
--
-- Ruoli: AIE primario, AIE comprimario, produttore (dalla colonna valorizzata
-- del file). L'artista è abbinato per codice fiscale, nome o pseudonimo; le
-- righe non abbinate restano con i dati del file (artista_id NULL).

CREATE TABLE IF NOT EXISTS public.musica_lotti (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome_file      text NOT NULL,
  stato          text NOT NULL DEFAULT 'in_revisione'
                 CHECK (stato IN ('in_revisione', 'pubblicato', 'scartato')),
  riepilogo      jsonb NOT NULL DEFAULT '{}'::jsonb,
  non_trovati    jsonb NOT NULL DEFAULT '[]'::jsonb,
  scartate       jsonb NOT NULL DEFAULT '[]'::jsonb,
  creato_da      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  pubblicato_da  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  pubblicato_at  timestamptz,
  updated_at     timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.musica_lotti IS 'Import della banca dati musicale. in_revisione = copia di prova visibile solo allo staff.';

CREATE TABLE IF NOT EXISTS public.brani (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lotto_id                  uuid NOT NULL REFERENCES public.musica_lotti(id) ON DELETE CASCADE,
  chiave                    text NOT NULL UNIQUE,
  isrc                      text UNIQUE CHECK (isrc IS NULL OR isrc ~ '^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$'),
  titolo                    text NOT NULL,
  album                     text,
  album_altri               text[] NOT NULL DEFAULT '{}',
  artista_principale        text,
  etichetta                 text,
  anno_pubblicazione        integer,
  anno_pubblicazione_testo  text,
  paese_pubblicazione       text,
  durata_secondi            integer CHECK (durata_secondi IS NULL OR durata_secondi > 0),
  pubblicato                boolean NOT NULL DEFAULT false,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.brani IS 'Brani musicali. chiave = isrc:<ISRC> oppure titolo|artista principale|album normalizzati.';

CREATE INDEX IF NOT EXISTS idx_brani_lotto ON public.brani (lotto_id);
CREATE INDEX IF NOT EXISTS idx_brani_titolo_trgm ON public.brani USING gin (titolo gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_brani_artista_principale_trgm ON public.brani USING gin (artista_principale gin_trgm_ops);

CREATE TABLE IF NOT EXISTS public.brani_partecipazioni (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brano_id              uuid NOT NULL REFERENCES public.brani(id) ON DELETE CASCADE,
  lotto_id              uuid NOT NULL REFERENCES public.musica_lotti(id) ON DELETE CASCADE,
  artista_id            uuid REFERENCES public.artisti(id) ON DELETE CASCADE,
  ruolo                 text NOT NULL
                        CHECK (ruolo IN ('aie_primario', 'aie_comprimario', 'produttore', 'aie_non_indicato')),
  metodo_abbinamento    text NOT NULL
                        CHECK (metodo_abbinamento IN ('codice_fiscale', 'nome', 'pseudonimo', 'non_trovato', 'manuale')),
  -- Chiave della persona: artista_id, oppure il CF / nome del file se non abbinata.
  persona_chiave        text NOT NULL,
  nome_dichiarato       text,
  cognome_file          text,
  nome_file             text,
  pseudonimo_file       text,
  codice_fiscale_file   text,
  id_mandante_file      text,
  riga_file             integer,
  pubblicato            boolean NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (brano_id, persona_chiave, ruolo)
);

COMMENT ON TABLE public.brani_partecipazioni IS 'Aventi diritto RASI per brano. artista_id NULL = avente diritto del file non trovato in anagrafica.';

CREATE INDEX IF NOT EXISTS idx_brani_partecipazioni_artista ON public.brani_partecipazioni (artista_id) WHERE artista_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_brani_partecipazioni_lotto ON public.brani_partecipazioni (lotto_id);

CREATE OR REPLACE TRIGGER update_musica_lotti_updated_at
  BEFORE UPDATE ON public.musica_lotti
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE OR REPLACE TRIGGER update_brani_updated_at
  BEFORE UPDATE ON public.brani
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
ALTER TABLE public.musica_lotti ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brani ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brani_partecipazioni ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS musica_lotti_staff ON public.musica_lotti;
CREATE POLICY musica_lotti_staff ON public.musica_lotti
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS brani_staff ON public.brani;
CREATE POLICY brani_staff ON public.brani
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS brani_lettura_pubblicati ON public.brani;
CREATE POLICY brani_lettura_pubblicati ON public.brani
  FOR SELECT USING (
    pubblicato
    AND (
      public.get_user_role() = 'readonly'::public.ruolo_utente
      OR (
        public.get_user_role() = 'artista'::public.ruolo_utente
        AND EXISTS (
          SELECT 1 FROM public.brani_partecipazioni bp
          WHERE bp.brano_id = brani.id
            AND bp.pubblicato
            AND bp.artista_id = public.get_user_artista_id()
        )
      )
    )
  );

DROP POLICY IF EXISTS brani_partecipazioni_staff ON public.brani_partecipazioni;
CREATE POLICY brani_partecipazioni_staff ON public.brani_partecipazioni
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS brani_partecipazioni_lettura_pubblicate ON public.brani_partecipazioni;
CREATE POLICY brani_partecipazioni_lettura_pubblicate ON public.brani_partecipazioni
  FOR SELECT USING (
    pubblicato
    AND (
      public.get_user_role() = 'readonly'::public.ruolo_utente
      OR (
        public.get_user_role() = 'artista'::public.ruolo_utente
        AND artista_id = public.get_user_artista_id()
      )
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.musica_lotti, public.brani, public.brani_partecipazioni TO authenticated, service_role;
REVOKE ALL ON public.musica_lotti, public.brani, public.brani_partecipazioni FROM anon;

-- ---------------------------------------------------------------------------
-- RPC
-- ---------------------------------------------------------------------------

-- Controllo comune: staff dall'app, oppure postgres/service_role (caricamenti
-- amministrativi da SQL).
CREATE OR REPLACE FUNCTION public.musica_richiedi_staff()
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT public.is_staff() AND current_user NOT IN ('postgres', 'service_role') THEN
    RAISE EXCEPTION 'Solo amministratori e operatori possono gestire la banca dati musicale'
      USING ERRCODE = '42501';
  END IF;
END;
$function$;

/**
 * Inserisce un blocco di brani (con le loro partecipazioni) nel lotto.
 * Idempotente: un brano con la stessa chiave non viene duplicato (gli album
 * nuovi si aggiungono ad album_altri), una partecipazione già presente per
 * persona + ruolo viene saltata. SECURITY INVOKER: vale la RLS del chiamante.
 */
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
      nome_file text, pseudonimo_file text, codice_fiscale_file text, id_mandante_file text, riga integer
    )
  ), inserite AS (
    INSERT INTO public.brani_partecipazioni (
      brano_id, lotto_id, artista_id, ruolo, metodo_abbinamento, persona_chiave, nome_dichiarato,
      cognome_file, nome_file, pseudonimo_file, codice_fiscale_file, id_mandante_file, riga_file
    )
    SELECT br.id, p_lotto_id, i.artista_id, i.ruolo, i.metodo,
           COALESCE(i.artista_id::text, 'file:' || COALESCE(i.codice_fiscale_file, lower(i.cognome_file || ' ' || i.nome_file))),
           i.nome_dichiarato, i.cognome_file, i.nome_file, i.pseudonimo_file, i.codice_fiscale_file,
           i.id_mandante_file, i.riga
    FROM input i
    JOIN public.brani br ON br.chiave = i.chiave
    ON CONFLICT (brano_id, persona_chiave, ruolo) DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO v_partecipazioni FROM inserite;

  RETURN jsonb_build_object('brani_nuovi', v_brani_nuovi, 'partecipazioni', v_partecipazioni);
END;
$function$;

/** Rende visibili agli artisti brani e partecipazioni del lotto. */
CREATE OR REPLACE FUNCTION public.musica_pubblica_lotto(p_lotto_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_brani integer;
  v_partecipazioni integer;
BEGIN
  PERFORM public.musica_richiedi_staff();

  UPDATE public.musica_lotti
  SET stato = 'pubblicato', pubblicato_at = now(), pubblicato_da = auth.uid()
  WHERE id = p_lotto_id AND stato = 'in_revisione';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lotto non trovato o non in revisione';
  END IF;

  UPDATE public.brani SET pubblicato = true WHERE lotto_id = p_lotto_id AND NOT pubblicato;
  GET DIAGNOSTICS v_brani = ROW_COUNT;
  UPDATE public.brani_partecipazioni SET pubblicato = true WHERE lotto_id = p_lotto_id AND NOT pubblicato;
  GET DIAGNOSTICS v_partecipazioni = ROW_COUNT;

  RETURN jsonb_build_object('brani', v_brani, 'partecipazioni', v_partecipazioni);
END;
$function$;

/** Elimina un lotto in revisione: le sue partecipazioni e i brani che ha creato. */
CREATE OR REPLACE FUNCTION public.musica_scarta_lotto(p_lotto_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_partecipazioni integer;
  v_brani integer;
BEGIN
  PERFORM public.musica_richiedi_staff();

  IF NOT EXISTS (SELECT 1 FROM public.musica_lotti WHERE id = p_lotto_id AND stato = 'in_revisione') THEN
    RAISE EXCEPTION 'Solo un lotto in revisione si può scartare';
  END IF;

  DELETE FROM public.brani_partecipazioni WHERE lotto_id = p_lotto_id;
  GET DIAGNOSTICS v_partecipazioni = ROW_COUNT;

  -- I brani del lotto senza partecipazioni di altri lotti. Quelli usati anche
  -- da altri lotti passano al lotto più vecchio che li usa.
  UPDATE public.brani b
  SET lotto_id = (
    SELECT bp.lotto_id FROM public.brani_partecipazioni bp
    WHERE bp.brano_id = b.id ORDER BY bp.created_at LIMIT 1
  )
  WHERE b.lotto_id = p_lotto_id
    AND EXISTS (SELECT 1 FROM public.brani_partecipazioni bp WHERE bp.brano_id = b.id);

  DELETE FROM public.brani WHERE lotto_id = p_lotto_id;
  GET DIAGNOSTICS v_brani = ROW_COUNT;

  UPDATE public.musica_lotti SET stato = 'scartato' WHERE id = p_lotto_id;

  RETURN jsonb_build_object('brani', v_brani, 'partecipazioni', v_partecipazioni);
END;
$function$;

REVOKE ALL ON FUNCTION public.musica_richiedi_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.musica_importa_brani(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.musica_pubblica_lotto(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.musica_scarta_lotto(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.musica_richiedi_staff() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.musica_importa_brani(uuid, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.musica_pubblica_lotto(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.musica_scarta_lotto(uuid) TO authenticated, service_role;
