// Jest globals — project uses Jest, not Vitest as plan suggested
import { applyTransform, isKnownTransform, TRANSFORMS, TRANSFORM_LABELS, transformsForField, suggestDateTransform, isDateTargetField, parseIsoLikeDate, parseTimeValue, repairMojibake, rescueDateTimeTransform, normalizeImportDate } from './transforms'

describe('hhmmss_to_minutes', () => {
  it('converts HH:MM:SS to minutes (rounded)', () => {
    expect(applyTransform('hhmmss_to_minutes', '02:52:16')).toBe(172)
    expect(applyTransform('hhmmss_to_minutes', '00:21:56')).toBe(22)
    expect(applyTransform('hhmmss_to_minutes', '01:04:51')).toBe(65)
  })
  it('returns null for invalid input', () => {
    expect(applyTransform('hhmmss_to_minutes', 'invalid')).toBeNull()
    expect(applyTransform('hhmmss_to_minutes', null)).toBeNull()
    expect(applyTransform('hhmmss_to_minutes', '')).toBeNull()
  })
})

describe('seconds_to_minutes', () => {
  it('converts integer seconds to minutes (rounded)', () => {
    expect(applyTransform('seconds_to_minutes', 5670)).toBe(95)
    expect(applyTransform('seconds_to_minutes', '6480')).toBe(108)
    expect(applyTransform('seconds_to_minutes', 2400)).toBe(40)
  })
  it('returns null for non-numeric', () => {
    expect(applyTransform('seconds_to_minutes', 'foo')).toBeNull()
  })
})

describe('fractional_hours_to_minutes', () => {
  it('LA7 case: 0.454h → 27 min', () => {
    expect(applyTransform('fractional_hours_to_minutes', 0.454)).toBe(27)
  })
})

describe('fractional_day_to_minutes', () => {
  it('CHILI TVOD case: 0.0743 → 107 min', () => {
    expect(applyTransform('fractional_day_to_minutes', 0.07430555555555556)).toBe(107)
  })
})

describe('milliseconds_to_minutes', () => {
  it('Apple TVOD case: 6014000 ms → 100 min', () => {
    expect(applyTransform('milliseconds_to_minutes', 6014000)).toBe(100)
  })
})

describe('iso8601_duration_to_minutes', () => {
  it('PT0H22M0S → 22', () => {
    expect(applyTransform('iso8601_duration_to_minutes', 'PT0H22M0S')).toBe(22)
  })
  it('PT1H30M → 90', () => {
    expect(applyTransform('iso8601_duration_to_minutes', 'PT1H30M')).toBe(90)
  })
})

describe('decimal_minutes_to_int', () => {
  it('Viacom case: 21.683 → 22', () => {
    expect(applyTransform('decimal_minutes_to_int', 21.683333333333334)).toBe(22)
  })
  it('Netflix case: 89.3 → 89', () => {
    expect(applyTransform('decimal_minutes_to_int', '89.3')).toBe(89)
  })
})

describe('rti_apostrophe_minutes', () => {
  it("strips trailing apostrophe: 128' → 128", () => {
    expect(applyTransform('rti_apostrophe_minutes', "128'")).toBe(128)
  })
})

describe('netflix_episode_nbr', () => {
  it("'--' → null", () => {
    expect(applyTransform('netflix_episode_nbr', '--')).toBeNull()
  })
  it('number string → int', () => {
    expect(applyTransform('netflix_episode_nbr', '5')).toBe(5)
  })
})

describe('us_date_to_iso', () => {
  it('MM/DD/YYYY → YYYY-MM-DD', () => {
    expect(applyTransform('us_date_to_iso', '12/31/2024')).toBe('2024-12-31')
  })
})

describe('yyyymmdd_int_to_iso', () => {
  it('20231231 → 2023-12-31', () => {
    expect(applyTransform('yyyymmdd_int_to_iso', 20231231)).toBe('2023-12-31')
  })
})

describe('isKnownTransform', () => {
  it('true per nomi noti, false altrimenti', () => {
    expect(isKnownTransform('us_date_to_iso')).toBe(true)
    expect(isKnownTransform('bogus')).toBe(false)
    expect(isKnownTransform(null)).toBe(false)
    expect(isKnownTransform(undefined)).toBe(false)
  })
})

describe('TRANSFORMS registry', () => {
  it('contains all named transforms', () => {
    // Every key in TRANSFORMS must be a callable function (catches accidental deletions)
    for (const [, fn] of Object.entries(TRANSFORMS)) {
      expect(typeof fn).toBe('function')
    }

    // Explicitly assert both pre-existing and new date-transform keys are present
    const requiredKeys = [
      // pre-existing
      'us_date_to_iso',
      'yyyymmdd_int_to_iso',
      // new (Task 1)
      'eu_date_to_iso',
      'iso_date',
      'eu_date_short',
      'us_date_short',
      'excel_serial_to_iso',
    ]
    for (const name of requiredKeys) {
      expect(TRANSFORMS).toHaveProperty(name)
      expect(typeof TRANSFORMS[name as keyof typeof TRANSFORMS]).toBe('function')
    }
  })

  it('applyTransform returns the value when transform name is null', () => {
    expect(applyTransform(null, 'foo')).toBe('foo')
  })

  it('applyTransform throws for unknown transform', () => {
    expect(() => applyTransform('unknown_xyz' as any, 1)).toThrow(/unknown/i)
  })
})

describe('mojibake_repair', () => {
  it('repairs cp1252-as-utf8 mojibake (Italian è/é/ì)', () => {
    expect(applyTransform('mojibake_repair', 'BaarÃ¬a')).toBe('Baarìa')
    expect(applyTransform('mojibake_repair', "Une robe d'Ã©tÃ©")).toBe("Une robe d'été")
    expect(applyTransform('mojibake_repair', 'La scuola Ã¨ finita')).toBe('La scuola è finita')
  })
  it('repairs em/en-dash mojibake', () => {
    expect(applyTransform('mojibake_repair', 'Maze Runner â€" La rivelazione'))
      .toBe('Maze Runner – La rivelazione')
  })
  it('leaves clean strings untouched', () => {
    expect(applyTransform('mojibake_repair', 'Baarìa')).toBe('Baarìa')
    expect(applyTransform('mojibake_repair', 'House Of The Dragon')).toBe('House Of The Dragon')
  })
  it('repairs Latin Extended-A letters (ō, ł, ž, ş) and latin1 C1 variants', () => {
    // «Yasujirō Ozu» dal file PLEX AVOD: ō = c5 8d, il secondo byte è un controllo
    expect(applyTransform('mojibake_repair', 'Yasujir\u00c5\u008d Ozu')).toBe('Yasujirō Ozu')
    expect(applyTransform('mojibake_repair', 'Kie\u00c5\u203aÅ\u203aowski')).toBe('Kieśśowski')
    expect(applyTransform('mojibake_repair', 'Ã\u0081rpÃ¡d MiklÃ³s')).toBe('Árpád Miklós')
    expect(applyTransform('mojibake_repair', 'Ã\u0085ke \u00c5\u0081Ã³d\u00c5\u00ba')).toBe('Åke Łódź')
    expect(applyTransform('mojibake_repair', 'Ã…ke \u00c5\u201aÃ³d\u00c5\u00ba')).toBe('Åke łódź')
    expect(applyTransform('mojibake_repair', 'Ba\u00c5\u0178ak')).toBe('Başak')
    expect(applyTransform('mojibake_repair', 'Ä\u008cesk\u00c3\u00bd')).toBe('Český')
  })
  it('leaves real Å/Ä text alone', () => {
    expect(applyTransform('mojibake_repair', 'Åsa Ärger')).toBe('Åsa Ärger')
  })
  it('leaves Ã not followed by mojibake bigram alone', () => {
    expect(applyTransform('mojibake_repair', 'BÃCH (Vietnamese surname)'))
      .toBe('BÃCH (Vietnamese surname)')
  })
  it('handles null/empty/non-string', () => {
    expect(applyTransform('mojibake_repair', null)).toBe(null)
    expect(applyTransform('mojibake_repair', undefined)).toBe(undefined)
    expect(applyTransform('mojibake_repair', '')).toBe('')
    expect(applyTransform('mojibake_repair', 123)).toBe(123)
  })
})

describe('nbsp_to_space', () => {
  it('replaces NBSP with regular space', () => {
    expect(applyTransform('nbsp_to_space', 'foo\xa0bar')).toBe('foo bar')
    expect(applyTransform('nbsp_to_space', 'a\xa0\xa0b')).toBe('a  b')
  })
  it('passes plain strings through', () => {
    expect(applyTransform('nbsp_to_space', 'foo bar')).toBe('foo bar')
  })
  it('handles null/empty/non-string', () => {
    expect(applyTransform('nbsp_to_space', null)).toBe(null)
    expect(applyTransform('nbsp_to_space', undefined)).toBe(undefined)
    expect(applyTransform('nbsp_to_space', '')).toBe('')
    expect(applyTransform('nbsp_to_space', 123)).toBe(123)
  })
})

describe('year_range_parse', () => {
  it('extracts range bounds via parseYearValue', () => {
    expect(applyTransform('year_range_parse', '2021-2024')).toBe(2021)
  })
})

describe('year_range_first', () => {
  it('extracts first year from range', () => {
    expect(applyTransform('year_range_first', '1976-1980')).toBe(1976)
    expect(applyTransform('year_range_first', '2010 - 2015')).toBe(2010)
  })
  it('passes single year through as number', () => {
    expect(applyTransform('year_range_first', '2024')).toBe(2024)
    expect(applyTransform('year_range_first', 2024)).toBe(2024)
  })
  it('returns null for unparseable / placeholder', () => {
    expect(applyTransform('year_range_first', 'nan')).toBe(null)
    expect(applyTransform('year_range_first', '')).toBe(null)
    expect(applyTransform('year_range_first', null)).toBe(null)
    expect(applyTransform('year_range_first', undefined)).toBe(null)
  })
})

describe('date transforms', () => {
  it('eu_date_to_iso: DD/MM/YYYY → YYYY-MM-DD', () => {
    expect(applyTransform('eu_date_to_iso', '31/12/2025')).toBe('2025-12-31')
    expect(applyTransform('eu_date_to_iso', '5/3/2025')).toBe('2025-03-05')
    expect(applyTransform('eu_date_to_iso', '31-12-2025')).toBe('2025-12-31')
    expect(applyTransform('eu_date_to_iso', '12/31/2025')).toBe('2025-31-12') // input EU letterale: nessuna validazione semantica qui
    expect(applyTransform('eu_date_to_iso', 'boh')).toBe(null)
    expect(applyTransform('eu_date_to_iso', '')).toBe(null)
  })

  it('iso_date: passthrough/normalizzazione', () => {
    expect(applyTransform('iso_date', '2025-12-31')).toBe('2025-12-31')
    expect(applyTransform('iso_date', '2025/12/31')).toBe('2025-12-31')
    expect(applyTransform('iso_date', '2025-1-3')).toBe(null) // richiede 2 cifre
    expect(applyTransform('iso_date', 'x')).toBe(null)
  })

  it('eu_date_short: anno 2 cifre con cutoff 50', () => {
    expect(applyTransform('eu_date_short', '31/12/25')).toBe('2025-12-31')
    expect(applyTransform('eu_date_short', '01/06/49')).toBe('2049-06-01')
    expect(applyTransform('eu_date_short', '01/06/51')).toBe('1951-06-01')
    expect(applyTransform('eu_date_short', 'no')).toBe(null)
  })

  it('us_date_short: MM/DD/YY con cutoff 50', () => {
    expect(applyTransform('us_date_short', '12/31/25')).toBe('2025-12-31')
    expect(applyTransform('us_date_short', '06/01/51')).toBe('1951-06-01')
    expect(applyTransform('us_date_short', 'no')).toBe(null)
  })

  it('excel_serial_to_iso: seriale Excel (base 1899-12-30)', () => {
    expect(applyTransform('excel_serial_to_iso', 44197)).toBe('2021-01-01')
    expect(applyTransform('excel_serial_to_iso', '44197')).toBe('2021-01-01')
    expect(applyTransform('excel_serial_to_iso', 0)).toBe(null)
    expect(applyTransform('excel_serial_to_iso', 'x')).toBe(null)
  })

  it('returns null for null/undefined on all 5 new date transforms', () => {
    const newTransforms = [
      'eu_date_to_iso',
      'iso_date',
      'eu_date_short',
      'us_date_short',
      'excel_serial_to_iso',
    ] as const
    for (const name of newTransforms) {
      expect(applyTransform(name, null)).toBeNull()
      expect(applyTransform(name, undefined)).toBeNull()
    }
  })
})

describe('isDateTargetField', () => {
  it('riconosce i campi data', () => {
    expect(isDateTargetField('data_trasmissione')).toBe(true)
    expect(isDateTargetField('data_inizio')).toBe(true)
    expect(isDateTargetField('data_fine')).toBe(true)
    expect(isDateTargetField('titolo')).toBe(false)
    expect(isDateTargetField('')).toBe(false)
  })
})

describe('suggestDateTransform', () => {
  it('rileva US quando il 2º campo > 12', () => {
    expect(suggestDateTransform('12/31/2025')).toBe('us_date_to_iso')
  })
  it('rileva EU quando il 1º campo > 12', () => {
    expect(suggestDateTransform('31/12/2025')).toBe('eu_date_to_iso')
  })
  it('rileva ISO', () => {
    expect(suggestDateTransform('2025-12-31')).toBe('iso_date')
  })
  it('rileva seriale Excel', () => {
    expect(suggestDateTransform('45657')).toBe('excel_serial_to_iso')
  })
  it('ambiguo (entrambi <= 12) → null', () => {
    expect(suggestDateTransform('03/04/2025')).toBe(null)
  })
  it('vuoto/non data → null', () => {
    expect(suggestDateTransform('')).toBe(null)
    expect(suggestDateTransform('ciao')).toBe(null)
  })
  it('anno 2 cifre US → us_date_short', () => {
    expect(suggestDateTransform('12/31/25')).toBe('us_date_short')
  })
  it('anno 2 cifre EU → eu_date_short', () => {
    expect(suggestDateTransform('31/12/25')).toBe('eu_date_short')
  })
  it('anno 2 cifre ambiguo → null', () => {
    expect(suggestDateTransform('03/04/25')).toBe(null)
  })
})

describe('transform metadata', () => {
  it('TRANSFORM_LABELS copre ogni TransformName', () => {
    for (const name of Object.keys(TRANSFORMS)) {
      expect(TRANSFORM_LABELS[name as keyof typeof TRANSFORM_LABELS]).toBeTruthy()
    }
  })

  it('transformsForField: campi data → transform data', () => {
    const t = transformsForField('data_trasmissione')
    expect(t).toContain('us_date_to_iso')
    expect(t).toContain('eu_date_to_iso')
    expect(t).toContain('excel_serial_to_iso')
    expect(t).not.toContain('hhmmss_to_minutes')
  })

  it('transformsForField: durata → transform durata', () => {
    const t = transformsForField('durata_minuti')
    expect(t).toContain('hhmmss_to_minutes')
    expect(t).not.toContain('us_date_to_iso')
  })

  it('transformsForField: ora → excel_fraction_to_time', () => {
    expect(transformsForField('ora_inizio')).toContain('excel_fraction_to_time')
    expect(transformsForField('ora_fine')).toContain('excel_fraction_to_time')
  })

  it('transformsForField: campo senza transform dedicati → solo generici', () => {
    const t = transformsForField('titolo')
    expect(t).toContain('nbsp_to_space')
    expect(t).not.toContain('us_date_to_iso')
  })

  it('mojibake_repair non è nel menu: è automatica sui campi di testo', () => {
    for (const field of ['titolo', 'regia', 'data_trasmissione', 'durata_minuti']) {
      expect(transformsForField(field)).not.toContain('mojibake_repair')
    }
    // resta valida per i mapping già salvati
    expect(isKnownTransform('mojibake_repair')).toBe(true)
  })
})

describe('excel_fraction_to_time', () => {
  it('converts Excel day fraction to HH:MM:SS', () => {
    expect(applyTransform('excel_fraction_to_time', 0.25)).toBe('06:00:00')
    expect(applyTransform('excel_fraction_to_time', 0.004502314814814815)).toBe('00:06:29')
  })

  it('returns null for non-numeric', () => {
    expect(applyTransform('excel_fraction_to_time', 'foo')).toBeNull()
  })
})

describe('normalizeImportDate', () => {
  it('legge GG/MM/AAAA come data italiana, incluso 01/04/2024', () => {
    expect(normalizeImportDate('01/04/2024')).toBe('2024-04-01')
    expect(normalizeImportDate('01-04-2024')).toBe('2024-04-01')
  })

  it('accetta YYYY-MM-DD e i seriali Excel', () => {
    expect(normalizeImportDate('2024-04-01')).toBe('2024-04-01')
    expect(normalizeImportDate(45383)).toBe('2024-04-01')
    expect(normalizeImportDate('45383')).toBe('2024-04-01')
  })

  it('scarta valori testuali non validi come SALES_START_PERIOD', () => {
    expect(normalizeImportDate('SALES_START_PERIOD')).toBeNull()
    expect(normalizeImportDate('dic-24')).toBeNull()
  })
})

describe('date, orari e «à» finale (PLEX e Sky, novembre 2026)', () => {
  it('eu_date_to_iso accetta anche anno a due cifre, ISO e anno-mese', () => {
    expect(applyTransform('eu_date_to_iso', '01/12/24')).toBe('2024-12-01')
    expect(applyTransform('eu_date_to_iso', '2024-12-01')).toBe('2024-12-01')
    expect(applyTransform('eu_date_to_iso', '2024-12-01 19:30:00')).toBe('2024-12-01')
    expect(applyTransform('eu_date_to_iso', '2024-12')).toBe('2024-12-01')
    expect(applyTransform('eu_date_to_iso', 'dic-24')).toBeNull()
  })

  it('excel_fraction_to_time accetta l\'orario già formattato', () => {
    expect(applyTransform('excel_fraction_to_time', 0.25)).toBe('06:00:00')
    expect(applyTransform('excel_fraction_to_time', '20:30:00')).toBe('20:30:00')
    expect(applyTransform('excel_fraction_to_time', '8:30 PM')).toBe('20:30:00')
  })

  it('parseTimeValue riconosce i formati degli orari', () => {
    expect(parseTimeValue('06.30')).toBe('06:30:00')
    expect(parseTimeValue('12:15 AM')).toBe('00:15:00')
    expect(parseTimeValue('12:15 PM')).toBe('12:15:00')
    expect(parseTimeValue('2030')).toBe('20:30:00')
    expect(parseTimeValue('01/12/2024 19:30')).toBe('19:30:00')
    expect(parseTimeValue('2024-12-01T19:30:05')).toBe('19:30:05')
    expect(parseTimeValue('0.5')).toBe('12:00:00')
    expect(parseTimeValue('01.12.2024')).toBeNull()
    expect(parseTimeValue('19:75')).toBeNull()
    expect(parseTimeValue('sera')).toBeNull()
  })

  it('parseIsoLikeDate riconosce solo date non ambigue', () => {
    expect(parseIsoLikeDate('2024-12-01')).toBe('2024-12-01')
    expect(parseIsoLikeDate('2024/12/1')).toBe('2024-12-01')
    expect(parseIsoLikeDate('2024-12')).toBe('2024-12-01')
    expect(parseIsoLikeDate('01/12/2024')).toBeNull()
    expect(parseIsoLikeDate('2024-13-01')).toBeNull()
  })

  it('rescueDateTimeTransform usa il valore originale solo se è una data o un orario leggibile', () => {
    expect(rescueDateTimeTransform('data_trasmissione', null, '2024-12')).toBe('2024-12-01')
    expect(rescueDateTimeTransform('ora_inizio', null, '8:30 PM')).toBe('20:30:00')
    expect(rescueDateTimeTransform('data_trasmissione', null, 'dic-24')).toBeNull()
    expect(rescueDateTimeTransform('titolo', null, 'X')).toBeNull()
    expect(rescueDateTimeTransform('data_trasmissione', '2024-01-02', '2024-12')).toBe('2024-01-02')
  })

  it('ripara la «à» finale persa dopo il trim, senza toccare maiuscole e nomi stranieri', () => {
    expect(repairMojibake('I padroni della cittÃ')).toBe('I padroni della città')
    expect(repairMojibake("L'ultima volontÃ.")).toBe("L'ultima volontà.")
    expect(repairMojibake('Allegri becchini... arriva TrinitÃ (1972)')).toBe('Allegri becchini... arriva Trinità (1972)')
    expect(repairMojibake('BÃCH')).toBe('BÃCH')
    expect(repairMojibake('IRMÃ')).toBe('IRMÃ')
  })
})
