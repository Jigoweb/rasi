import { fireEvent, render, screen } from '@testing-library/react'
import { CountrySelect } from './country-select'

const options = [
  { codice: 'ITA', nome: 'Italia' },
  { codice: 'FRA', nome: 'Francia' },
  { codice: 'USA', nome: "Stati Uniti d'America" },
  { codice: 'JPN', nome: 'Giappone' },
]

describe('CountrySelect', () => {
  it('mostra il paese già salvato, anche se il valore è alpha-2', () => {
    render(<CountrySelect options={options} value="IT" onChange={jest.fn()} aria-label="Paese di produzione" />)
    expect(screen.getByRole('combobox', { name: 'Paese di produzione' })).toHaveTextContent('Italia (ITA)')
  })

  it('sceglie un solo paese alpha-3 e permette di toglierlo', () => {
    const onChange = jest.fn()
    render(<CountrySelect options={options} value="" onChange={onChange} aria-label="Paese di produzione" />)

    fireEvent.click(screen.getByRole('combobox', { name: 'Paese di produzione' }))
    fireEvent.click(screen.getByRole('option', { name: 'Italia (ITA)' }))
    expect(onChange).toHaveBeenLastCalledWith('ITA')

    render(<CountrySelect options={options} value="USA" onChange={onChange} aria-label="Paese di produzione" />)
    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi paese di produzione' }))
    expect(onChange).toHaveBeenLastCalledWith('')
  })
})
