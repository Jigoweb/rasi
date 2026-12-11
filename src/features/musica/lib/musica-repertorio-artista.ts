/**
 * Import del repertorio musicale di un singolo artista dalla sua scheda.
 *
 * L'avente diritto è l'artista della scheda: il file contiene solo i dati dei
 * brani e il ruolo (Primario / Comprimario / Produttore). Niente codice
 * fiscale, ID mandante o anagrafica da abbinare.
 */
import {
  annoPubblicazione,
  chiaveBrano,
  durataInSecondi,
  normalizzaIsrc,
  normalizzaTesto,
  pulisci,
  type BranoMusica,
  type MusicaImportRisultato,
  type RigaScartata,
  type RuoloMusica,
} from '@/features/musica/lib/musica-import'

export const REPERTORIO_COLONNE = {
  titolo: 'Titolo brano',
  album: 'Album',
  artistaPrincipale: 'Artista principale',
  isrc: 'ISRC',
  durata: 'Durata (mm:ss)',
  etichetta: 'Etichetta',
  anno: 'Anno di pubblicazione',
  paese: 'Paese di pubblicazione',
  ruolo: 'Ruolo (Primario/Comprimario/Produttore)',
} as const

export const REPERTORIO_INTESTAZIONI = Object.values(REPERTORIO_COLONNE)

export type ArtistaRepertorio = {
  id: string
  nome: string | null
  cognome: string | null
  nome_arte: string | null
  codice_fiscale: string | null
  tipologia: string | null
}

function csvCella(value: string): string {
  return /[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Template CSV (separatore «;», per Excel italiano) con una riga di esempio. */
export function templateRepertorioCsv(artista: Pick<ArtistaRepertorio, 'nome' | 'cognome' | 'nome_arte' | 'tipologia'>): string {
  const nomeArtista = artista.nome_arte || [artista.nome, artista.cognome].filter(Boolean).join(' ')
  const esempio = [
    'Titolo del brano',
    'Titolo album',
    nomeArtista,
    'ITABC2400001',
    '03:45',
    'Etichetta',
    '2024',
    'Italia',
    artista.tipologia === 'PRODUTTORE' ? 'Produttore' : 'Primario',
  ]
  return `﻿${[REPERTORIO_INTESTAZIONI, esempio].map(r => r.map(csvCella).join(';')).join('\r\n')}\r\n`
}

export function verificaIntestazioniRepertorio(headers: string[]): string | null {
  const presenti = new Set(headers.map(h => normalizzaTesto(h)))
  if (!presenti.has(normalizzaTesto(REPERTORIO_COLONNE.titolo))) {
    return `Colonna «${REPERTORIO_COLONNE.titolo}» mancante: usa il template scaricabile dalla scheda artista.`
  }
  return null
}

/** Ruolo dalla cella; vuota → in base alla tipologia dell'artista. null = valore non riconosciuto. */
export function ruoloRepertorio(value: string | null | undefined, tipologia: string | null): RuoloMusica | null {
  const testo = normalizzaTesto(value)
  if (!testo) return tipologia === 'PRODUTTORE' ? 'produttore' : 'aie_non_indicato'
  if (testo.startsWith('prim') || testo === 'aie primario') return 'aie_primario'
  if (testo.startsWith('comp') || testo === 'aie comprimario') return 'aie_comprimario'
  if (testo.startsWith('prod')) return 'produttore'
  if (testo === 'aie') return 'aie_non_indicato'
  return null
}

/** Legge le righe accettando intestazioni con maiuscole/accenti diversi da quelle del template. */
function valore(row: Record<string, string>, colonna: string): string | undefined {
  if (colonna in row) return row[colonna]
  const chiave = normalizzaTesto(colonna)
  const trovata = Object.keys(row).find(k => normalizzaTesto(k) === chiave)
  return trovata ? row[trovata] : undefined
}

export function elaboraRepertorioArtista(
  rows: Record<string, string>[],
  artista: ArtistaRepertorio
): MusicaImportRisultato {
  const brani = new Map<string, BranoMusica>()
  const scartate: RigaScartata[] = []
  let duplicate = 0

  rows.forEach((row, index) => {
    const riga = index + 1
    const titolo = pulisci(valore(row, REPERTORIO_COLONNE.titolo))
    if (!titolo) {
      scartate.push({ riga, motivo: 'Titolo del brano assente' })
      return
    }
    const ruolo = ruoloRepertorio(valore(row, REPERTORIO_COLONNE.ruolo), artista.tipologia)
    if (!ruolo) {
      scartate.push({ riga, motivo: `Ruolo non riconosciuto: «${valore(row, REPERTORIO_COLONNE.ruolo)}»` })
      return
    }
    const isrcTesto = pulisci(valore(row, REPERTORIO_COLONNE.isrc))
    const isrc = normalizzaIsrc(isrcTesto)
    if (isrcTesto && !isrc) {
      scartate.push({ riga, motivo: `ISRC non valido: «${isrcTesto}»` })
      return
    }
    const album = pulisci(valore(row, REPERTORIO_COLONNE.album))
    const artistaPrincipale = pulisci(valore(row, REPERTORIO_COLONNE.artistaPrincipale))
    const chiave = chiaveBrano({ isrc, titolo, artista_principale: artistaPrincipale, album })

    let brano = brani.get(chiave)
    if (!brano) {
      const annoTesto = pulisci(valore(row, REPERTORIO_COLONNE.anno))
      brano = {
        chiave,
        isrc,
        titolo,
        album,
        album_altri: [],
        artista_principale: artistaPrincipale,
        etichetta: pulisci(valore(row, REPERTORIO_COLONNE.etichetta)),
        anno_pubblicazione: annoPubblicazione(annoTesto),
        anno_pubblicazione_testo: annoTesto,
        paese_pubblicazione: pulisci(valore(row, REPERTORIO_COLONNE.paese)),
        durata_secondi: durataInSecondi(valore(row, REPERTORIO_COLONNE.durata)),
        partecipazioni: [],
      }
      brani.set(chiave, brano)
    } else if (album && album !== brano.album && !brano.album_altri.includes(album)) {
      brano.album_altri.push(album)
    }

    if (brano.partecipazioni.some(p => p.ruolo === ruolo)) {
      duplicate += 1
      return
    }
    brano.partecipazioni.push({
      artista_id: artista.id,
      metodo: 'manuale',
      ruolo,
      nome_dichiarato: artistaPrincipale,
      cognome_file: artista.cognome ?? '',
      nome_file: artista.nome ?? '',
      pseudonimo_file: artista.nome_arte,
      codice_fiscale_file: artista.codice_fiscale,
      id_mandante_file: null,
      riga,
      da_verificare: false,
      nota_verifica: null,
    })
  })

  const elenco = Array.from(brani.values())
  const partecipazioni = elenco.flatMap(b => b.partecipazioni)
  const perRuolo: Record<RuoloMusica, number> = { aie_primario: 0, aie_comprimario: 0, produttore: 0, aie_non_indicato: 0 }
  for (const p of partecipazioni) perRuolo[p.ruolo] += 1

  return {
    brani: elenco,
    scartate,
    non_trovati: [],
    riepilogo: {
      righe_file: rows.length,
      righe_scartate: scartate.length,
      righe_duplicate: duplicate,
      brani: elenco.length,
      brani_con_isrc: elenco.filter(b => b.isrc).length,
      partecipazioni: partecipazioni.length,
      partecipazioni_abbinate: partecipazioni.length,
      artisti_abbinati: partecipazioni.length > 0 ? 1 : 0,
      per_metodo: { codice_fiscale: 0, nome: 0, pseudonimo: 0, nome_dichiarato: 0, non_trovato: 0, manuale: partecipazioni.length },
      per_ruolo: perRuolo,
      da_verificare: 0,
    },
  }
}
