# Tabella B — conteggi prima / dopo (dry-run) per campagna

Formato della tabella B di `/workspace/research/rasi-date-fix-2026-11-30/CHECKLIST-POST-FIX.md`: le prime 4 colonne sono identiche (stesse intestazioni e stesse righe). Le colonne a destra sono i valori reali letti in prod il 30/11/2026 tra le 9:20 e le 9:50 circa (ora di Roma), solo con SELECT.
- **Prima** = lo stato attuale in prod.
- **Dopo (dry-run)** = quello che ci sarà dopo la correzione, simulato con una SELECT. Nulla è stato scritto.

Dopo la correzione si rilancia `sql/99_verifica_post_fix_tabella_B.sql`, che restituisce le stesse colonne, e si confronta con la colonna «Dopo». Un solo controllo copre sia la checklist sia il piano.

| Campagna | Colonna | Righe attese | Controllo specifico | Righe oggi | Righe da correggere (dry-run / audit 27/11) | Invariate (giorno = mese) | Prima: min–max · mesi | Dopo (dry-run): min–max · mesi | Anno cambiato | data_inizio ≤ data_fine e stesso mese (dopo) | Individuazioni collegate / da riallineare | Esito |
|---|---|---:|---|---:|---:|---:|---|---|---:|---|---|---|
| Sky PrimaFila 2018 | data_trasmissione | 4.371 (dal file completo di RASI) | Prima ne mancavano 3.371. Compaiono giorni 13–31. | 1.000 | 891 / 891 | 109 | 01/01–02/10/2018 · 10 mesi, giorni 1–7 | 01/01–01/07/2018 · 7 mesi (solo con lo swap ponte) | 0 | n/a | 2 / 2 | ⚠️ Righe attese **non** raggiungibili con lo swap: servono il file completo e il ricaricamento. I giorni 13–31 compariranno solo dopo il ricaricamento. |
| DISNEY PLUS 2023 | data_inizio | 388.656 | data_inizio è il primo di ogni mese (1º gen–1º dic), non 1–12 gennaio. | 388.656 | 358.293 / 358.293 | 30.363 | 01/01–12/01/2023 · 1 mese | 01/01–01/12/2023 · 12 mesi, sempre giorno 1 | 0 | n/a (data_fine vuota) | 8.068 / 7.411 | ✅ coincide con l'audit |
| DISNEY PLUS 2024 a08a7766 | data_inizio | 210.904 | Come sopra. | 210.904 | 106.862 / 106.862 | 104.042 | 01/01–04/01/2024 · 1 mese | 01/01–01/04/2024 · 2 mesi (Q1, Q2), giorno 1 | 0 | n/a (data_fine vuota) | 6.730 / 3.391 | ✅ coincide con l'audit |
| DISNEY PLUS 2024 f406204b | data_inizio | 225.282 | Come sopra. | 225.282 | 225.282 / 225.282 | 0 | 07/01–10/01/2024 · 1 mese | 01/07–01/10/2024 · 2 mesi (Q3, Q4), giorno 1 | 0 | n/a (data_fine vuota) | 7.155 / 7.155 | ✅ coincide con l'audit |
| INFINITY AMAZON 2024 | data_inizio | 83.234 | Come sopra. data_fine è rimasta uguale. | 83.234 | 70.356 / 70.356 | 12.878 | 01/01–12/01/2024 · 1 mese (oggi 70.356 righe fuori dal mese di data_fine) | 01/01–01/12/2024 · 12 mesi, giorno 1 | 0 | 83.234 / 83.234 ✅ (data_fine non viene toccata) | 12.065 / 10.177 | ⚠️ Righe e date coincidono con l'audit, **ma la campagna non è più la stessa**: id `692ccb52` (ricaricata da RASI il 27/11 alle 16:59). Oggi è `individuata`, non più `in_review`, e ha 12.065 individuazioni. |
| **Totale** | | | | **909.076** (le 5 campagne di oggi) | **761.684 / 761.684** | 147.392 | | | **0** | | **34.020 / 28.136** | |

Note sulle colonne:
- «Righe da correggere» conta solo le righe con giorno ≠ mese e giorno ≤ 12, con valore invertito valido. Per INFINITY si aggiunge una condizione: il valore invertito deve cadere nello stesso mese di `data_fine`. Le righe con giorno > 12 non vengono mai toccate, e in tutte e 5 le campagne oggi sono 0. Le righe «fuori criterio» sono 0 in tutte e 5.
- «Individuazioni da riallineare» conta solo quelle collegate a una riga che cambia e con la data uguale alla programmazione: oggi sono il 100% di quelle collegate a righe che cambiano. Validate: 0 in tutte e 5.
