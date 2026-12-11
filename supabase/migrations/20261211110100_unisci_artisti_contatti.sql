-- Fix di unisci_artisti: se nessuna delle due schede ha contatti, i contatti
-- restano NULL (il vincolo contatti_structure_chk rifiuta l'oggetto vuoto).

CREATE OR REPLACE FUNCTION public.unisci_artisti(p_principale uuid, p_secondario uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_p public.artisti%ROWTYPE;
  v_s public.artisti%ROWTYPE;
  v_tipologia text;
  v_diritti jsonb;
  v_codici jsonb;
  v_conteggi jsonb := '{}'::jsonb;
  v_n integer;
BEGIN
  IF public.get_user_role() IS DISTINCT FROM 'admin'::public.ruolo_utente
     AND current_user NOT IN ('postgres', 'service_role') THEN
    RAISE EXCEPTION 'Solo un amministratore può unire due artisti' USING ERRCODE = '42501';
  END IF;
  IF p_principale IS NULL OR p_secondario IS NULL OR p_principale = p_secondario THEN
    RAISE EXCEPTION 'Servono due artisti diversi';
  END IF;

  SELECT * INTO v_p FROM public.artisti WHERE id = p_principale FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Artista principale non trovato'; END IF;
  SELECT * INTO v_s FROM public.artisti WHERE id = p_secondario FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Artista da unire non trovato'; END IF;

  IF v_p.codice_fiscale IS NOT NULL AND v_s.codice_fiscale IS NOT NULL
     AND upper(v_p.codice_fiscale) <> upper(v_s.codice_fiscale) THEN
    RAISE EXCEPTION 'I due artisti hanno codici fiscali diversi (%, %): non sono la stessa persona',
      v_p.codice_fiscale, v_s.codice_fiscale;
  END IF;

  -- Partecipazioni video: quelle già presenti sul principale (stessa opera,
  -- episodio e ruolo) si eliminano dal secondario, le altre si spostano.
  DELETE FROM public.partecipazioni s
  USING public.partecipazioni p
  WHERE s.artista_id = p_secondario AND p.artista_id = p_principale
    AND p.opera_id = s.opera_id AND p.episodio_id IS NOT DISTINCT FROM s.episodio_id AND p.ruolo_id = s.ruolo_id;
  UPDATE public.partecipazioni SET artista_id = p_principale WHERE artista_id = p_secondario;
  GET DIAGNOSTICS v_n = ROW_COUNT; v_conteggi := v_conteggi || jsonb_build_object('partecipazioni', v_n);

  -- Individuazioni: stessi controlli del vincolo di unicità per run.
  DELETE FROM public.individuazioni s
  USING public.individuazioni p
  WHERE s.artista_id = p_secondario AND p.artista_id = p_principale
    AND p.campagna_individuazioni_id = s.campagna_individuazioni_id
    AND p.programmazione_id IS NOT DISTINCT FROM s.programmazione_id
    AND p.ruolo_id = s.ruolo_id AND p.episodio_id IS NOT DISTINCT FROM s.episodio_id;
  UPDATE public.individuazioni SET artista_id = p_principale WHERE artista_id = p_secondario;
  GET DIAGNOSTICS v_n = ROW_COUNT; v_conteggi := v_conteggi || jsonb_build_object('individuazioni', v_n);

  IF EXISTS (
    SELECT 1 FROM public.ripartizioni s JOIN public.ripartizioni p
      ON p.campagna_ripartizione_id = s.campagna_ripartizione_id AND p.artista_id = p_principale
    WHERE s.artista_id = p_secondario
  ) THEN
    RAISE EXCEPTION 'Entrambi gli artisti hanno una ripartizione nella stessa campagna: unione da fare a mano';
  END IF;
  UPDATE public.ripartizioni SET artista_id = p_principale WHERE artista_id = p_secondario;
  GET DIAGNOSTICS v_n = ROW_COUNT; v_conteggi := v_conteggi || jsonb_build_object('ripartizioni', v_n);

  UPDATE public.artisti_note SET artista_id = p_principale WHERE artista_id = p_secondario;
  UPDATE public.artisti_referenti SET artista_id = p_principale WHERE artista_id = p_secondario;
  IF NOT EXISTS (SELECT 1 FROM public.artisti_dati_riservati WHERE artista_id = p_principale) THEN
    UPDATE public.artisti_dati_riservati SET artista_id = p_principale WHERE artista_id = p_secondario;
  ELSE
    DELETE FROM public.artisti_dati_riservati WHERE artista_id = p_secondario;
  END IF;

  -- Brani musicali (se la banca dati musicale è installata).
  IF to_regclass('public.brani_partecipazioni') IS NOT NULL THEN
    DELETE FROM public.brani_partecipazioni s
    USING public.brani_partecipazioni p
    WHERE s.artista_id = p_secondario AND p.artista_id = p_principale
      AND p.brano_id = s.brano_id AND p.ruolo = s.ruolo;
    UPDATE public.brani_partecipazioni
    SET artista_id = p_principale, persona_chiave = p_principale::text
    WHERE artista_id = p_secondario;
    GET DIAGNOSTICS v_n = ROW_COUNT; v_conteggi := v_conteggi || jsonb_build_object('brani', v_n);
  END IF;

  -- Account del portale collegati al secondario.
  UPDATE auth.users
  SET raw_app_meta_data = raw_app_meta_data || jsonb_build_object('artista_id', p_principale::text)
  WHERE raw_app_meta_data->>'artista_id' = p_secondario::text;
  GET DIAGNOSTICS v_n = ROW_COUNT; v_conteggi := v_conteggi || jsonb_build_object('account_portale', v_n);

  -- Doppia tipologia
  v_tipologia := CASE
    WHEN v_p.tipologia IS NULL THEN v_s.tipologia::text
    WHEN v_s.tipologia IS NULL OR v_s.tipologia = v_p.tipologia THEN v_p.tipologia::text
    ELSE 'AIE_PRODUTTORE'
  END;

  -- Diritti: unione degli elenchi
  IF jsonb_typeof(v_p.diritti_attivi) = 'array' AND jsonb_typeof(v_s.diritti_attivi) = 'array' THEN
    SELECT COALESCE(jsonb_agg(DISTINCT d ORDER BY d), '[]'::jsonb) INTO v_diritti
    FROM (
      SELECT jsonb_array_elements(v_p.diritti_attivi) AS d
      UNION SELECT jsonb_array_elements(v_s.diritti_attivi)
    ) x;
  ELSE
    v_diritti := COALESCE(v_p.diritti_attivi, v_s.diritti_attivi);
  END IF;

  -- Codici esterni: quelli del principale vincono; si conservano gli ID
  -- mandante del secondario e la traccia dell'unione.
  v_codici := COALESCE(v_s.codici_esterni, '{}'::jsonb) || COALESCE(v_p.codici_esterni, '{}'::jsonb);
  IF v_s.codici_esterni ? 'id_mandante_rasi'
     AND (v_p.codici_esterni->'id_mandante_rasi') IS DISTINCT FROM (v_s.codici_esterni->'id_mandante_rasi') THEN
    v_codici := v_codici || jsonb_build_object(
      'id_mandante_rasi_uniti',
      COALESCE(v_p.codici_esterni->'id_mandante_rasi_uniti', '[]'::jsonb) || jsonb_build_array(v_s.codici_esterni->'id_mandante_rasi')
    );
  END IF;
  v_codici := v_codici || jsonb_build_object(
    'artisti_uniti',
    COALESCE(v_p.codici_esterni->'artisti_uniti', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
      'id', p_secondario, 'tipologia', v_s.tipologia, 'unito_il', now()
    ))
  );

  -- Il secondario si elimina prima di copiare i campi univoci (CF, IPN).
  DELETE FROM public.artisti WHERE id = p_secondario;

  UPDATE public.artisti a SET
    tipologia = v_tipologia::public.tipologia_enum,
    diritti_attivi = v_diritti,
    codici_esterni = v_codici,
    codice_ipn = COALESCE(a.codice_ipn, v_s.codice_ipn),
    codice_fiscale = COALESCE(a.codice_fiscale, v_s.codice_fiscale),
    nome_arte = COALESCE(NULLIF(BTRIM(a.nome_arte), ''), v_s.nome_arte),
    data_nascita = COALESCE(a.data_nascita, v_s.data_nascita),
    luogo_nascita = COALESCE(NULLIF(BTRIM(a.luogo_nascita), ''), v_s.luogo_nascita),
    territorio = COALESCE(a.territorio, v_s.territorio),
    data_inizio_mandato = LEAST(a.data_inizio_mandato, v_s.data_inizio_mandato),
    data_fine_mandato = COALESCE(a.data_fine_mandato, v_s.data_fine_mandato),
    contatti = CASE
      WHEN a.contatti IS NULL AND v_s.contatti IS NULL THEN NULL
      ELSE COALESCE(v_s.contatti, '{}'::jsonb) || COALESCE(a.contatti, '{}'::jsonb)
    END,
    indirizzo = COALESCE(a.indirizzo, v_s.indirizzo),
    imdb_nconst = COALESCE(a.imdb_nconst, v_s.imdb_nconst),
    componente_stabile_gruppo_orchestra = COALESCE(NULLIF(BTRIM(a.componente_stabile_gruppo_orchestra), ''), v_s.componente_stabile_gruppo_orchestra),
    ragione_sociale = COALESCE(NULLIF(BTRIM(a.ragione_sociale), ''), v_s.ragione_sociale),
    forma_giuridica = COALESCE(NULLIF(BTRIM(a.forma_giuridica), ''), v_s.forma_giuridica),
    partita_iva = COALESCE(NULLIF(BTRIM(a.partita_iva), ''), v_s.partita_iva),
    codice_paese = COALESCE(NULLIF(BTRIM(a.codice_paese), ''), v_s.codice_paese),
    ambito = COALESCE(a.ambito, v_s.ambito),
    documento_tipo = COALESCE(a.documento_tipo, v_s.documento_tipo),
    documento_numero = COALESCE(a.documento_numero, v_s.documento_numero),
    documento_data_rilascio = COALESCE(a.documento_data_rilascio, v_s.documento_data_rilascio),
    documento_data_scadenza = COALESCE(a.documento_data_scadenza, v_s.documento_data_scadenza),
    data_decesso = COALESCE(a.data_decesso, v_s.data_decesso),
    sesso = COALESCE(a.sesso, v_s.sesso)
  WHERE a.id = p_principale;

  RETURN v_conteggi || jsonb_build_object('tipologia', v_tipologia, 'principale', p_principale, 'eliminato', p_secondario);
END;
$function$;

