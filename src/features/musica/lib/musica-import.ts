/**
 * Import della banca dati musicale di RASI (CSV di Veronica, 29.784 righe).
 *
 * Ogni riga del file è un brano × un avente diritto RASI × un ruolo:
 * - Tipologia AIE + colonna «… AIE RASI Primario» valorizzata    → AIE primario
 * - Tipologia AIE + colonna «… AIE RASI Comprimario» valorizzata → AIE comprimario
 * - Tipologia PRODUTTORE                                        → Produttore
 *
 * Il brano si identifica con l'ISRC; senza ISRC («n.p.») con titolo + artista
 * principale + album normalizzati. Lo stesso ISRC su più album (raccolte)
 * resta un solo brano con l'elenco degli album.
 *
 * L'«ID Mandante RASI» del file usa una numerazione diversa da quella della
 * piattaforma (verificato il 30/11/2026: 0 coincidenze), quindi l'artista si
 * abbina per codice fiscale, poi per cognome + nome, poi per pseudonimo.
 * I dati anagrafici del file servono solo all'abbinamento: non si scrivono
 * sugli artisti.
 */

export const MUSICA_COLONNE = {
  album: 'Titolo Raccolta/CD/Album',
  titolo: 'Titolo Brano/Singolo',
  artistaPrincipale: 'Artista principale',
  isrc: 'ISRC',
  durata: 'Durata Brano/Singolo',
  etichetta: 'Etichetta discografica',
  anno: "Anno di pubblicazione dell'album",
  paese: "Paese di pubblicazione dell'album",
  nomePrimario: 'Pseudonimo e/o nome e cognome AIE RASI Primario',
  nomeComprimario: 'Pseudonimo e/o nome e cognome AIE RASI Comprimario',
  nomeProduttore: 'Pseudonimo e/o nome e cognome Produttore RASI',
  idMandante: 'ID Mandante RASI',
  tipologia: 'Tipologia',
  cognome: 'Cognome',
  nome: 'Nome',
  pseudonimo: 'Pseudonimo',
  codiceFiscale: 'Codice fiscale',
} as const

export const MUSICA_COLONNE_OBBLIGATORIE = [
  MUSICA_COLONNE.titolo,
  MUSICA_COLONNE.isrc,
  MUSICA_COLONNE.tipologia,
  MUSICA_COLONNE.cognome,
  MUSICA_COLONNE.nome,
  MUSICA_COLONNE.codiceFiscale,
] as const

export type RuoloMusica = 'aie_primario' | 'aie_comprimario' | 'produttore' | 'aie_non_indicato'

export const RUOLO_MUSICA_LABELS: Record<RuoloMusica, string> = {
  aie_primario: 'AIE primario',
  aie_comprimario: 'AIE comprimario',
  produttore: 'Produttore',
  aie_non_indicato: 'AIE (ruolo non indicato)',
}

export type ArtistaCatalogo = {
  id: string
  nome: string | null
  cognome: string | null
  nome_arte: string | null
  codice_fiscale: string | null
  /** AIE o PRODUTTORE: distingue i doppi record ereditati dal vecchio Award. */
  tipologia?: string | null
}

/** «manuale»: avente diritto fissato a mano (es. import del repertorio dalla scheda artista). */
export type MetodoAbbinamento = 'codice_fiscale' | 'nome' | 'pseudonimo' | 'nome_dichiarato' | 'non_trovato' | 'manuale'

export type PartecipazioneMusica = {
  artista_id: string | null
  metodo: MetodoAbbinamento
  ruolo: RuoloMusica
  /** Nome come dichiarato nella colonna del ruolo (es. «Lucky Peterson/Judge Kenneth Peterson»). */
  nome_dichiarato: string | null
  cognome_file: string
  nome_file: string
  pseudonimo_file: string | null
  codice_fiscale_file: string | null
  id_mandante_file: string | null
  /** Prima riga del file (1 = prima riga dopo l'intestazione). */
  riga: number
  /** Da controllare a mano: il nome nel ruolo non corrisponde all'anagrafica della riga. */
  da_verificare: boolean
  nota_verifica: string | null
}

export type BranoMusica = {
  chiave: string
  isrc: string | null
  titolo: string
  album: string | null
  album_altri: string[]
  artista_principale: string | null
  etichetta: string | null
  anno_pubblicazione: number | null
  anno_pubblicazione_testo: string | null
  paese_pubblicazione: string | null
  durata_secondi: number | null
  partecipazioni: PartecipazioneMusica[]
}

export type RigaScartata = { riga: number; motivo: string }

export type ArtistaNonTrovato = {
  cognome: string
  nome: string
  pseudonimo: string | null
  codice_fiscale: string | null
  id_mandante: string | null
  righe: number
}

export type MusicaImportRiepilogo = {
  righe_file: number
  righe_scartate: number
  righe_duplicate: number
  brani: number
  brani_con_isrc: number
  partecipazioni: number
  partecipazioni_abbinate: number
  artisti_abbinati: number
  per_metodo: Record<MetodoAbbinamento, number>
  per_ruolo: Record<RuoloMusica, number>
  da_verificare: number
}

export type MusicaImportRisultato = {
  brani: BranoMusica[]
  scartate: RigaScartata[]
  non_trovati: ArtistaNonTrovato[]
  riepilogo: MusicaImportRiepilogo
}

const SEGNAPOSTO = new Set(['', 'np', 'nd', 'na', '-', '/'])

/** Testo pulito; «n.p.», «n.d.» e simili diventano null. */
export function pulisci(value: string | null | undefined): string | null {
  const text = (value ?? '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim()
  const key = text.toLowerCase().replace(/[.\s]/g, '')
  return SEGNAPOSTO.has(key) ? null : text
}

/** Minuscole, senza accenti né punteggiatura: per confronti e chiavi. */
export function normalizzaTesto(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const ISRC_RE = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/

/** ISRC (CC-XXX-YY-NNNNN) senza separatori; non valido o «n.p.» → null. */
export function normalizzaIsrc(value: string | null | undefined): string | null {
  const compact = (value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return ISRC_RE.test(compact) ? compact : null
}

/** «03.30», «3:30» o «3'30» → secondi. Valori non riconosciuti → null. */
export function durataInSecondi(value: string | null | undefined): number | null {
  const text = pulisci(value)
  if (!text) return null
  const match = text.match(/^(\d{1,3})\s*[.:'’,]\s*(\d{1,2})"?$/)
  if (!match) return null
  const minuti = Number(match[1])
  const secondi = Number(match[2])
  if (secondi > 59) return null
  const totale = minuti * 60 + secondi
  return totale > 0 ? totale : null
}

/** Anno di pubblicazione: il primo anno plausibile del testo (es. «/1974 /1979» → 1974). */
export function annoPubblicazione(value: string | null | undefined): number | null {
  const text = pulisci(value)
  if (!text) return null
  const match = text.match(/\b(19\d\d|20\d\d)\b/)
  if (!match) return null
  const anno = Number(match[1])
  return anno >= 1900 && anno <= new Date().getFullYear() + 1 ? anno : null
}

/** Codice fiscale compatto (maiuscolo, senza spazi). Segnaposto → null. */
export function compattaCodiceFiscale(value: string | null | undefined): string | null {
  const text = pulisci(value)
  if (!text) return null
  const compact = text.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return compact.length >= 11 ? compact : null
}

export function ruoloDaRiga(row: Record<string, string>): { ruolo: RuoloMusica; nome: string | null } {
  const tipologia = (row[MUSICA_COLONNE.tipologia] ?? '').trim().toUpperCase()
  const produttore = pulisci(row[MUSICA_COLONNE.nomeProduttore])
  if (tipologia === 'PRODUTTORE') return { ruolo: 'produttore', nome: produttore }
  const primario = pulisci(row[MUSICA_COLONNE.nomePrimario])
  const comprimario = pulisci(row[MUSICA_COLONNE.nomeComprimario])
  if (primario && comprimario) {
    // Entrambe valorizzate (2 righe nel file): vale quella che nomina l'artista della riga.
    const chiavi = chiaviArtistaRiga(row)
    const nomina = (campo: string) => campo.split('/').some(parte => chiavi.has(chiaveNome(parte)))
    if (nomina(comprimario) && !nomina(primario)) return { ruolo: 'aie_comprimario', nome: comprimario }
    return { ruolo: 'aie_primario', nome: primario }
  }
  if (primario) return { ruolo: 'aie_primario', nome: primario }
  if (comprimario) return { ruolo: 'aie_comprimario', nome: comprimario }
  return { ruolo: 'aie_non_indicato', nome: null }
}

function chiaveNome(value: string | null | undefined): string {
  return normalizzaTesto(value).replace(/\s+/g, '')
}

function chiaviArtistaRiga(row: Record<string, string>): Set<string> {
  const cognome = row[MUSICA_COLONNE.cognome] ?? ''
  const nome = row[MUSICA_COLONNE.nome] ?? ''
  return new Set(
    [chiaveNome(`${nome}${cognome}`), chiaveNome(`${cognome}${nome}`), chiaveNome(row[MUSICA_COLONNE.pseudonimo])]
      .filter(Boolean)
  )
}

export function chiaveBrano(input: {
  isrc: string | null
  titolo: string
  artista_principale: string | null
  album: string | null
}): string {
  if (input.isrc) return `isrc:${input.isrc}`
  return `t:${normalizzaTesto(input.titolo)}|a:${normalizzaTesto(input.artista_principale)}|al:${normalizzaTesto(input.album)}`
}

type IndiceArtisti = {
  perId: Map<string, ArtistaCatalogo>
  perCf: Map<string, string[]>
  perNome: Map<string, string[]>
  perPseudonimo: Map<string, string[]>
}

function aggiungi(map: Map<string, string[]>, key: string, id: string) {
  if (!key) return
  const list = map.get(key) ?? []
  if (!list.includes(id)) list.push(id)
  map.set(key, list)
}

export function indicizzaArtisti(artisti: ArtistaCatalogo[]): IndiceArtisti {
  const perId = new Map<string, ArtistaCatalogo>()
  const perCf = new Map<string, string[]>()
  const perNome = new Map<string, string[]>()
  const perPseudonimo = new Map<string, string[]>()
  for (const artista of artisti) {
    perId.set(artista.id, artista)
    const cf = compattaCodiceFiscale(artista.codice_fiscale)
    if (cf) aggiungi(perCf, cf, artista.id)
    aggiungi(perNome, chiaveNome(`${artista.cognome ?? ''}${artista.nome ?? ''}`), artista.id)
    aggiungi(perNome, chiaveNome(`${artista.nome ?? ''}${artista.cognome ?? ''}`), artista.id)
    // Il nome d'arte può contenere più varianti («BARONE / BARONSAX»).
    for (const variante of (artista.nome_arte ?? '').split('/')) {
      aggiungi(perPseudonimo, chiaveNome(variante), artista.id)
    }
  }
  return { perId, perCf, perNome, perPseudonimo }
}

/**
 * Un solo candidato, oppure, tra omonimi (doppi record AIE / PRODUTTORE del
 * vecchio Award), quello con la tipologia della riga.
 */
function scegliUnico(indice: IndiceArtisti, ids: string[] | undefined, tipologia: string | null): string | null {
  if (!ids || ids.length === 0) return null
  if (ids.length === 1) return ids[0]
  if (!tipologia) return null
  const stessaTipologia = ids.filter(id => (indice.perId.get(id)?.tipologia ?? '').toUpperCase() === tipologia)
  return stessaTipologia.length === 1 ? stessaTipologia[0] : null
}

/** Dati anagrafici della riga: CF, poi cognome + nome, poi pseudonimo (omonimi risolti per tipologia). */
export function abbinaArtista(
  indice: IndiceArtisti,
  riga: { cognome: string; nome: string; pseudonimo: string | null; codice_fiscale: string | null; tipologia?: string | null }
): { artista_id: string | null; metodo: MetodoAbbinamento } {
  const tipologia = riga.tipologia?.toUpperCase() ?? null
  if (riga.codice_fiscale) {
    const id = scegliUnico(indice, indice.perCf.get(riga.codice_fiscale), tipologia)
    if (id) return { artista_id: id, metodo: 'codice_fiscale' }
  }
  const perNome = scegliUnico(indice, indice.perNome.get(chiaveNome(`${riga.cognome}${riga.nome}`)), tipologia)
  if (perNome) return { artista_id: perNome, metodo: 'nome' }
  if (riga.pseudonimo) {
    const perPseudo = scegliUnico(indice, indice.perPseudonimo.get(chiaveNome(riga.pseudonimo)), tipologia)
    if (perPseudo) return { artista_id: perPseudo, metodo: 'pseudonimo' }
  }
  return { artista_id: null, metodo: 'non_trovato' }
}

/** Artista nominato nella colonna del ruolo (una delle varianti separate da «/»). */
export function abbinaNomeDichiarato(
  indice: IndiceArtisti,
  nomeDichiarato: string | null,
  tipologia: string | null
): string | null {
  if (!nomeDichiarato) return null
  const trovati = new Set<string>()
  for (const variante of nomeDichiarato.split('/')) {
    const key = chiaveNome(variante)
    if (key.length < 4) continue
    const id =
      scegliUnico(indice, indice.perNome.get(key), tipologia?.toUpperCase() ?? null)
      ?? scegliUnico(indice, indice.perPseudonimo.get(key), tipologia?.toUpperCase() ?? null)
    if (id) trovati.add(id)
  }
  return trovati.size === 1 ? Array.from(trovati)[0] : null
}

function distanza(a: string, b: string): number {
  if (a === b) return 0
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1))
      diag = tmp
    }
  }
  return prev[b.length]
}

function paroleNome(value: string | null | undefined): string[] {
  return normalizzaTesto(value).split(' ').filter(parola => parola.length >= 2 && parola !== 'jr')
}

/** Parola uguale o con un refuso (Abryutina/Abriutina, Charlz/Charl'z). */
function parolaSimile(a: string, b: string): boolean {
  if (a === b) return true
  if (Math.min(a.length, b.length) < 4) return false
  return distanza(a, b) <= 1
}

function contieneTutte(insieme: string[], cercate: string[]): boolean {
  return cercate.length > 0 && cercate.every(parola => insieme.some(altra => parolaSimile(parola, altra)))
}

/**
 * Il nome scritto nel ruolo indica la stessa persona dei dati anagrafici della
 * riga? Tollera refusi (Buonuomo/Buonomo, Condorellii), secondi nomi omessi
 * («Vladimir Spivakov» = SPIVAKOV VLADIMIR TEODOROVICH), ordine diverso,
 * più interpreti nella stessa cella («Vladimir Spivakov, Evgeny Kissin»).
 */
export function nomeDichiaratoCoincide(
  nomeDichiarato: string,
  anagrafica: { cognome: string; nome: string; pseudonimo: string | null }
): boolean {
  const chiavi = [
    chiaveNome(`${anagrafica.nome}${anagrafica.cognome}`),
    chiaveNome(`${anagrafica.cognome}${anagrafica.nome}`),
    chiaveNome(anagrafica.pseudonimo),
  ].filter(Boolean)
  const cognome = paroleNome(anagrafica.cognome)
  const nome = paroleNome(anagrafica.nome)
  const pseudonimo = paroleNome(anagrafica.pseudonimo)
  const tutte = [...cognome, ...nome, ...pseudonimo]

  return nomeDichiarato.split(/[/,;()]|\s-\s/).some(variante => {
    const key = chiaveNome(variante)
    if (!key) return false
    if (chiavi.some(chiave => chiave === key || distanza(chiave, key) <= Math.max(2, Math.floor(chiave.length / 8)))) {
      return true
    }
    const parole = paroleNome(variante)
    if (parole.length === 0) return false
    // Cognome presente e almeno un nome di battesimo
    if (contieneTutte(parole, cognome) && nome.some(n => parole.some(p => parolaSimile(n, p)))) return true
    // Tutte le parole scritte appartengono all'anagrafica (secondi nomi omessi)
    if (parole.length >= 2 && contieneTutte(tutte, parole)) return true
    // Pseudonimo completo dentro la cella («Maurizio "Jazz Voice" Verbeni»)
    return pseudonimo.length > 0 && contieneTutte(parole, pseudonimo)
  })
}

function descriviArtista(indice: IndiceArtisti, id: string | null): string {
  const artista = id ? indice.perId.get(id) : null
  if (!artista) return '—'
  return [artista.cognome, artista.nome].filter(Boolean).join(' ').trim()
}

/**
 * Avente diritto della riga. Decide il nome scritto nella colonna del ruolo:
 * nel file di ottobre 2026 ~350 righe hanno i dati anagrafici di un'altra
 * persona (es. ruolo «Gianni Mauro», anagrafica MARINO CARMELA).
 * - nome nel ruolo = anagrafica (anche con refusi) → anagrafica
 * - nome nel ruolo = un altro artista in anagrafica → quell'artista, da verificare
 * - nome nel ruolo non trovato e diverso dall'anagrafica → anagrafica, da verificare
 */
export function risolviAventeDiritto(
  indice: IndiceArtisti,
  riga: {
    cognome: string
    nome: string
    pseudonimo: string | null
    codice_fiscale: string | null
    tipologia: string | null
    nome_dichiarato: string | null
  }
): { artista_id: string | null; metodo: MetodoAbbinamento; da_verificare: boolean; nota_verifica: string | null } {
  const daAnagrafica = abbinaArtista(indice, riga)
  const dichiarato = riga.nome_dichiarato
  if (!dichiarato || nomeDichiaratoCoincide(dichiarato, riga)) {
    return { ...daAnagrafica, da_verificare: false, nota_verifica: null }
  }

  const anagraficaRiga = `${riga.cognome} ${riga.nome}`.trim()
  const idDichiarato = abbinaNomeDichiarato(indice, dichiarato, riga.tipologia)
  if (idDichiarato && idDichiarato === daAnagrafica.artista_id) {
    return { ...daAnagrafica, da_verificare: false, nota_verifica: null }
  }
  if (idDichiarato) {
    return {
      artista_id: idDichiarato,
      metodo: 'nome_dichiarato',
      da_verificare: true,
      nota_verifica: `Nel ruolo: «${dichiarato}»; anagrafica della riga: ${anagraficaRiga}. Attribuito a ${descriviArtista(indice, idDichiarato)}.`,
    }
  }
  return {
    ...daAnagrafica,
    da_verificare: true,
    nota_verifica: `Nel ruolo: «${dichiarato}», non trovato in anagrafica; anagrafica della riga: ${anagraficaRiga}.`,
  }
}

export function verificaIntestazioni(headers: string[]): string | null {
  const mancanti = MUSICA_COLONNE_OBBLIGATORIE.filter(colonna => !headers.includes(colonna))
  if (mancanti.length === 0) return null
  return `Colonne mancanti nel file: ${mancanti.join(', ')}`
}

export function elaboraFileMusica(
  rows: Record<string, string>[],
  artisti: ArtistaCatalogo[]
): MusicaImportRisultato {
  const indice = indicizzaArtisti(artisti)
  const brani = new Map<string, BranoMusica>()
  const scartate: RigaScartata[] = []
  const nonTrovati = new Map<string, ArtistaNonTrovato>()
  let duplicate = 0

  rows.forEach((row, index) => {
    const riga = index + 1
    const titolo = pulisci(row[MUSICA_COLONNE.titolo])
    if (!titolo) {
      scartate.push({ riga, motivo: 'Titolo del brano assente' })
      return
    }
    const cognome = pulisci(row[MUSICA_COLONNE.cognome]) ?? ''
    const nome = pulisci(row[MUSICA_COLONNE.nome]) ?? ''
    if (!cognome && !nome) {
      scartate.push({ riga, motivo: 'Avente diritto assente (cognome e nome vuoti)' })
      return
    }

    const isrc = normalizzaIsrc(row[MUSICA_COLONNE.isrc])
    const album = pulisci(row[MUSICA_COLONNE.album])
    const artistaPrincipale = pulisci(row[MUSICA_COLONNE.artistaPrincipale])
    const chiave = chiaveBrano({ isrc, titolo, artista_principale: artistaPrincipale, album })

    let brano = brani.get(chiave)
    if (!brano) {
      const annoTesto = pulisci(row[MUSICA_COLONNE.anno])
      brano = {
        chiave,
        isrc,
        titolo,
        album,
        album_altri: [],
        artista_principale: artistaPrincipale,
        etichetta: pulisci(row[MUSICA_COLONNE.etichetta]),
        anno_pubblicazione: annoPubblicazione(annoTesto),
        anno_pubblicazione_testo: annoTesto,
        paese_pubblicazione: pulisci(row[MUSICA_COLONNE.paese]),
        durata_secondi: durataInSecondi(row[MUSICA_COLONNE.durata]),
        partecipazioni: [],
      }
      brani.set(chiave, brano)
    } else {
      if (album && album !== brano.album && !brano.album_altri.includes(album)) brano.album_altri.push(album)
      brano.durata_secondi ??= durataInSecondi(row[MUSICA_COLONNE.durata])
      brano.etichetta ??= pulisci(row[MUSICA_COLONNE.etichetta])
      brano.artista_principale ??= artistaPrincipale
    }

    const pseudonimo = pulisci(row[MUSICA_COLONNE.pseudonimo])
    const codiceFiscale = compattaCodiceFiscale(row[MUSICA_COLONNE.codiceFiscale])
    const idMandante = pulisci(row[MUSICA_COLONNE.idMandante])
    const { ruolo, nome: nomeDichiarato } = ruoloDaRiga(row)
    const tipologia = (row[MUSICA_COLONNE.tipologia] ?? '').trim().toUpperCase() || null
    const match = risolviAventeDiritto(indice, {
      cognome,
      nome,
      pseudonimo,
      codice_fiscale: codiceFiscale,
      tipologia,
      nome_dichiarato: nomeDichiarato,
    })

    const chiavePersona = match.artista_id ?? `file:${codiceFiscale ?? chiaveNome(`${cognome}${nome}`)}`
    const giaPresente = brano.partecipazioni.some(
      p => (p.artista_id ?? `file:${p.codice_fiscale_file ?? chiaveNome(`${p.cognome_file}${p.nome_file}`)}`) === chiavePersona
        && p.ruolo === ruolo
    )
    if (giaPresente) {
      duplicate += 1
      return
    }

    brano.partecipazioni.push({
      artista_id: match.artista_id,
      metodo: match.metodo,
      ruolo,
      nome_dichiarato: nomeDichiarato,
      cognome_file: cognome,
      nome_file: nome,
      pseudonimo_file: pseudonimo,
      codice_fiscale_file: codiceFiscale,
      id_mandante_file: idMandante,
      riga,
      da_verificare: match.da_verificare,
      nota_verifica: match.nota_verifica,
    })

    if (!match.artista_id) {
      const key = codiceFiscale ?? chiaveNome(`${cognome}${nome}`)
      const entry = nonTrovati.get(key) ?? {
        cognome,
        nome,
        pseudonimo,
        codice_fiscale: codiceFiscale,
        id_mandante: idMandante,
        righe: 0,
      }
      entry.righe += 1
      nonTrovati.set(key, entry)
    }
  })

  const elenco = Array.from(brani.values())
  const partecipazioni = elenco.flatMap(b => b.partecipazioni)
  const perMetodo: Record<MetodoAbbinamento, number> = { codice_fiscale: 0, nome: 0, pseudonimo: 0, nome_dichiarato: 0, non_trovato: 0, manuale: 0 }
  const perRuolo: Record<RuoloMusica, number> = { aie_primario: 0, aie_comprimario: 0, produttore: 0, aie_non_indicato: 0 }
  for (const p of partecipazioni) {
    perMetodo[p.metodo] += 1
    perRuolo[p.ruolo] += 1
  }

  return {
    brani: elenco,
    scartate,
    non_trovati: Array.from(nonTrovati.values()).sort((a, b) => b.righe - a.righe),
    riepilogo: {
      righe_file: rows.length,
      righe_scartate: scartate.length,
      righe_duplicate: duplicate,
      brani: elenco.length,
      brani_con_isrc: elenco.filter(b => b.isrc).length,
      partecipazioni: partecipazioni.length,
      partecipazioni_abbinate: partecipazioni.filter(p => p.artista_id).length,
      artisti_abbinati: new Set(partecipazioni.map(p => p.artista_id).filter(Boolean)).size,
      per_metodo: perMetodo,
      per_ruolo: perRuolo,
      da_verificare: partecipazioni.filter(p => p.da_verificare).length,
    },
  }
}

/** Blocchi da inviare all'RPC di import (limite payload). */
export function blocchiBrani(brani: BranoMusica[], dimensione = 500): BranoMusica[][] {
  const blocchi: BranoMusica[][] = []
  for (let i = 0; i < brani.length; i += dimensione) blocchi.push(brani.slice(i, i + dimensione))
  return blocchi
}
