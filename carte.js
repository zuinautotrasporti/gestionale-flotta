/*
  carte.js — LE CARTE CARBURANTE, tutte in un posto, divise per fornitore.

  Una carta è: { id, fornitore, numero, assegnata, scadenza, stato, note }
  "assegnata" dice a chi è data la carta, con una sola stringa:
    'mezzo:<id del mezzo>'  oppure  'autista:<id dell'autista>'  oppure  ''  (non assegnata)
  Così un campo solo può puntare a due tipi diversi di cose.

  La scadenza delle carte attive compare anche nella pagina Scadenze (vedi DOCUMENTI.carta in app.js).
  Il PIN non si salva: un gestionale non è il posto giusto.
*/

// Fornitori comuni, proposti mentre scrivi (si può scrivere anche un nome diverso)
const FORNITORI_NOTI = ['DKV', 'UTA', 'Eni', 'Q8', 'IP', 'Esso', 'Tamoil', 'Shell', 'AS24', 'Telepass'];

const dialogCarta = document.getElementById('dialog-carta');
const formCarta = document.getElementById('form-carta');
let cartaInModifica = null;


/* ---------- A chi è assegnata ---------- */

function assegnatarioHtml(assegnata) {
  const [tipo, id] = (assegnata || '').split(':');
  if (tipo === 'mezzo') {
    const m = dati.mezzi.find(x => x.id === id);
    return m ? targaHtml(m.targa, m.id) : '—';
  }
  if (tipo === 'autista') {
    const a = dati.autisti.find(x => x.id === id);
    return a ? autistaHtml(a.nome, a.id) : '—';
  }
  return '<span class="tenue">Non assegnata</span>';
}

// Il menu "Assegnata a": trattori e auto, poi autisti
function opzioniAssegnazione(attuale) {
  const mezzi = dati.mezzi.filter(m => m.tipo !== 'rimorchio' && m.stato !== 'Venduto')
    .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.targa.localeCompare(b.targa));
  const autisti = dati.autisti.filter(a => a.stato === 'Attivo').sort((a, b) => a.nome.localeCompare(b.nome));
  return `
    <option value="">Non assegnata</option>
    <optgroup label="Mezzi">${mezzi.map(m =>
      `<option value="mezzo:${m.id}" ${attuale === 'mezzo:' + m.id ? 'selected' : ''}>${esc(m.targa)} (${NOMI_TIPO[m.tipo].toLowerCase()})</option>`).join('')}</optgroup>
    <optgroup label="Autisti">${autisti.map(a =>
      `<option value="autista:${a.id}" ${attuale === 'autista:' + a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</optgroup>`;
}


/* ---------- La pagina: un gruppo per fornitore ---------- */

function statoCartaHtml(c) {
  const classe = { Attiva: 'ok', Bloccata: 'scaduta' }[c.stato] || 'inattivo';
  let scadenza = '';
  if (c.scadenza && c.stato === 'Attiva') {
    const stato = statoScadenza(giorniMancanti(c.scadenza), DOCUMENTI.carta[0].preavviso);
    if (stato !== 'ok') scadenza = ` <span class="badge ${stato}">${ETICHETTE_STATO[stato]}</span>`;
  }
  return `<span class="badge ${classe}">${esc(c.stato)}</span>${scadenza}`;
}

// Ogni fornitore ha sempre lo stesso colore (scelto dal nome), così le carte si riconoscono a colpo d'occhio
const COLORI_CARTA = ['#1C3F6E', '#0F5257', '#3B2F63', '#6B2737', '#2F4A2A', '#3A3F45', '#7A4B12'];
function coloreFornitore(nome) {
  let somma = 0;
  for (const lettera of (nome || '').toUpperCase()) somma = (somma * 31 + lettera.charCodeAt(0)) % 997;
  return COLORI_CARTA[somma % COLORI_CARTA.length];
}

// "7034123412341234" → "7034 1234 1234 1234"
function numeroCartaLeggibile(numero) {
  const cifre = (numero || '').replace(/\s/g, '');
  return cifre ? cifre.match(/.{1,4}/g).join(' ') : 'Numero da inserire';
}

// A chi è data, in chiaro (sulla faccia scura della carta niente pulsanti: solo testo e targa)
function assegnatarioSullaCarta(assegnata) {
  const [tipo, id] = (assegnata || '').split(':');
  if (tipo === 'mezzo') {
    const m = dati.mezzi.find(x => x.id === id);
    if (m) return targaHtml(m.targa, m.id);
  }
  if (tipo === 'autista') {
    const a = dati.autisti.find(x => x.id === id);
    if (a) return `<span class="nome-sulla-carta">${esc(a.nome)}</span>`;
  }
  return '<span class="nome-sulla-carta tenue-carta">Non assegnata</span>';
}

function testoAssegnatario(assegnata) {
  const [tipo, id] = (assegnata || '').split(':');
  if (tipo === 'mezzo') return dati.mezzi.find(x => x.id === id)?.targa || '';
  if (tipo === 'autista') return dati.autisti.find(x => x.id === id)?.nome || '';
  return '';
}

function cartaHtml(c) {
  let avviso = '';
  if (c.scadenza && c.stato === 'Attiva') {
    const giorni = giorniMancanti(c.scadenza);
    const stato = statoScadenza(giorni, DOCUMENTI.carta[0].preavviso);
    if (stato !== 'ok') avviso = etichettaGiorni({ stato, giorni });
  }
  const scade = c.scadenza ? `${c.scadenza.slice(5, 7)}/${c.scadenza.slice(2, 4)}` : '—';
  return `
    <article class="carta-carburante${c.stato === 'Attiva' ? '' : ' spenta'}" style="--colore-carta: ${coloreFornitore(c.fornitore)}">
      <div class="faccia-carta">
        <div class="riga-alta-carta">
          <span class="fornitore-carta">${esc(c.fornitore || 'Carta')}</span>
          ${c.stato === 'Attiva' ? '' : `<span class="stato-sulla-carta">${esc(c.stato)}</span>`}
        </div>
        <span class="chip-carta" aria-hidden="true"></span>
        <span class="numero-carta grande">${esc(numeroCartaLeggibile(c.numero))}</span>
        <div class="riga-bassa-carta">
          <span><small>Assegnata a</small>${assegnatarioSullaCarta(c.assegnata)}</span>
          <span class="scade-carta"><small>Scade</small>${scade}</span>
        </div>
      </div>
      <div class="sotto-carta">
        ${avviso}${c.note ? `<span class="tenue nota-carta">${esc(c.note)}</span>` : ''}
        <span class="spazio"></span>
        <button class="secondario piccolo" data-azione-carta="modifica" data-id="${c.id}">Modifica</button>
        <button class="secondario piccolo pericolo" data-azione-carta="elimina" data-id="${c.id}" aria-label="Elimina la carta ${esc(c.fornitore)} ${esc(c.numero)}">Elimina</button>
      </div>
    </article>`;
}

function disegnaCarte() {
  const contenitore = document.getElementById('elenco-carte');
  const carte = dati.carte;

  document.getElementById('conta-carte').textContent = carte.length
    ? `${carte.filter(c => c.stato === 'Attiva').length} attive su ${carte.length}` : '';

  if (!carte.length) {
    contenitore.innerHTML = `<div class="riquadro">${vuotoHtml('Nessuna carta carburante',
      'Aggiungi le carte con il pulsante qui sopra: le trovi divise per fornitore, con a chi sono assegnate e quando scadono.')}</div>`;
    return;
  }

  const testo = (document.querySelector('input.cerca[data-cerca="#vista-carte"]')?.value || '').trim().toLowerCase();
  const trovate = carte.filter(c => !testo ||
    [c.fornitore, c.numero, (c.numero || '').replace(/\s/g, ''), testoAssegnatario(c.assegnata), c.note, c.stato]
      .join(' ').toLowerCase().includes(testo));
  if (!trovate.length) {
    contenitore.innerHTML = `<p class="tenue">Nessuna carta corrisponde a «${esc(testo)}».</p>`;
    return;
  }

  // Raggruppiamo per fornitore: { DKV: [carta, carta], UTA: [...] }
  const gruppi = {};
  for (const c of trovate) (gruppi[c.fornitore || 'Senza fornitore'] ??= []).push(c);

  contenitore.innerHTML = Object.keys(gruppi).sort().map(fornitore => {
    const elenco = gruppi[fornitore].sort((a, b) =>
      (a.stato !== 'Attiva') - (b.stato !== 'Attiva') || (a.numero || '').localeCompare(b.numero || ''));
    return `
      <div class="titolo-sezione">
        <h2>${esc(fornitore)} <span class="tenue">${elenco.length === 1 ? '1 carta' : elenco.length + ' carte'}</span></h2>
      </div>
      <div class="griglia-carte">${elenco.map(cartaHtml).join('')}</div>`;
  }).join('');
}

document.querySelector('input.cerca[data-cerca="#vista-carte"]').addEventListener('input', disegnaCarte);


/* ---------- Aggiungere e modificare ---------- */

function apriModuloCarta(carta) {
  cartaInModifica = carta;
  formCarta.reset();
  document.getElementById('titolo-form-carta').textContent = carta ? 'Modifica carta' : 'Nuova carta carburante';

  // Fornitori suggeriti: quelli noti più quelli che hai già usato
  const fornitori = [...new Set([...FORNITORI_NOTI, ...dati.carte.map(c => c.fornitore).filter(Boolean)])].sort();
  document.getElementById('elenco-fornitori').innerHTML = fornitori.map(f => `<option value="${esc(f)}">`).join('');

  const campi = formCarta.elements;
  campi.assegnata.innerHTML = opzioniAssegnazione(carta?.assegnata || '');
  if (carta) {
    for (const nome of ['fornitore', 'numero', 'scadenza', 'stato', 'note']) campi[nome].value = carta[nome] || '';
  }
  dialogCarta.showModal();
}

formCarta.addEventListener('submit', evento => {
  evento.preventDefault();
  const campi = formCarta.elements;
  const carta = {
    id: cartaInModifica?.id ?? nuovoId(),
    fornitore: campi.fornitore.value.trim(),
    numero: campi.numero.value.trim(),
    assegnata: campi.assegnata.value,
    scadenza: campi.scadenza.value,
    stato: campi.stato.value,
    note: campi.note.value.trim(),
  };
  if (cartaInModifica) dati.carte[dati.carte.indexOf(cartaInModifica)] = carta;
  else dati.carte.push(carta);
  salvaDati();
  aggiornaTutto();
  dialogCarta.close();
});

document.getElementById('btn-nuova-carta').addEventListener('click', () => apriModuloCarta(null));

document.getElementById('elenco-carte').addEventListener('click', evento => {
  const pulsante = evento.target.closest('[data-azione-carta]');
  if (!pulsante) return;
  const carta = dati.carte.find(c => c.id === pulsante.dataset.id);
  if (pulsante.dataset.azioneCarta === 'modifica') apriModuloCarta(carta);
  if (pulsante.dataset.azioneCarta === 'elimina' && confirm(`Eliminare la carta ${carta.fornitore} ${carta.numero}?`)) {
    dati.carte = dati.carte.filter(c => c !== carta);
    salvaDati();
    aggiornaTutto();
  }
});

// Il primo disegno lo fa pagine-schede.js: usa vuotoHtml ed etichettaGiorni di ui.js, che arriva dopo
