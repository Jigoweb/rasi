/**
 * Messaggi di errore del caricamento programmazioni, in italiano e comprensibili
 * per l'operatore. Include il testo registrato sul job (riga, campo, valore).
 */
export function formatUploadJobError(raw: string | null | undefined): string {
  const message = (raw ?? '').trim()
  if (!message) return 'Caricamento non riuscito. Riprova il caricamento o verifica il file.'

  const dateMatch = message.match(/invalid input syntax for type date:\s*"([^"]*)"/i)
  if (dateMatch) {
    return `Caricamento non riuscito: data non valida «${dateMatch[1]}». Controlla le colonne data_inizio, data_fine e data_trasmissione e usa GG/MM/AAAA oppure AAAA-MM-GG.`
  }

  if (/invalid input syntax for type/i.test(message)) {
    return `Caricamento non riuscito: un valore del file non è nel formato atteso. Dettaglio: ${message}`
  }

  if (/^insert chunk \d+:/i.test(message)) {
    return `Caricamento non riuscito durante l'inserimento dei dati. ${message.replace(/^insert chunk (\d+):\s*/i, 'Blocco $1: ')}`
  }

  return message
}
