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
}

export type MetodoAbbinamento = 'codice_fiscale' | 'nome' | 'pseudonimo' | 'non_trovato'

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
  perCf: Map<string, string>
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
  const perCf = new Map<string, string>()
  const perNome = new Map<string, string[]>()
  const perPseudonimo = new Map<string, string[]>()
  for (const artista of artisti) {
    const cf = compattaCodiceFiscale(artista.codice_fiscale)
    if (cf && !perCf.has(cf)) perCf.set(cf, artista.id)
    aggiungi(perNome, chiaveNome(`${artista.cognome ?? ''}${artista.nome ?? ''}`), artista.id)
    aggiungi(perPseudonimo, chiaveNome(artista.nome_arte), artista.id)
  }
  return { perCf, perNome, perPseudonimo }
}

/** CF, poi cognome + nome (solo se univoco), poi pseudonimo (solo se univoco). */
export function abbinaArtista(
  indice: IndiceArtisti,
  riga: { cognome: string; nome: string; pseudonimo: string | null; codice_fiscale: string | null }
): { artista_id: string | null; metodo: MetodoAbbinamento } {
  if (riga.codice_fiscale) {
    const id = indice.perCf.get(riga.codice_fiscale)
    if (id) return { artista_id: id, metodo: 'codice_fiscale' }
  }
  const perNome = indice.perNome.get(chiaveNome(`${riga.cognome}${riga.nome}`))
  if (perNome?.length === 1) return { artista_id: perNome[0], metodo: 'nome' }
  if (riga.pseudonimo) {
    const perPseudo = indice.perPseudonimo.get(chiaveNome(riga.pseudonimo))
    if (perPseudo?.length === 1) return { artista_id: perPseudo[0], metodo: 'pseudonimo' }
  }
  return { artista_id: null, metodo: 'non_trovato' }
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
    const match = abbinaArtista(indice, { cognome, nome, pseudonimo, codice_fiscale: codiceFiscale })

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
  const perMetodo: Record<MetodoAbbinamento, number> = { codice_fiscale: 0, nome: 0, pseudonimo: 0, non_trovato: 0 }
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
    },
  }
}

/** Blocchi da inviare all'RPC di import (limite payload). */
export function blocchiBrani(brani: BranoMusica[], dimensione = 500): BranoMusica[][] {
  const blocchi: BranoMusica[][] = []
  for (let i = 0; i < brani.length; i += dimensione) blocchi.push(brani.slice(i, i + dimensione))
  return blocchi
}
