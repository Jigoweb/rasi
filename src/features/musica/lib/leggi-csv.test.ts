/**
 * @jest-environment node
 */
import { decodificaCsv, leggiCsvTesto } from './leggi-csv'

describe('leggi-csv', () => {
  it('decodifica UTF-8 con BOM e Windows-1252', () => {
    const utf8 = new TextEncoder().encode('﻿Titolo;Nome\nCittà;José')
    expect(decodificaCsv(utf8)).toBe('Titolo;Nome\nCittà;José')
    const cp1252 = new Uint8Array([0x43, 0x69, 0x74, 0x74, 0xe0]) // «Città» in Windows-1252
    expect(decodificaCsv(cp1252)).toBe('Città')
  })

  it('legge il CSV con il punto e virgola e le intestazioni', () => {
    const { headers, rows, errore } = leggiCsvTesto('Titolo Brano/Singolo;ISRC\n"Light; My Fire";n.p.\n\n')
    expect(errore).toBeNull()
    expect(headers).toEqual(['Titolo Brano/Singolo', 'ISRC'])
    expect(rows).toEqual([{ 'Titolo Brano/Singolo': 'Light; My Fire', ISRC: 'n.p.' }])
  })
})
