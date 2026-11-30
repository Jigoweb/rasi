# Piano — riunione del 30/11/2026 (AGCOM, banca dati musicale, fix)

Fonti: appunti Gemini «Allineamento RASI 30/11/2026», mail «FILE AGCOM PER CALCOLO RAPPRESENTATIVITÀ» (23/11, risposte in call il 30/11), stato del codice su `main` @ `6176b0e` e del database di produzione (letture del 30/11).

Priorità decisa da Matteo: **1) fix richiesti, 2) export AGCOM, 3) import banca dati musicale**. Ripartizione: solo la lista di domande, non è urgente.

## Dati di partenza (produzione, 30/11)

- Opere: 5.798 film, 1.746 serie, 14 animazione, 0 musicali. Nessun campo «paese di produzione».
- Partecipazioni (solo artisti RASI): 30.251 su 7.391 opere. Ruoli: Primario 6.485, Comprimario 10.482, Doppiatore primario 6.676, Doppiatore comprimario 4.785, **Direzione doppiaggio 1.823 (da escludere in AGCOM)**.
- Cast esterno (non RASI) presente solo su **467 opere** (≈6%): sono le sole opere su cui si possono contare davvero primari e comprimari (colonne J/K).
- Emittenti: 19 streaming (VOD), 7 generaliste, 4 tematiche, 1 pay (Sky).
- Individuazioni: hanno già titolo, canale, data, orari, `durata_minuti`, `views`. Durata assente in una minoranza di righe (es. RAI 2024: 354 su 14.899) e in nessuno di questi casi ci sono ora inizio e fine: il calcolo da orari va fatto **in import**, dove gli orari ci sono.

## Fase 0 — Fix dalla riunione (≈1 giorno)

1. **Pulsante «Elimina opera» in cima** alla scheda, nel gruppo delle azioni principali (oggi è in fondo, dopo cast e partecipazioni). Stessa cosa per «Elimina artista», per coerenza. Si riusa `EliminaOperaDialog` / `EliminaArtistaDialog`.
2. **Durata da orari in import**: nel worker (`server/src/jobs/programmazioni-import-core.ts`), se `durata_minuti` manca e ci sono `ora_inizio` e `ora_fine`, durata = fine − inizio (passaggio della mezzanotte: +24h). La durata dichiarata nel file resta prioritaria. Il campo viene marcato come «calcolata da orari» nei metadati.
   - Backfill una tantum: stessa regola sulle programmazioni già caricate, a blocchi (tabella grande).
3. **Avvisi durata mancante**: badge «Durata mancante» in tabella programmazioni e individuazioni, conteggio nel riepilogo qualità del dettaglio campagna.
4. **Paese di produzione**: colonna `opere.paesi_produzione text[]` (ISO 3166-1 alpha-3 maiuscolo), vuota. Campo nella scheda opera con il selettore paesi esistente (`CountryMultiSelect`). Nell'export AGCOM diventa «ITA/FRA». RASI la popolerà a mano.
   - Da valutare dopo: import massivo opera → paese da Excel (stesso flusso dell'import cast).

## Fase 1 — Export AGCOM (≈6–8 giorni) — priorità

### Regole (dalla mail del 23/11 e dalla call del 30/11)

**Struttura**
- Un file/foglio **per canale** (TV) o **per operatore** (VOD). Più passaggi dello stesso film sullo stesso canale = **più blocchi di righe** (TV). Nel VOD gli utilizzi mensili multipli di un'opera si **aggregano in un'unica riga**.
- Per ogni utilizzo: una riga «opera» con i dati di utilizzo, seguita da una riga per ogni avente diritto RASI dell'opera.
- Riga di totale con le somme (`=SOMMA(...)`) sulle prime righe di ogni blocco per B, D, E, I e su tutte le righe per T/V (TV) o S/U (VOD). **Formule vere nel file**, non valori.
- Opere con cast incompleto (solo artisti RASI, senza cast esterno) **in coda al file**, sotto un separatore, per l'integrazione manuale di RASI.
- Solo opere protette (il catalogo contiene solo opere protette): colonna C sempre «PROTETTA».

**Colonne TV (Foglio TV_Canale_1)**: A titolo · B durata totale (minuti, dalla programmazione) · C «PROTETTA» · D 0 · E `=B−D` · F paese produzione (ISO3, slash) · G tipologia «SERIE»/«FILM»/«ANIMAZIONE» · H reciprocità (serie/film 100%, animazione 25%, altro 0) · I `=E*H` · J/K n. primari/comprimari (cast completo: partecipazioni + cast esterno) · L, M, N formule AGCOM · O ruolo doppiato (attore 1, doppiatore 0,75) · P avente diritto RASI «Nome Cognome» · Q «Attore»/«Doppiatore» (**direzione doppiaggio esclusa**) · R quota funzione (sempre in %) · S «Primario»/«Comprimario» · T, U («Y» RASI, «N» cast esterno), V formule AGCOM.

**Colonne VOD (Foglio VOD_Operatore_1)**: come TV con le visualizzazioni (`views`) al posto dei minuti; **niente colonna «ruolo doppiato»** (confermato in call), la quota funzione usa L.

**Mappatura ruoli**: Primario → Attore/Primario; Comprimario → Attore/Comprimario; Doppiatore primario → Doppiatore/Primario; Doppiatore comprimario → Doppiatore/Comprimario; Direzione doppiaggio → escluso.

### Implementazione

1. **Motore puro** `src/features/agcom/lib/agcom-export.ts`: dalle individuazioni + opera + partecipazioni + cast esterno costruisce i blocchi per canale/operatore. Nessun accesso al DB, test golden sul file di esempio «Modello R - AIE Cinema SAMPLE».
2. **Scrittura Excel** con formule (SheetJS, celle con `f`): stesse formule della mail, con `SE(…)` italiane → `IF(…)` nel file (Excel le traduce). Un file per canale/operatore, tutti in uno **ZIP** (`jszip`).
3. **Step pre-export** (dialog dalla pagina individuazioni e dal dettaglio campagna): scelta canali/operatori, esclusione di artisti (es. deceduti, preselezionati se `data_decesso`), ruoli e opere. Una sola base dati: i filtri valgono solo per il file AGCOM.
4. **Vista AGCOM** nel dettaglio campagna: tab con anteprima delle colonne del modello, per canale, con evidenza dei blocchi incompleti.
5. **Reimport individuazioni revisionate** nel dettaglio individuazione: l'export standard include l'`id` della riga; il file corretto viene ricaricato con anteprima (righe cambiate, nuove, non trovate) e sovrascrive i campi revisionati. Tracciato nel registro attività.
6. Dati letti tramite RPC paginate (una campagna RAI ha ~15.000 righe: niente query uniche, vedi i timeout del 25/11).

### Da chiarire con RASI (non bloccanti per partire)

- **Divisione per zero** (opera senza primari/comprimari o con durata 0): le formule AGCOM gestiscono `I=0`; per `J=0`/`K=0` proposta: `SE.ERRORE(…;0)` e blocco in coda tra gli incompleti.
- Le formule M/N mostrano in un caso `M4/5` (ripetuto nella mail): confermare sul file di esempio.
- Nome dei file nello ZIP: proposta `AGCOM_<emittente>_<canale>_<anno>.xlsx`.

## Fase 2 — Import banca dati musicale e anagrafica (≈4–5 giorni)

Impegno preso in call: import completato **entro la fine della settimana**, su una **copia di prova** da far revisionare a RASI prima del caricamento definitivo; mail a RASI tra stasera e domani.

1. **Copia di prova**: schema `staging_musica` nello stesso progetto (tabelle `brani`, `brani_partecipazioni`, `anagrafica_import`, `import_log`), con la stessa struttura di destinazione e una pagina di revisione per RASI. Non si usa Supabase Branching: applica solo `supabase/migrations` su un DB vuoto e fallisce senza lo schema base (vedi `AGENTS.md`).
2. **Modello**: opere `tipo='musicale'` con `isrc`, `album`, `etichetta`, `artista_principale`, durata in `durata_minuti`; nuovi ruoli musica (AIE primario/comprimario, da confermare con il file).
3. **Import**: anteprima e report (nuovi, duplicati, artista non trovato), idempotente su ISRC (esclusi «n.p.») o titolo+album+artista; abbinamento artista per ID mandante RASI → codice fiscale → nome. I dati anagrafici del file servono solo per l'abbinamento: le differenze finiscono nel report, non sovrascrivono.
4. **Promozione** dalla copia di prova al catalogo con una RPC unica, solo dopo l'OK di RASI; dopo l'import gli artisti vedono i brani nella propria area riservata.

**Serve subito**: i file della banca dati musicale (CSV ≈29.784 righe) e dell'anagrafica nella versione da importare, e dove si trova oggi l'«ID mandante RASI».

## Fase 3 — Ripartizione (solo analisi)

Mail a RASI con la lista di domande (calcolo su formule e materiale di Paolo), per fissare un incontro dedicato. Nessuno sviluppo finché non arrivano le risposte; le ripartizioni 2024 sono già fatte.

## Fuori dal nostro perimetro (azioni di RASI)

Integrare i record incompleti in coda agli Excel AGCOM; feedback su Infinity e Amazon; segnalare via mail i casi anomali di serie ed episodi; analisi Mediaset; proporre a SCAPR il 10 o l'11/12 per il mapping (Matteo segnala i dubbi sul file SCAPR).

## Ordine di lavoro e verifica

1. Fase 0 in un PR (migration paese produzione + backfill durata).
2. Fase 2, passi 1–3, appena arrivano i file (scadenza fine settimana) — in parallelo al motore AGCOM.
3. Fase 1: motore + test golden → Excel/ZIP → pre-export → vista → reimport.

Per ogni PR: `npm test`, `npm run lint`, `npm run typecheck`, `npm --prefix server run typecheck`; migration applicate in produzione solo con OK esplicito, insieme al codice che le usa.
