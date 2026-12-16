/*
  viaggi.js — I VIAGGI (lezione 9).

  Un viaggio è un trasporto: data, cliente, da dove a dove, con quale trattore e semirimorchio,
  chi guida, quanto peso, il numero della bolla (DDT) e la FOTO della bolla attaccata.
  Da qui, più avanti, nasceranno:
    - fase 2: la lettura automatica della foto della bolla (riempie i campi da sola);
    - fase 3: il riepilogo "da fatturare" per cliente e per mese.

  Com'è fatto un viaggio nei dati (dati.viaggi):
    { id, data, stato, cliente, ddt, partenza, destinazione,
      trattore, rimorchio,            ← le TARGHE (come nelle tratte)
      autista,                        ← il NOME (come nella tabella dei mezzi)
      peso, prezzoTonnellata, importoCorpo, fatturato, trattaId, note }

  La foto della bolla NON sta qui dentro: è un allegato (allegati.js) con proprietario
  { tipo: 'viaggio', id }. Così usa lo stesso sistema dei libretti: salvato sul database,
  visibile da tutti i dispositivi, apribile e stampabile.
*/

const STATI_VIAGGIO = ['Programmato', 'In viaggio', 'Consegnato', 'Problema'];
const CLASSE_STATO_VIAGGIO = { Programmato: 'da-inserire', 'In viaggio': 'in-corso', Consegnato: 'ok', Problema: 'scaduta' };

let filtroViaggi = 'tutti';


/* ======================================================================
   1. CALCOLI
   ====================================================================== */

// Quanto vale il viaggio (senza IVA): l'importo a corpo se c'è, altrimenti peso × prezzo
function importoViaggio(v) {
  if (v.importoCorpo != null) return v.importoCorpo;
  if (v.peso != null && v.prezzoTonnellata != null) return v.peso * v.prezzoTonnellata;
  return null;
}

// "Da fatturare" = consegnato ma non ancora fatturato
function daFatturare(v) {
  return v.stato === 'Consegnato' && !v.fatturato;
}

function haBolla(v) {
  return typeof allegatiDi === 'function' && allegatiDi('viaggio', v.id).length > 0;
}

function passaIlFiltro(v) {
  // Il menu dei mesi (viaggi-riepilogo.js): per ritrovare le bolle di un mese
  const mese = document.getElementById('mese-viaggi')?.value;
  if (mese && !(v.data || '').startsWith(mese)) return false;
  if (filtroViaggi === 'tutti') return true;
  if (filtroViaggi === 'da-fatturare') return daFatturare(v);
  if (filtroViaggi === 'da-controllare') return Boolean(v.daControllare);
  return v.stato === filtroViaggi;
}


/* ======================================================================
   2. TABELLA E RIQUADRI
   ====================================================================== */

function disegnaViaggi() {
  const corpo = document.getElementById('tabella-viaggi');
  const tutti = [...dati.viaggi].sort((a, b) => (b.data || '').localeCompare(a.data || ''));

  // Riquadri in alto: contano sempre TUTTI i viaggi, non solo quelli filtrati
  const meseAdesso = new Date().toISOString().slice(0, 7);          // es. "2026-11"
  const delMese = tutti.filter(v => (v.data || '').startsWith(meseAdesso));
  const conta = stato => tutti.filter(v => v.stato === stato).length;
  const sospesi = tutti.filter(daFatturare);
  const totaleSospeso = sospesi.reduce((somma, v) => somma + (importoViaggio(v) || 0), 0);
  const tonnellateMese = delMese.reduce((somma, v) => somma + (v.peso || 0), 0);

  const daControllareN = tutti.filter(v => v.daControllare).length;
  document.getElementById('riepilogo-viaggi').innerHTML = `
    ${daControllareN ? `<button type="button" class="card scaduta card-azione" data-vai-filtro="da-controllare"><strong>${daControllareN}</strong>Bolle da controllare</button>` : ''}
    <div class="card in-corso"><strong>${conta('In viaggio')}</strong>In viaggio</div>
    <div class="card da-inserire"><strong>${conta('Programmato')}</strong>Programmati</div>
    <div class="card ok"><strong>${delMese.filter(v => v.stato === 'Consegnato').length}</strong>Consegnati questo mese</div>
    <div class="card in-scadenza"><strong>${formatoEuro.format(totaleSospeso)}</strong>Da fatturare (${sospesi.length})</div>
    <div class="card da-inserire"><strong>${formatoNumero(tonnellateMese, 1)}</strong>Tonnellate questo mese</div>
  `;

  const elenco = tutti.filter(passaIlFiltro);

  if (elenco.length === 0) {
    corpo.innerHTML = `<tr><td colspan="9" class="vuoto">${tutti.length === 0
      ? 'Nessun viaggio ancora. Premi "Nuovo viaggio" e, se ce l\'hai, fotografa la bolla.'
      : 'Nessun viaggio con questo filtro.'}</td></tr>`;
    return;
  }

  corpo.innerHTML = elenco.map(v => {
    const importo = importoViaggio(v);
    const idAutista = dati.autisti.find(a => a.nome === v.autista)?.id;
    // Accanto allo stato, se è consegnato, diciamo a che punto è la fattura
    const fattura = v.fatturato ? ' <span class="badge ok">Fatturato</span>'
      : daFatturare(v) ? ' <span class="badge in-scadenza">Da fatturare</span>' : '';
    return `
      <tr class="riga-apribile" data-id="${v.id}">
        <td><button type="button" class="link" data-azione="modifica" data-id="${v.id}" title="Apri il viaggio">${formattaData(v.data)}</button></td>
        <td>${esc(v.cliente) || '—'}</td>
        <td class="a-capo">${esc(v.partenza) || '?'} → ${esc(v.destinazione) || '?'}</td>
        <td class="a-capo">${[v.trattore, v.rimorchio].filter(Boolean).map(tg => targaHtml(tg, idDaTarga(tg))).join(' ') || '—'}</td>
        <td>${v.autista ? autistaHtml(v.autista, idAutista) : '—'}</td>
        <td data-ordina="${v.peso ?? ''}">${v.peso != null ? formatoNumero(v.peso, 2) : '—'}</td>
        <td>${esc(v.ddt) || '—'}${haBolla(v) ? ' <span class="badge ok" title="Bolla allegata">bolla</span>' : ''}${v.daControllare ? ' <span class="badge in-scadenza">da controllare</span>' : ''}</td>
        <td data-ordina="${importo ?? ''}">${euroOVuoto(importo)}</td>
        <td data-ordina="${STATI_VIAGGIO.indexOf(v.stato)}"><span class="badge ${CLASSE_STATO_VIAGGIO[v.stato] || 'inattivo'}">${esc(v.stato)}</span>${fattura}</td>
      </tr>`;
  }).join('');
}

// Toccando una riga si apre il viaggio (ma targa e autista aprono le loro schede, come altrove)
document.getElementById('tabella-viaggi').addEventListener('click', evento => {
  if (evento.target.closest('button.targa, [data-scheda-autista]')) return;
  const riga = evento.target.closest('tr[data-id]');
  if (riga) apriModuloViaggio(dati.viaggi.find(v => v.id === riga.dataset.id));
});

// I pulsanti filtro sopra la tabella (Tutti, Programmati, ..., Da fatturare)
function scegliFiltroViaggi(filtro) {
  filtroViaggi = filtro;
  document.querySelectorAll('#filtri-viaggi button').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.filtro === filtro)));
  disegnaViaggi();
  dopoDisegno();     // etichette per il telefono, ordinamento e ricerca sulle righe nuove
}
document.getElementById('filtri-viaggi').addEventListener('click', evento => {
  const pulsante = evento.target.closest('button[data-filtro]');
  if (pulsante) scegliFiltroViaggi(pulsante.dataset.filtro);
});
// Il riquadro "Bolle da controllare" porta direttamente al filtro
document.getElementById('riepilogo-viaggi').addEventListener('click', evento => {
  const riquadro = evento.target.closest('[data-vai-filtro]');
  if (riquadro) scegliFiltroViaggi(riquadro.dataset.vaiFiltro);
});


/* ======================================================================
   3. FINESTRA "NUOVO / MODIFICA VIAGGIO"
   ====================================================================== */

const dialogViaggio = document.getElementById('dialog-viaggio');
const formViaggio = document.getElementById('form-viaggio');
let viaggioInModifica = null;    // il viaggio aperto
let viaggioNuovo = false;        // true = non è ancora stato salvato
let viaggioSalvato = false;      // per capire, alla chiusura, se è stato premuto "Salva"

// Riempie un <select> con le opzioni; "attuale" resta nell'elenco anche se il mezzo è fermo o venduto
function opzioni(select, valori, attuale, vuoto = '—') {
  const elenco = [...valori];
  if (attuale && !elenco.includes(attuale)) elenco.unshift(attuale);
  select.innerHTML = `<option value="">${vuoto}</option>` +
    elenco.map(v => `<option${v === attuale ? ' selected' : ''}>${esc(v)}</option>`).join('');
}

function targheDi(tipo) {
  return dati.mezzi
    .filter(m => m.tipo === tipo && !STATI_ESCLUSI.includes(m.stato))
    .map(m => m.targa)
    .sort();
}

function apriModuloViaggio(viaggio) {
  viaggioNuovo = !viaggio;
  viaggioSalvato = false;
  viaggioInModifica = viaggio || {
    id: nuovoId(),
    data: new Date().toISOString().slice(0, 10),
    stato: 'Programmato',
    fatturato: false,
  };
  const v = viaggioInModifica;
  const campi = formViaggio.elements;

  document.getElementById('titolo-form-viaggio').textContent = viaggioNuovo ? 'Nuovo viaggio' : 'Viaggio';
  document.getElementById('btn-elimina-viaggio').hidden = viaggioNuovo;

  campi.data.value = v.data || '';
  campi.stato.value = v.stato || 'Programmato';
  campi.cliente.value = v.cliente || '';
  campi.ddt.value = v.ddt || '';
  campi.partenza.value = v.partenza || '';
  campi.destinazione.value = v.destinazione || '';
  campi.peso.value = v.peso ?? '';
  campi.prezzoTonnellata.value = v.prezzoTonnellata ?? '';
  campi.importoCorpo.value = v.importoCorpo ?? '';
  campi.fatturato.checked = Boolean(v.fatturato);
  campi.note.value = v.note || '';

  opzioni(campi.trattore, targheDi('trattore'), v.trattore);
  opzioni(campi.rimorchio, targheDi('rimorchio'), v.rimorchio);
  opzioni(campi.autista,
    dati.autisti.filter(a => !STATI_ESCLUSI.includes(a.stato)).map(a => a.nome).sort(), v.autista);

  // Le tratte salvate, dalla più recente: scegliendone una si riempiono i campi
  const tratte = [...dati.tratte].sort((a, b) => b.data.localeCompare(a.data));
  campi.tratta.innerHTML = '<option value="">—</option>' + tratte.map(t =>
    `<option value="${t.id}"${t.id === v.trattaId ? ' selected' : ''}>
      ${formattaData(t.data)} · ${esc(t.cliente || 'senza cliente')} · ${esc(nomeBreve(t.partenza))} → ${esc(nomeBreve(t.arrivo))}</option>`).join('');

  // Suggerimenti per il cliente: quelli già usati in viaggi e tratte
  const clienti = new Set([...dati.viaggi, ...dati.tratte].map(x => x.cliente).filter(Boolean));
  document.getElementById('elenco-clienti-viaggi').innerHTML =
    [...clienti].sort().map(c => `<option value="${esc(c)}">`).join('');

  // Ogni volta che apri la finestra: niente gialli e niente "toccato" rimasti dal viaggio di prima
  [...formViaggio.elements].forEach(campo => { campo.classList.remove('da-controllare'); delete campo.dataset.toccato; });
  statoLettura('');
  // Un viaggio nato da "Carica bolle": in giallo i campi letti dalla bolla, e i dubbi dell'AI
  const avviso = document.getElementById('avviso-controllo');
  avviso.hidden = !v.daControllare;
  if (v.daControllare) {
    (v.letti || []).forEach(nome => campi[nome]?.classList.add('da-controllare'));
    const problemi = avvisiLettura(v);
    const rimaste = dati.viaggi.filter(x => x.daControllare).length;
    avviso.textContent = (problemi || 'Letta dalla bolla: controlla i campi in giallo, poi conferma.') +
      (rimaste > 1 ? ` (${rimaste} bolle da controllare)` : '');
    avviso.className = 'stato-lettura ' + (problemi ? 'errore' : 'ok');
  }
  const altri = dati.viaggi.filter(x => x.daControllare && x !== v).length;
  document.getElementById('btn-salva-prossima').hidden = !v.daControllare || altri === 0;
  formViaggio.querySelector('button[type=submit]:not(#btn-salva-prossima)').textContent = v.daControllare ? 'Conferma' : 'Salva';
  mostraAnteprimaBolla(v);
  mostraImporto();
  sezioneAllegati(document.getElementById('allegati-viaggio'), 'viaggio', v.id);
  dialogViaggio.showModal();
}

// Sotto peso e prezzo, il conto fatto: così vedi subito se torna
function mostraImporto() {
  const campi = formViaggio.elements;
  const prova = {
    peso: numeroOpzionaleViaggio(campi.peso.value),
    prezzoTonnellata: numeroOpzionaleViaggio(campi.prezzoTonnellata.value),
    importoCorpo: numeroOpzionaleViaggio(campi.importoCorpo.value),
  };
  const importo = importoViaggio(prova);
  document.getElementById('importo-viaggio').textContent = importo == null
    ? 'Importo: inserisci peso e prezzo €/t, oppure un importo a corpo.'
    : `Importo: ${formatoEuro.format(importo)}` +
      (prova.importoCorpo == null ? ` (${formatoNumero(prova.peso, 2)} t × ${formatoEuro.format(prova.prezzoTonnellata)})` : ' (a corpo)');
}
['peso', 'prezzoTonnellata', 'importoCorpo'].forEach(nome =>
  formViaggio.elements[nome].addEventListener('input', mostraImporto));

function numeroOpzionaleViaggio(valore) {
  const pulito = String(valore).trim().replace(',', '.');
  return pulito === '' || isNaN(Number(pulito)) ? null : Number(pulito);
}

// Scegliendo una tratta salvata: copiamo cliente, località, mezzi e prezzo (il peso no: lo dice la bolla)
formViaggio.elements.tratta.addEventListener('change', () => {
  const t = dati.tratte.find(x => x.id === formViaggio.elements.tratta.value);
  if (!t) return;
  const campi = formViaggio.elements;
  if (t.cliente) campi.cliente.value = t.cliente;
  campi.partenza.value = nomeBreve(t.partenza);
  campi.destinazione.value = nomeBreve(t.arrivo);
  if (t.trattore) opzioni(campi.trattore, targheDi('trattore'), t.trattore);
  if (t.rimorchio) opzioni(campi.rimorchio, targheDi('rimorchio'), t.rimorchio);
  if (t.prezzoTonnellata != null) campi.prezzoTonnellata.value = t.prezzoTonnellata;
  completaAutista();
  mostraImporto();
});

// Scelto il trattore, se l'autista è vuoto mettiamo quello assegnato al trattore (e viceversa)
function completaAutista() {
  const campi = formViaggio.elements;
  const trattore = dati.mezzi.find(m => m.targa === campi.trattore.value);
  if (!campi.autista.value && trattore?.autista) {
    opzioni(campi.autista, [...campi.autista.options].map(o => o.value).filter(Boolean), trattore.autista);
  }
}
formViaggio.elements.trattore.addEventListener('change', completaAutista);
formViaggio.elements.autista.addEventListener('change', () => {
  const campi = formViaggio.elements;
  if (campi.trattore.value) return;
  const trattore = dati.mezzi.find(m => m.tipo === 'trattore' && m.autista === campi.autista.value);
  if (trattore) opzioni(campi.trattore, targheDi('trattore'), trattore.targa);
});

formViaggio.addEventListener('submit', evento => {
  evento.preventDefault();
  const campi = formViaggio.elements;
  Object.assign(viaggioInModifica, {
    data: campi.data.value,
    stato: campi.stato.value,
    cliente: campi.cliente.value.trim(),
    ddt: campi.ddt.value.trim(),
    partenza: campi.partenza.value.trim(),
    destinazione: campi.destinazione.value.trim(),
    trattore: campi.trattore.value,
    rimorchio: campi.rimorchio.value,
    autista: campi.autista.value,
    peso: numeroOpzionaleViaggio(campi.peso.value),
    prezzoTonnellata: numeroOpzionaleViaggio(campi.prezzoTonnellata.value),
    importoCorpo: numeroOpzionaleViaggio(campi.importoCorpo.value),
    fatturato: campi.fatturato.checked,
    trattaId: campi.tratta.value || null,
    note: campi.note.value.trim(),
    daControllare: false,          // l'hai guardato e salvato: non è più "da controllare"
    letti: [],
  });
  if (viaggioNuovo) dati.viaggi.push(viaggioInModifica);
  viaggioSalvato = true;
  salvaDati();
  aggiornaTutto();
  dialogViaggio.close();
  // "Conferma e passa alla prossima": apre la prossima bolla da controllare (la più vecchia per prima)
  if (evento.submitter?.id === 'btn-salva-prossima') {
    const prossimo = dati.viaggi.filter(x => x.daControllare).sort((a, b) => (a.creato || '').localeCompare(b.creato || ''))[0];
    if (prossimo) apriModuloViaggio(prossimo);
  }
});

// Se chiudi un viaggio NUOVO senza salvarlo, le foto già caricate non devono restare "orfane"
dialogViaggio.addEventListener('close', () => {
  if (viaggioNuovo && !viaggioSalvato) eliminaAllegatiDi('viaggio', viaggioInModifica.id);
});

document.getElementById('btn-elimina-viaggio').addEventListener('click', () => {
  const v = viaggioInModifica;
  const descrizione = `${formattaData(v.data)} ${v.cliente || ''} ${v.partenza || ''} → ${v.destinazione || ''}`.trim();
  if (!confirm(`Eliminare il viaggio del ${descrizione}? Spariscono anche la bolla e i documenti caricati.`)) return;
  dati.viaggi = dati.viaggi.filter(x => x !== v);
  eliminaAllegatiDi('viaggio', v.id);
  salvaDati();
  dialogViaggio.close();
  aggiornaTutto();
});

// "Foto della bolla": sul telefono puoi scattarla o sceglierla dalla galleria.
// La salviamo come documento del viaggio e intanto proviamo a LEGGERLA (lettura-bolla.js).
document.getElementById('input-foto-bolla').addEventListener('change', async evento => {
  const file = evento.target.files[0];
  evento.target.value = '';             // così la stessa foto si può ricaricare
  if (!file) return;
  const riquadro = document.getElementById('allegati-viaggio');
  const idViaggio = viaggioInModifica.id;
  riquadro.classList.add('in-caricamento');
  try {
    await aggiungiAllegato({ tipo: 'viaggio', id: idViaggio }, 'Bolla (DDT)', file);
  } catch (errore) {
    alert(errore.message);
  }
  riquadro.classList.remove('in-caricamento');
  document.dispatchEvent(new CustomEvent('allegati-cambiati'));
  await compilaDallaFoto(file, idViaggio);
});

// Le scritte sotto il pulsante della foto: "Leggo la bolla…", "Ho letto: …"
function statoLettura(testo, tipo = '') {
  const riga = document.getElementById('stato-lettura');
  riga.textContent = testo;
  riga.className = 'stato-lettura ' + tipo;
  riga.hidden = !testo;
}

// I campi che hai già scritto a mano non vengono toccati dalla lettura
formViaggio.addEventListener('input', evento => {
  if (!evento.isTrusted) return;
  evento.target.dataset.toccato = '1';
  evento.target.classList.remove('da-controllare');
});
formViaggio.addEventListener('change', evento => evento.target.classList.remove('da-controllare'));

async function compilaDallaFoto(file, idViaggio) {
  if (typeof leggiBolla !== 'function') return;
  const contesto = {
    targhe: dati.mezzi.filter(m => m.tipo === 'trattore' || m.tipo === 'rimorchio').map(m => ({ targa: m.targa, tipo: m.tipo })),
    clienti: [...new Set([...dati.viaggi, ...dati.tratte].map(x => x.cliente).filter(Boolean))],
  };
  let letti, metodo, avviso;
  try {
    ({ dati: letti, metodo, avviso } = await leggiBolla(file, contesto, testo => statoLettura(testo, 'in-corso')));
  } catch (errore) {
    statoLettura('Non sono riuscito a leggere la bolla: ' + errore.message, 'errore');
    return;
  }
  // Se nel frattempo hai chiuso la finestra o aperto un altro viaggio, non tocchiamo niente
  if (!dialogViaggio.open || viaggioInModifica.id !== idViaggio) return;

  const campi = formViaggio.elements;
  const compilati = [];
  const metti = (nome, valore, etichetta) => {
    const campo = campi[nome];
    if (valore == null || valore === '' || campo.dataset.toccato) return;
    // La data c'è sempre (oggi): la sostituiamo con quella della bolla. Gli altri campi solo se vuoti.
    if (nome !== 'data' && campo.value !== '') return;
    if (campo.tagName === 'SELECT') {
      const elenco = [...campo.options].map(o => o.value).filter(Boolean);
      opzioni(campo, elenco, valore);
    } else {
      campo.value = valore;
    }
    campo.classList.add('da-controllare');
    compilati.push(etichetta);
  };
  metti('ddt', letti.ddt, 'N° DDT');
  metti('data', letti.data, 'data');
  metti('cliente', letti.cliente, 'cliente');
  metti('partenza', letti.partenza, 'partenza');
  metti('destinazione', letti.destinazione, 'destinazione');
  metti('trattore', letti.trattore, 'trattore');
  metti('rimorchio', letti.rimorchio, 'semirimorchio');
  metti('peso', letti.peso, 'peso');
  completaAutista();
  // Prezzo: se è vuoto, quello dell'ultimo viaggio con lo stesso cliente e la stessa destinazione
  const listino = prezzoDaListino({ cliente: campi.cliente.value, destinazione: campi.destinazione.value, id: idViaggio });
  if (listino != null && campi.prezzoTonnellata.value === '' && campi.importoCorpo.value === '') {
    campi.prezzoTonnellata.value = listino;
    campi.prezzoTonnellata.classList.add('da-controllare');
    compilati.push('prezzo (dall\'ultimo viaggio uguale)');
  }
  mostraImporto();

  const extra = [
    metodo === 'OCR' ? `Letta senza AI (${avviso}).` : '',
    letti.dubbi ? `Dubbi: ${letti.dubbi}.` : '',
    duplicatoDi({ id: idViaggio, ddt: campi.ddt.value }) ? avvisoDuplicato({ id: idViaggio, ddt: campi.ddt.value }) : '',
  ].filter(Boolean).join(' ');
  statoLettura(compilati.length
    ? `Ho letto: ${compilati.join(', ')}. Controlla i campi in giallo prima di salvare. ${extra}`.trim()
    : `Non ho trovato dati da riempire. Prova una foto più dritta e con più luce, oppure scrivili a mano. ${extra}`.trim(),
    compilati.length && !letti.dubbi ? 'ok' : 'errore');
}

document.getElementById('btn-nuovo-viaggio').addEventListener('click', () => apriModuloViaggio(null));


/* ======================================================================
   4. CARICA BOLLE: tante bolle insieme (lezione 11)
   ====================================================================== */
/*
  Scegli (o trascini sulla pagina) tutte le bolle arrivate: per ognuna nasce un viaggio "da controllare",
  la bolla viene allegata e letta, e i campi si riempiono. Poi le controlli una per una con
  "Conferma e passa alla prossima". Così da 10 bolle a 10 viaggi servono pochi tocchi.
*/

const LETTURE_IN_PARALLELO = 3;

function contestoLettura() {
  return {
    targhe: dati.mezzi.filter(m => m.tipo === 'trattore' || m.tipo === 'rimorchio').map(m => ({ targa: m.targa, tipo: m.tipo })),
    clienti: [...new Set([...dati.viaggi, ...dati.tratte].map(x => x.cliente).filter(Boolean))],
  };
}

// "DDT BRU 26-07238" e "ddtbru26-07238" sono lo stesso numero
function ddtNormale(ddt) {
  return String(ddt || '').toUpperCase().replace(/[\s.]/g, '');
}

function duplicatoDi(v) {
  const n = ddtNormale(v.ddt);
  return n ? dati.viaggi.find(x => x.id !== v.id && ddtNormale(x.ddt) === n) : null;
}

function avvisoDuplicato(v) {
  const altro = duplicatoDi(v);
  return altro ? `Attenzione: il DDT ${v.ddt} è già registrato nel viaggio del ${formattaData(altro.data)}${altro.cliente ? ' (' + altro.cliente + ')' : ''}.` : '';
}

function avvisiLettura(v) {
  return [v.dubbi ? `Dubbi: ${v.dubbi}` : '', avvisoDuplicato(v)].filter(Boolean).join(' ');
}

// Il prezzo €/t dell'ultimo viaggio con lo stesso cliente e la stessa destinazione
function prezzoDaListino(v) {
  const uguale = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  if (!v.cliente || !v.destinazione) return null;
  const precedente = dati.viaggi
    .filter(x => x.id !== v.id && x.prezzoTonnellata != null && uguale(x.cliente, v.cliente) && uguale(x.destinazione, v.destinazione))
    .sort((a, b) => (b.data || '').localeCompare(a.data || ''))[0];
  return precedente ? precedente.prezzoTonnellata : null;
}

// Mette in un viaggio i dati letti dalla bolla (solo nei campi vuoti) e si ricorda quali ha riempito
function applicaLettura(v, letti) {
  const riempiti = [];
  for (const campo of ['ddt', 'data', 'cliente', 'partenza', 'destinazione', 'trattore', 'rimorchio', 'peso']) {
    if (letti[campo] == null || letti[campo] === '') continue;
    if (campo !== 'data' && v[campo] != null && v[campo] !== '') continue;
    v[campo] = letti[campo];
    riempiti.push(campo);
  }
  // L'autista: quello assegnato al trattore
  if (!v.autista && v.trattore) {
    const t = dati.mezzi.find(m => m.targa === v.trattore);
    if (t?.autista) { v.autista = t.autista; riempiti.push('autista'); }
  }
  if (v.prezzoTonnellata == null && v.importoCorpo == null) {
    const prezzo = prezzoDaListino(v);
    if (prezzo != null) { v.prezzoTonnellata = prezzo; riempiti.push('prezzoTonnellata'); }
  }
  if (letti.merce && !v.note) v.note = letti.merce;
  v.letti = riempiti;
  v.dubbi = letti.dubbi || '';
}

function mostraAvanzamento(testo, tipo = 'in-corso') {
  const riga = document.getElementById('avanzamento-bolle');
  riga.textContent = testo;
  riga.className = 'stato-lettura ' + tipo;
  riga.hidden = !testo;
}

async function caricaBolle(files) {
  const elenco = [...files].filter(f => f.type.startsWith('image/') || f.type === 'application/pdf');
  if (!elenco.length) return mostraAvanzamento('Si possono caricare solo foto o PDF delle bolle.', 'errore');

  // Un viaggio per bolla, subito visibile in tabella come "da controllare"
  const oggi = new Date().toISOString().slice(0, 10);
  const lavori = elenco.map((file, i) => ({
    file,
    viaggio: { id: nuovoId(), data: oggi, stato: 'Consegnato', fatturato: false, daControllare: true,
               creato: new Date(Date.now() + i).toISOString(), letti: [], dubbi: 'Lettura in corso…' },
  }));
  lavori.forEach(l => dati.viaggi.push(l.viaggio));
  salvaDati();
  aggiornaTutto();
  scegliFiltroViaggi('da-controllare');

  let fatte = 0, conAI = 0, nonLette = 0, avvisoOCR = '';
  mostraAvanzamento(`Leggo ${elenco.length} bolle…`);
  const coda = [...lavori];
  async function lavoratore() {
    while (coda.length) {
      const { file, viaggio } = coda.shift();
      try {
        await aggiungiAllegato({ tipo: 'viaggio', id: viaggio.id }, 'Bolla (DDT)', file);
      } catch (errore) {
        viaggio.note = `Bolla non salvata: ${errore.message}`;
      }
      try {
        const { dati: letti, metodo, avviso } = await leggiBolla(file, contestoLettura());
        applicaLettura(viaggio, letti);
        if (metodo === 'AI') conAI++; else avvisoOCR = avviso;
      } catch (errore) {
        viaggio.dubbi = `Lettura non riuscita (${errore.message}): compila a mano guardando la bolla.`;
        nonLette++;
        avvisoOCR = errore.message;
      }
      fatte++;
      mostraAvanzamento(`Lette ${fatte} di ${elenco.length} bolle…`);
      salvaDati();
      aggiornaTutto();
    }
  }
  await Promise.all(Array.from({ length: Math.min(LETTURE_IN_PARALLELO, lavori.length) }, lavoratore));
  document.dispatchEvent(new CustomEvent('allegati-cambiati'));

  const senzaAI = fatte - conAI - nonLette;
  const note = [
    senzaAI ? `${senzaAI} letta senza AI` : '',
    nonLette ? `${nonLette} non letta, da compilare a mano` : '',
  ].filter(Boolean).join(', ');
  mostraAvanzamento(
    `Fatto: ${fatte} ${fatte === 1 ? 'bolla caricata' : 'bolle caricate'}${note ? ` (${note}${avvisoOCR ? ' — ' + avvisoOCR : ''})` : ''}. ` +
    'Ora controllale: tocca la prima riga e usa «Conferma e passa alla prossima».', note ? 'errore' : 'ok');
}

document.getElementById('input-carica-bolle').addEventListener('change', evento => {
  const files = [...evento.target.files];
  evento.target.value = '';
  caricaBolle(files);
});

// Sul PC puoi anche TRASCINARE le bolle (foto o PDF) sulla pagina Viaggi
const paginaViaggi = document.getElementById('vista-viaggi');
paginaViaggi.addEventListener('dragover', evento => {
  if (![...evento.dataTransfer.types].includes('Files')) return;
  evento.preventDefault();
  paginaViaggi.classList.add('trascina-qui');
});
paginaViaggi.addEventListener('dragleave', evento => {
  if (!paginaViaggi.contains(evento.relatedTarget)) paginaViaggi.classList.remove('trascina-qui');
});
paginaViaggi.addEventListener('drop', evento => {
  evento.preventDefault();
  paginaViaggi.classList.remove('trascina-qui');
  caricaBolle(evento.dataTransfer.files);
});


/* ---------- La bolla accanto ai campi, per controllare senza aprire file ---------- */

let indirizzoAnteprima = null;

async function mostraAnteprimaBolla(v) {
  const riquadro = document.getElementById('anteprima-bolla');
  if (indirizzoAnteprima) URL.revokeObjectURL(indirizzoAnteprima);
  indirizzoAnteprima = null;
  riquadro.innerHTML = '';
  dialogViaggio.classList.remove('con-anteprima');

  const bolla = (typeof allegatiDi === 'function' ? allegatiDi('viaggio', v.id) : [])
    .find(a => a.categoria === 'Bolla (DDT)') || allegatiDi('viaggio', v.id)[0];
  if (!bolla) return;
  dialogViaggio.classList.add('con-anteprima');
  riquadro.innerHTML = '<p class="tenue">Carico la bolla…</p>';
  const blob = await leggiFileAllegato(bolla.id).catch(() => null);
  if (viaggioInModifica?.id !== v.id) return;            // nel frattempo hai aperto un altro viaggio
  if (!blob) { riquadro.innerHTML = '<p class="tenue">Bolla non disponibile.</p>'; return; }
  indirizzoAnteprima = URL.createObjectURL(blob);
  riquadro.innerHTML = (bolla.tipoFile || blob.type) === 'application/pdf'
    ? `<iframe src="${indirizzoAnteprima}#view=FitH" title="Bolla"></iframe>`
    : `<img src="${indirizzoAnteprima}" alt="Bolla del viaggio">`;
  // Toccando l'immagine si apre grande nel visore
  riquadro.querySelector('img')?.addEventListener('click', () => apriAllegato(bolla));
}

// Dopo una foto caricata nel modulo, aggiorniamo anche l'anteprima
document.addEventListener('allegati-cambiati', () => {
  if (dialogViaggio.open && viaggioInModifica) mostraAnteprimaBolla(viaggioInModifica);
});

disegnaViaggi();
