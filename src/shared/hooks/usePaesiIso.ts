import paesiJson from '../../../public/codici-paesi-iso3166-alpha3.json'
import type { CountryOption } from '@/shared/components/ui/country-multi-select'

const PAESI_ISO: CountryOption[] = Array.isArray(paesiJson?.paesi) ? paesiJson.paesi : []

/**
 * Lista ufficiale dei paesi (ISO 3166-1 alpha-3) da
 * public/codici-paesi-iso3166-alpha3.json (127 voci, inclusa nel bundle).
 */
export function usePaesiIso(): CountryOption[] {
  return PAESI_ISO
}
