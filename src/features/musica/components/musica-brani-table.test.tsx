import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MusicaBraniTable } from './musica-brani-table'
import { listBrani } from '@/features/musica/services/musica.service'

jest.mock('@/features/musica/services/musica.service', () => ({
  BRANI_PAGE_SIZE: 50,
  formatDurata: (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '—'),
  listBrani: jest.fn(),
}))

describe('MusicaBraniTable', () => {
  it('mostra brani, aventi diritto abbinati e non abbinati', async () => {
    ;(listBrani as jest.Mock).mockResolvedValue({
      count: 1,
      error: null,
      data: [{
        id: 'b1',
        isrc: 'FRZ018700890',
        titolo: 'Yeke Yeke',
        album: 'Akwaba Beach',
        album_altri: ['Best of'],
        artista_principale: 'Mory Kanté',
        etichetta: 'Barclay',
        anno_pubblicazione: 1987,
        paese_pubblicazione: 'Francia',
        durata_secondi: 210,
        pubblicato: false,
        lotto_id: 'l1',
        brani_partecipazioni: [
          { id: 'p1', ruolo: 'aie_primario', artista_id: 'a1', metodo_abbinamento: 'nome_dichiarato', cognome_file: 'KANTÉ', nome_file: 'MORY', da_verificare: true, nota_verifica: 'Nel ruolo: «Mory Kanté»', riga_file: 10, artisti: { id: 'a1', nome: 'Mory', cognome: 'Kanté', nome_arte: null } },
          { id: 'p2', ruolo: 'produttore', artista_id: null, metodo_abbinamento: 'non_trovato', cognome_file: 'VERBENI', nome_file: 'MAURIZIO', artisti: null },
        ],
      }],
    })

    render(<MusicaBraniTable lotti={[]} refreshKey={0} />)

    expect(await screen.findByText('Yeke Yeke')).toBeInTheDocument()
    expect(screen.getByText('Akwaba Beach')).toBeInTheDocument()
    expect(screen.getByText('+1')).toBeInTheDocument()
    expect(screen.getByText('Da verificare')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Kanté, Mory' }))
    expect(await screen.findByText('Repertorio di')).toBeInTheDocument()
    await waitFor(() => expect(listBrani).toHaveBeenLastCalledWith(expect.objectContaining({ artistaId: 'a1' })))
    expect(screen.getByText('VERBENI MAURIZIO (non abbinato)')).toBeInTheDocument()
    expect(screen.getByText('In revisione')).toBeInTheDocument()
    expect(screen.getByText('3:30')).toBeInTheDocument()
    expect(listBrani).toHaveBeenCalledWith({ ricerca: '', lottoId: undefined, artistaId: undefined, soloNonAbbinati: false, soloDaVerificare: false, page: 0 })
  })

  it('tronca brano, album e artista su una riga e mostra il testo completo al passaggio del mouse', async () => {
    const titolo = 'E l ultimo chiuda il microfono con un titolo che non deve invadere la colonna accanto'
    const album = 'Latte & i suoi derivati (Prima Compilation + Seconda Compilation)'
    const artista = 'Medina Burke/ NG La Banda'
    ;(listBrani as jest.Mock).mockResolvedValue({
      count: 1,
      error: null,
      data: [{
        id: 'b2',
        isrc: 'ITC940500349',
        titolo,
        album,
        album_altri: ['Joyas De La Música Cubana Volume 2'],
        artista_principale: artista,
        etichetta: null,
        anno_pubblicazione: 2003,
        paese_pubblicazione: null,
        durata_secondi: null,
        pubblicato: true,
        lotto_id: 'l1',
        brani_partecipazioni: [
          {
            id: 'p1',
            ruolo: 'aie_primario',
            artista_id: 'a1',
            metodo_abbinamento: 'nome',
            cognome_file: 'OLIVA',
            nome_file: 'CARLO',
            artisti: { id: 'a1', nome: 'Carlo', cognome: 'Oliva', nome_arte: null },
          },
          {
            id: 'p2',
            ruolo: 'produttore',
            artista_id: 'a2',
            metodo_abbinamento: 'nome',
            cognome_file: 'PRIOLI',
            nome_file: 'TOMMASO',
            artisti: { id: 'a2', nome: 'Tommaso', cognome: 'Prioli', nome_arte: null },
          },
        ],
      }],
    })

    render(<MusicaBraniTable lotti={[]} refreshKey={0} />)

    const titoloEl = await screen.findByText(titolo)
    expect(titoloEl).toHaveClass('truncate')
    expect(titoloEl).toHaveAttribute('title', titolo)

    const albumEl = screen.getByText(album)
    expect(albumEl).toHaveClass('truncate')
    expect(albumEl).toHaveAttribute('title', `${album}\nJoyas De La Música Cubana Volume 2`)

    const artistaEl = screen.getByText(artista)
    expect(artistaEl).toHaveClass('truncate')
    expect(artistaEl).toHaveAttribute('title', artista)

    expect(screen.getByText('+1')).toBeInTheDocument()
    expect(screen.getByText('+1')).not.toHaveClass('truncate')
    expect(titoloEl.closest('td')).toHaveClass('overflow-hidden', 'max-w-[260px]')
    expect(albumEl.closest('td')).toHaveClass('overflow-hidden', 'max-w-[220px]')
    expect(artistaEl.closest('td')).toHaveClass('overflow-hidden', 'max-w-[200px]')

    const diritto = screen.getByRole('button', { name: 'Oliva, Carlo' })
    expect(diritto).not.toHaveClass('truncate')
    expect(screen.getByRole('button', { name: 'Prioli, Tommaso' })).toBeInTheDocument()
  })
})
