-- Dati sintetici per il ciclo locale. Disney 2023 e INFINITY hanno gli stessi conteggi
-- per valore del dry-run di prod (30/11). PrimaFila, Disney 2024 a08a7766 e f406204b
-- hanno i totali dell'audit: i primi due sono un solo lotto nello script, f406204b
-- ha i due lotti con i conteggi esatti (2024-01-07 e 2024-01-10).
INSERT INTO campagne_programmazione VALUES
 ('081f1fc2-bee2-468f-8187-3fd44b0338f2','DISNEY PLUS 2023','individuata', gen_random_uuid(), '2026-01-13 18:44+00', 388656),
 ('692ccb52-165c-4e64-881c-ee9baba37e1a','INFINITY AMAZON 2024','individuata', null, null, 83234);
-- Disney 2023: data_inizio = 2023-01-DD con i conteggi reali
INSERT INTO programmazioni (campagna_programmazione_id, titolo, data_inizio)
SELECT '081f1fc2-bee2-468f-8187-3fd44b0338f2', 't', make_date(2023,1,g.d) FROM (VALUES (1,30363),(2,30710),(3,31148),(4,31613),(5,32010),(6,32383),(7,32848),(8,33036),(9,33304),(10,33477),(11,33805),(12,33959)) g(d,n), generate_series(1,g.n);
-- INFINITY: data_inizio = 2024-01-MM, data_fine = fine mese MM
INSERT INTO programmazioni (campagna_programmazione_id, titolo, data_inizio, data_fine)
SELECT '692ccb52-165c-4e64-881c-ee9baba37e1a', 't', make_date(2024,1,g.m), (make_date(2024,g.m,1) + interval '1 month - 1 day')::date FROM (VALUES (1,12878),(2,6194),(3,6209),(4,12051),(5,5950),(6,6141),(7,5871),(8,5842),(9,5613),(10,5704),(11,5457),(12,5324)) g(m,n), generate_series(1,g.n);
INSERT INTO campagne_individuazione (id, campagne_programmazione_id) VALUES ('9316a524-83ca-4d15-bc54-1c978f15a297','081f1fc2-bee2-468f-8187-3fd44b0338f2'), ('b55c725f-978f-44e9-ba75-7beb4eb1a644','692ccb52-165c-4e64-881c-ee9baba37e1a');
-- Disney 2023: 8.068 individuazioni, 7.411 su righe che cambiano + 657 su righe 01/01
INSERT INTO individuazioni (campagna_individuazioni_id, programmazione_id, data_inizio)
SELECT '9316a524-83ca-4d15-bc54-1c978f15a297', p.id, p.data_inizio FROM (SELECT * FROM programmazioni WHERE campagna_programmazione_id='081f1fc2-bee2-468f-8187-3fd44b0338f2' AND data_inizio <> '2023-01-01' LIMIT 7411) p;
INSERT INTO individuazioni (campagna_individuazioni_id, programmazione_id, data_inizio)
SELECT '9316a524-83ca-4d15-bc54-1c978f15a297', p.id, p.data_inizio FROM (SELECT * FROM programmazioni WHERE campagna_programmazione_id='081f1fc2-bee2-468f-8187-3fd44b0338f2' AND data_inizio = '2023-01-01' LIMIT 657) p;
-- INFINITY: 12.065 individuazioni, 10.177 su righe che cambiano
INSERT INTO individuazioni (campagna_individuazioni_id, programmazione_id, data_inizio, data_fine)
SELECT 'b55c725f-978f-44e9-ba75-7beb4eb1a644', p.id, p.data_inizio, p.data_fine FROM (SELECT * FROM programmazioni WHERE campagna_programmazione_id='692ccb52-165c-4e64-881c-ee9baba37e1a' AND data_inizio <> '2024-01-01' LIMIT 10177) p;
INSERT INTO individuazioni (campagna_individuazioni_id, programmazione_id, data_inizio, data_fine)
SELECT 'b55c725f-978f-44e9-ba75-7beb4eb1a644', p.id, p.data_inizio, p.data_fine FROM (SELECT * FROM programmazioni WHERE campagna_programmazione_id='692ccb52-165c-4e64-881c-ee9baba37e1a' AND data_inizio = '2024-01-01' LIMIT 1888) p;
INSERT INTO upload_jobs (campagna_programmazione_id, stato) VALUES ('692ccb52-165c-4e64-881c-ee9baba37e1a','completed');

INSERT INTO campagne_programmazione (id, nome, stato, programmazioni_count) VALUES
 ('4ad66673-8ce5-4365-9218-e7c7b1e1df56','Sky PrimaFila 2018','individuata', 1000),
 ('a08a7766-c376-49fc-bbe2-a595e0a92bf3','DISNEY PLUS 2024 a08a7766','individuata', 210904),
 ('f406204b-84a2-47c7-9c9b-4236f1ad132f','DISNEY PLUS 2024 f406204b','individuata', 225282);

-- PrimaFila: 891 date 02/01/2018 da scambiare in 01/02/2018, 109 invariate 01/01/2018.
INSERT INTO programmazioni (campagna_programmazione_id, titolo, data_trasmissione)
SELECT '4ad66673-8ce5-4365-9218-e7c7b1e1df56', 't', DATE '2018-01-02' FROM generate_series(1, 891);
INSERT INTO programmazioni (campagna_programmazione_id, titolo, data_trasmissione)
SELECT '4ad66673-8ce5-4365-9218-e7c7b1e1df56', 't', DATE '2018-01-01' FROM generate_series(1, 109);

-- Disney 2024 a08a7766: un solo lotto. 106.862 sul 04/01, 104.042 invariate sul 01/01.
INSERT INTO programmazioni (campagna_programmazione_id, titolo, data_inizio)
SELECT 'a08a7766-c376-49fc-bbe2-a595e0a92bf3', 't', DATE '2024-01-04' FROM generate_series(1, 106862);
INSERT INTO programmazioni (campagna_programmazione_id, titolo, data_inizio)
SELECT 'a08a7766-c376-49fc-bbe2-a595e0a92bf3', 't', DATE '2024-01-01' FROM generate_series(1, 104042);

-- Disney 2024 f406204b: due lotti con i conteggi dello script.
INSERT INTO programmazioni (campagna_programmazione_id, titolo, data_inizio)
SELECT 'f406204b-84a2-47c7-9c9b-4236f1ad132f', 't', DATE '2024-01-07' FROM generate_series(1, 110110);
INSERT INTO programmazioni (campagna_programmazione_id, titolo, data_inizio)
SELECT 'f406204b-84a2-47c7-9c9b-4236f1ad132f', 't', DATE '2024-01-10' FROM generate_series(1, 115172);

INSERT INTO campagne_individuazione (id, campagne_programmazione_id) VALUES
 ('a1111111-1111-4111-8111-111111111111','4ad66673-8ce5-4365-9218-e7c7b1e1df56'),
 ('a2222222-2222-4222-8222-222222222222','a08a7766-c376-49fc-bbe2-a595e0a92bf3'),
 ('a3333333-3333-4333-8333-333333333333','f406204b-84a2-47c7-9c9b-4236f1ad132f');

INSERT INTO individuazioni (campagna_individuazioni_id, programmazione_id, data_trasmissione)
SELECT 'a1111111-1111-4111-8111-111111111111', p.id, p.data_trasmissione
FROM (
  SELECT id, data_trasmissione FROM programmazioni
  WHERE campagna_programmazione_id = '4ad66673-8ce5-4365-9218-e7c7b1e1df56'
    AND data_trasmissione = DATE '2018-01-02'
  LIMIT 2
) p;

INSERT INTO individuazioni (campagna_individuazioni_id, programmazione_id, data_inizio)
SELECT 'a2222222-2222-4222-8222-222222222222', p.id, p.data_inizio
FROM (
  SELECT id, data_inizio FROM programmazioni
  WHERE campagna_programmazione_id = 'a08a7766-c376-49fc-bbe2-a595e0a92bf3'
    AND data_inizio = DATE '2024-01-04'
  LIMIT 3391
) p;

INSERT INTO individuazioni (campagna_individuazioni_id, programmazione_id, data_inizio)
SELECT 'a3333333-3333-4333-8333-333333333333', p.id, p.data_inizio
FROM (
  SELECT id, data_inizio FROM programmazioni
  WHERE campagna_programmazione_id = 'f406204b-84a2-47c7-9c9b-4236f1ad132f'
    AND data_inizio = DATE '2024-01-07'
  LIMIT 7155
) p;
