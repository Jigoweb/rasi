import paesiCatalog from '../../../../public/codici-paesi-iso3166-alpha3.json'
import { normalizeCodicePaese } from '@/shared/lib/paesi'

const ALPHA3 = /^[A-Z]{3}$/

const NOMI_PER_CODICE = new Map(paesiCatalog.paesi.map((paese) => [paese.codice, paese.nome]))

/** Stessa lista ISO alpha-3 del selettore paesi degli artisti. */
export const PAESI_PRODUZIONE = paesiCatalog.paesi

/**
 * Valore da scrivere su opere.paese_produzione.
 * La lista ufficiale (commit dei codici paese) è già ISO 3166-1 alpha-3;
 * un alpha-2 noto (IT, US, FR, …) viene convertito con la stessa mappa
 * degli artisti prima del CHECK ^[A-Z]{3}$.
 * Vuoto → null. Un codice che non diventa alpha-3 viene rifiutato.
 */
export function paeseProduzionePerSalvataggio(value: string | null | undefined): string | null {
  if (value == null) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const codice = normalizeCodicePaese(trimmed)
  if (!ALPHA3.test(codice)) {
    throw new Error('paese_produzione_non_valido')
  }
  return codice
}

/**
 * Etichetta in scheda: «Italia (ITA)».
 * Stringa vuota se assente: la UI mostra «Non presente».
 */
export function etichettaPaeseProduzione(value: string | null | undefined): string {
  if (value == null || !value.trim()) return ''
  const codice = normalizeCodicePaese(value.trim())
  const nome = NOMI_PER_CODICE.get(codice)
  if (!nome || nome === codice) return codice
  return `${nome} (${codice})`
}
