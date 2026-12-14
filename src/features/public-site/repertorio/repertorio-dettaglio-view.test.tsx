import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import { RepertorioDettaglioView } from './repertorio-dettaglio-view'
import type { RepertorioDettaglio } from './repertorio-video'

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}))

const dettaglio: RepertorioDettaglio = {
  titolo: '13 HOURS',
  titolo_originale: '13 Hours',
  altri_titoli: ['Tredici ore'],
  tipo: 'serie_tv',
  anno: 2016,
  anno_fine: 2018,
  regia: 'MICHAEL BAY',
  paesi: ['ITA', 'USA'],
  artisti: [{ nome: 'ROSSI MARIO', ruolo: 'Primario', personaggio: 'Jack' }],
  episodi: [{
    numero_stagione: 1,
    numero_episodio: 2,
    titolo: 'Il secondo',
    titolo_originale: 'The second',
    descrizione: 'Una trama pubblica',
    durata_minuti: 44,
  }],
}

describe('scheda repertorio video', () => {
  it('mostra i campi descrittivi e non le etichette interne', () => {
    render(<RepertorioDettaglioView dettaglio={dettaglio} />)

    expect(screen.getByRole('heading', { level: 1, name: '13 HOURS' })).toBeInTheDocument()
    expect(screen.getByText('13 Hours')).toBeInTheDocument()
    expect(screen.getByText('MICHAEL BAY')).toBeInTheDocument()
    expect(screen.getByText('Italia, Stati Uniti d\'America')).toBeInTheDocument()
    expect(screen.getByText('2016–2018')).toBeInTheDocument()
    expect(screen.getByText(/ROSSI MARIO/)).toBeInTheDocument()
    expect(screen.getByText(/Una trama pubblica/)).toBeInTheDocument()
    expect(screen.getByText(/44 min/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Torna all'elenco/ })).toHaveAttribute(
      'href',
      '/utilizzatori/elenco-opere-video-interpretate',
    )

    const testo = document.body.textContent ?? ''
    expect(testo).not.toMatch(/codice fiscale|note interne|stato di validazione|cast esterno|partita iva|iban/i)
  })
})
