// Suite di regressione del bug "la causale tolta risorge":
// - stesso PC: tolgo una causale, il cloud nel frattempo e' andato avanti ->
//   la fusione non deve far tornare la causale
// - due PC: il collega toglie le ferie, io le rivedevo ancora -> la cancellazione
//   deve viaggiare come le altre modifiche
// La cancellazione viaggia come "lapide": voce con c = "" e orario t della
// modifica. La fusione cella per cella vince chi ha toccato per ultimo.
const sync = await import(process.env.SYNC_BUNDLE || '/tmp/turnario-sync-bundle.mjs');

globalThis.location = { search: '' };
const mem = { 'turnario-ta-sync-code': 'CODICE-LINK-TEST-1234567890' };
globalThis.localStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: (k) => { delete mem[k]; },
};

let failures = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures++; };

let rispostaCloud = null;
let ultimaScrittura = null;
globalThis.fetch = async (url, opts) => {
  if (url.includes('turnario_leggi')) return { ok: true, json: async () => rispostaCloud };
  if (url.includes('turnario_scrivi')) {
    ultimaScrittura = JSON.parse(opts.body).p_stato;
    return { ok: true, json: async () => true };
  }
  return { ok: true, json: async () => ({}) };
};
sync.onCloudVisto(() => {});
const applica = (stato) => { globalThis.__applicato = stato; };

// scenario di avvio: locale con modifiche non ancora speditie, cloud andato
// avanti nel frattempo -> percorso di FUSIONE (unisciStato + push)
async function fusione(nome, localeCausali, cloudCausali) {
  globalThis.__applicato = null; ultimaScrittura = null;
  rispostaCloud = {
    stato: { personale: [{ id: 'A' }, { id: 'B' }], causali: cloudCausali },
    aggiornato_al: '2027-06-02T10:00:00.000Z',
  };
  const locale = {
    personale: [{ id: 'A' }, { id: 'B' }],
    causali: localeCausali,
    __aggiornatoAl: '2027-06-02T10:30:00.000Z',   // modifiche locali NON ancora speditie
    __cloudVisto: '2027-06-02T09:00:00.000Z',      // il cloud e' andato avanti dopo
  };
  await sync.avvio(applica, () => locale, false);
  ok(!!ultimaScrittura, nome + ' [avvenuta la fusione e la rispedizione]');
  return ultimaScrittura;
}

// C1: ho tolto la causale L (lapide con orario) ma il cloud la ha ancora
// (voce vecchia, senza orario): la causale NON deve risorgere
{
  const unito = await fusione('C1 causale tolta che il cloud ha ancora',
    { 2027: [{ p: 'A', d: '2027-06-01', c: '', t: 2000 }] },
    { 2027: [{ p: 'A', d: '2027-06-01', c: 'L' }] });
  const celle = (unito.causali['2027'] || []).filter(x => x.p === 'A' && x.d === '2027-06-01');
  ok(celle.length === 1 && celle[0].c === '', 'C1b nello stato unito la cella resta VUOTA (la lapide ha vinto)');
}

// C2: il collega ha inserito ferie su un'ALTRA cella mentre io toglievo la mia:
// la fusione deve tenere ENTRAMBI (la sua causale e la mia cancellazione)
{
  const unito = await fusione('C2 cancellazione qui + causale nuova del collega',
    { 2027: [{ p: 'A', d: '2027-06-01', c: '', t: 2000 }] },
    { 2027: [{ p: 'B', d: '2027-06-01', c: 'L', t: 1500 }] });
  const a = (unito.causali['2027'] || []).filter(x => x.p === 'A');
  const b = (unito.causali['2027'] || []).filter(x => x.p === 'B');
  ok(a.length === 1 && a[0].c === '', 'C2b la mia cancellazione resta');
  ok(b.length === 1 && b[0].c === 'L', 'C2c la causale NUOVA del collega non si perde');
}

// C3: il collega ha rimesso la causale DOPO la mia cancellazione (orario piu'
// recente): la sua reintegrazione deve vincere (la lapide non e' eterna)
{
  const unito = await fusione('C3 collega reintegra dopo la mia cancellazione',
    { 2027: [{ p: 'A', d: '2027-06-01', c: '', t: 1000 }] },
    { 2027: [{ p: 'A', d: '2027-06-01', c: 'L', t: 2000 }] });
  const celle = (unito.causali['2027'] || []).filter(x => x.p === 'A' && x.d === '2027-06-01');
  ok(celle.length === 1 && celle[0].c === 'L', 'C3b chi ha toccato per ULTIMO vince (reintegrazione rispettata)');
}

// C4: il cloud e' REGREDITO (un PC vecchio ha pushato la causale gia' tolta):
// percorso del polling/avvio con nuovamente fusione -> la causale non risorge
// (stessa geometria di C1 ma con orari cloud VECCHI rispetto a __cloudVisto)
{
  globalThis.__applicato = null; ultimaScrittura = null;
  rispostaCloud = {
    stato: { personale: [{ id: 'A' }], causali: { 2027: [{ p: 'A', d: '2027-06-01', c: 'L' }] } },
    aggiornato_al: '2027-06-01T08:00:00.000Z',    // PIU' VECCHIO di quello visto
  };
  const locale = {
    personale: [{ id: 'A' }],
    causali: { 2027: [{ p: 'A', d: '2027-06-01', c: '', t: 2000 }] },
    __aggiornatoAl: '2027-06-02T10:30:00.000Z',
    __cloudVisto: '2027-06-02T10:00:00.000Z',
  };
  await sync.avvio(applica, () => locale, false);
  ok(!!ultimaScrittura, 'C4 cloud regredito: unito e rispinto');
  const celle = (ultimaScrittura.causali['2027'] || []).filter(x => x.p === 'A' && x.d === '2027-06-01');
  ok(celle.length === 1 && celle[0].c === '', 'C4b anche contro il cloud regredito la cella resta VUOTA');
}

// C5: stesso PC senza nessuno di mezzo: tolgo la causale e la rispedizione e'
// il push intero -> il cloud riceve la cella vuota (regression del caso base)
{
  globalThis.__applicato = null; ultimaScrittura = null;
  rispostaCloud = {
    stato: { personale: [{ id: 'A' }], causali: { 2027: [{ p: 'A', d: '2027-06-01', c: 'L', t: 1000 }] } },
    aggiornato_al: '2027-06-02T10:00:00.000Z',
  };
  const locale = {
    personale: [{ id: 'A' }],
    causali: { 2027: [{ p: 'A', d: '2027-06-01', c: '', t: 2000 }] },
    __aggiornatoAl: '2027-06-02T10:30:00.000Z',
    __cloudVisto: '2027-06-02T10:00:00.000Z',
  };
  await sync.avvio(applica, () => locale, false);
  ok(!!ultimaScrittura, 'C5 push delle modifiche locali avvenuto');
  const celle = (ultimaScrittura.causali['2027'] || []).filter(x => x.p === 'A' && x.d === '2027-06-01');
  ok(celle.length === 1 && celle[0].c === '', 'C5b il cloud riceve la cella VUOTA (cancellazione spedita)');
}

// C6: le vecchie causali del cloud SENZA orario (archivi ante-fix) contro una
// causale locale datata sulla STESSA cella: vince la datata
{
  const unito = await fusione('C6 voce datata contro voce vecchia senza orario',
    { 2027: [{ p: 'A', d: '2027-06-01', c: 'Mis', t: 2000 }] },
    { 2027: [{ p: 'A', d: '2027-06-01', c: 'L' }] });
  const celle = (unito.causali['2027'] || []).filter(x => x.p === 'A' && x.d === '2027-06-01');
  ok(celle.length === 1 && celle[0].c === 'Mis', "C6b la modifica datata vince sulla voce vecchia senza orario");
}


// fusione con soRinforzi diversi sui due lati (stesso percorso di sopra)
async function fusioneRinforzi(localeRinforzi, cloudRinforzi) {
  globalThis.__applicato = null; ultimaScrittura = null;
  rispostaCloud = {
    stato: { personale: [{ id: 'A' }], causali: { 2027: [] }, soRinforzi: cloudRinforzi },
    aggiornato_al: '2027-06-02T10:00:00.000Z',
  };
  const locale = {
    personale: [{ id: 'A' }],
    causali: { 2027: [] },
    soRinforzi: localeRinforzi,
    __aggiornatoAl: '2027-06-02T10:30:00.000Z',
    __cloudVisto: '2027-06-02T09:00:00.000Z',
  };
  await sync.avvio(applica, () => locale, false);
  return ultimaScrittura;
}


// C7: RINFORZO ESTERNO eliminato (lapide eliminato + orario) che il cloud ha
// ancora VIVO: nella fusione deve restare eliminato
{
  const r = await fusioneRinforzi(
    [{ id: 'e1', cognome: 'EST', nome: 'Z', esterno: true, eliminato: true, t: 2000 }],
    [{ id: 'e1', cognome: 'EST', nome: 'Z', esterno: true, t: 1000 }]);
  const celle = (r.soRinforzi || []).filter(x => x.id === 'e1');
  ok(celle.length === 1 && celle[0].eliminato === true, 'C7b nello stato unito il rinforzo resta ELIMINATO (la lapide ha vinto)');
}

// C8: il collega ha eliminato il rinforzo DOPO che io l\'avevo ancora vivo:
// la sua cancellazione (piu' recente) deve vincere anche da me
{
  const r = await fusioneRinforzi(
    [{ id: 'e1', cognome: 'EST', nome: 'Z', esterno: true, t: 1000 }],
    [{ id: 'e1', cognome: 'EST', nome: 'Z', esterno: true, eliminato: true, t: 2000 }]);
  const celle = (r.soRinforzi || []).filter(x => x.id === 'e1');
  ok(celle.length === 1 && celle[0].eliminato === true, 'C8b la cancellazione piu recente del collega vince anche da me');
}

console.log(failures === 0 ? '\nALL OK' : `\n${failures} FAIL`);
process.exit(failures === 0 ? 0 : 1);
