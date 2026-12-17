/*
  pagine-schede.js — SCADENZE A LINEA DEL TEMPO E AUTISTI A SCHEDE (lezione 14).

    1. SCADENZE  → le scadenze messe in fila per periodo (scadute, questa settimana, entro 30 giorni…)
    2. AUTISTI   → una scheda per autista: telefono, mezzo, patente / CQC / carta tachigrafica a semaforo
    3. AVVIO

  In entrambe le pagine c'è l'interruttore per tornare alla tabella di prima;
  l'app si ricorda la scelta (localStorage, solo su questo dispositivo).
  Questo file legge i dati e li mostra: non salva niente.
*/

function vistaRicordata(chiave, predefinita) {
  try { return localStorage.getItem(chiave) || predefinita; } catch { return predefinita; }
}
function ricordaVista(chiave, valore) {
  try { localStorage.setItem(chiave, valore); } catch {}
}

// Interruttore a due posizioni: segna il pulsante premuto e mostra la parte giusta della pagina
function preparaInterruttore(idGruppo, attributo, chiave, predefinita, ridisegna) {
  let vista = vistaRicordata(chiave, predefinita);
  const applica = () => {
    document.querySelectorAll(`#${idGruppo} button`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === vista)));
    document.querySelectorAll(`[${attributo}]`).forEach(el => { el.hidden = el.getAttribute(attributo) !== vista; });
    ridisegna();
  };
  document.getElementById(idGruppo).addEventListener('click', evento => {
    const b = evento.target.closest('button[data-vista]');
    if (!b) return;
    vista = b.dataset.vista;
    ricordaVista(chiave, vista);
    applica();
  });
  applica();
  return () => vista;
}

// Il testo scritto nella ricerca di una pagina, in minuscolo
function testoCercato(selettore) {
  return (document.querySelector(`input.cerca[data-cerca="${selettore}"]`)?.value || '').trim().toLowerCase();
}


/* ======================================================================
   1. SCADENZE A LINEA DEL TEMPO
   ====================================================================== */

const PERIODI = [
  { titolo: 'Scadute', prendi: s => s.giorni != null && s.giorni < 0 },
  { titolo: 'Questa settimana', prendi: s => s.giorni != null && s.giorni <= 7 },
  { titolo: 'Entro 30 giorni', prendi: s => s.giorni != null && s.giorni <= 30 },
  { titolo: 'Entro 3 mesi', prendi: s => s.giorni != null && s.giorni <= 90 },
  { titolo: 'Più avanti', prendi: s => s.giorni != null },
  { titolo: 'Data da inserire', prendi: () => true },
];

function dataTappa(iso) {
  if (!iso) return '<strong>?</strong><span>senza data</span>';
  const d = new Date(iso + 'T12:00:00');
  const mese = d.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '');
  const anno = d.getFullYear() !== new Date().getFullYear() ? ` ${String(d.getFullYear()).slice(2)}` : '';
  return `<strong>${d.getDate()}</strong><span>${mese}${anno}</span>`;
}

function disegnaLineaTempo() {
  const contenitore = document.getElementById('linea-tempo');
  if (!contenitore) return;
  const tutte = elencoScadenze();
  const filtro = document.getElementById('filtro-stato').value;
  const testo = testoCercato('#vista-dashboard');
  const visibili = (filtro === 'tutte' ? tutte : tutte.filter(s => s.stato !== 'ok'))
    .filter(s => !testo || `${s.riferimento} ${s.descrizione} ${s.documento}`.toLowerCase().includes(testo))
    // in ordine di data; quelle senza data in fondo
    .sort((a, b) => (a.giorni ?? 1e9) - (b.giorni ?? 1e9));

  if (!visibili.length) {
    contenitore.innerHTML = `<div class="riquadro">${tutte.length === 0
      ? vuotoHtml('Nessuna scadenza', 'Aggiungi mezzi e autisti, oppure importa il tuo file Excel.', 'Vai a Dati e impostazioni', 'dati')
      : testo ? vuotoHtml('Nessuna scadenza trovata', `Niente corrisponde a «${esc(testo)}».`)
      : '<p class="tutto-ok">Nessuna scadenza urgente: è tutto in regola.</p>'}</div>`;
    return;
  }

  const gruppi = PERIODI.map(p => ({ ...p, voci: [] }));
  for (const s of visibili) gruppi.find(g => g.prendi(s)).voci.push(s);

  contenitore.innerHTML = gruppi.filter(g => g.voci.length).map(g => `
    <section class="periodo">
      <h2 class="titolo-periodo">${g.titolo} <span class="conta-periodo">${g.voci.length}</span></h2>
      <ol class="linea">${g.voci.map(s => `
        <li class="tappa ${s.stato}">
          <div class="data-tappa">${dataTappa(s.data)}</div>
          <span class="punto" aria-hidden="true"></span>
          <div class="corpo-tappa">
            <span class="riferimento-tappa">${riferimentoHtml(s)}</span>
            <span class="testo-tappa"><strong>${esc(s.documento)}</strong><span class="tenue">${esc(s.descrizione)}${s.data ? ' · ' + formattaData(s.data) : ''}</span></span>
          </div>
          ${etichettaGiorni(s)}
        </li>`).join('')}
      </ol>
    </section>`).join('');
}


/* ======================================================================
   2. AUTISTI A SCHEDE
   ====================================================================== */

function schedaAutistaHtml(a) {
  const spento = STATI_ESCLUSI.includes(a.stato);
  const targhe = dati.mezzi.filter(m => m.autista === a.nome).map(m => targaHtml(m.targa, m.id)).join(' ');
  const carte = (dati.carte || []).filter(c => c.assegnata === `autista:${a.id}`).map(c => esc(c.fornitore)).join(', ');
  // Le facoltative (carta d'identità, ADR…) compaiono solo se hanno una data
  const daMostrare = DOCUMENTI.autista.filter(doc => !doc.facoltativo || a.scadenze[doc.chiave]);
  const documenti = daMostrare.map(doc => {
    const data = a.scadenze[doc.chiave];
    let pillola;
    if (!data) pillola = '<span class="pillola grigia">da inserire</span>';
    else {
      const giorni = giorniMancanti(data);
      const stato = statoScadenza(giorni, doc.preavviso);
      pillola = etichettaGiorni({ stato, giorni, data });
      if (stato === 'ok') pillola = '<span class="pillola verde">✓ in regola</span>';
    }
    return `<li><span class="nome-doc">${doc.nome}</span><span class="data-doc">${data ? formattaData(data) : '—'}</span>${pillola}</li>`;
  }).join('');
  const peggiore = Math.min(3, ...daMostrare.map(doc => {
    const data = a.scadenze[doc.chiave];
    return data ? URGENZA[statoScadenza(giorniMancanti(data), doc.preavviso)] : 2;
  }));

  return `
    <article class="scheda-autista${!spento && peggiore === 0 ? ' con-scaduti' : ''}${spento ? ' spenta' : ''}">
      <div class="testa-autista">
        <span class="cerchio-iniziali grande" aria-hidden="true">${esc(iniziali(a.nome))}</span>
        <div class="nome-e-stato">
          ${autistaHtml(a.nome, a.id)}
          ${a.stato && a.stato !== 'Attivo' ? badgeStato(a.stato) : ''}
        </div>
      </div>
      <div class="contatti-autista">
        ${a.telefono
          ? `<a class="telefono-autista" href="tel:${esc(a.telefono.replace(/\s/g, ''))}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>${esc(a.telefono)}</a>`
          : '<span class="tenue">Telefono da inserire</span>'}
        <span class="mezzo-autista">${targhe || '<span class="tenue">Nessun mezzo</span>'}</span>
      </div>
      <ul class="documenti-autista">${documenti}</ul>
      ${carte ? `<p class="tenue carte-autista">Carte carburante: ${carte}</p>` : ''}
      <div class="azioni-scheda-flotta">
        ${pulsanteDocumenti('autista', a.id)}
        <button class="secondario piccolo" data-azione="modifica" data-id="${a.id}">Modifica</button>
      </div>
    </article>`;
}

function disegnaSchedeAutisti() {
  const griglia = document.getElementById('griglia-autisti');
  if (!griglia) return;
  const testo = testoCercato('#vista-autisti');
  const elenco = dati.autisti
    .filter(a => !testo || [a.nome, a.telefono, ...dati.mezzi.filter(m => m.autista === a.nome).map(m => m.targa)]
      .join(' ').toLowerCase().includes(testo))
    .sort((a, b) => STATI_ESCLUSI.includes(a.stato) - STATI_ESCLUSI.includes(b.stato) || a.nome.localeCompare(b.nome));

  if (!dati.autisti.length) {
    griglia.innerHTML = `<div class="riquadro intera-griglia">${vuotoHtml('Ancora nessun autista',
      'Aggiungi il primo con il pulsante qui sotto, oppure importa il tuo file Excel.')}</div>` + schedaAggiungiAutista();
    return;
  }
  griglia.innerHTML = (elenco.length ? elenco.map(schedaAutistaHtml).join('')
    : `<p class="tenue intera-griglia">Nessun autista corrisponde a «${esc(testo)}».</p>`) + schedaAggiungiAutista();
}

function schedaAggiungiAutista() {
  return `<button type="button" class="scheda-aggiungi bassa" data-aggiungi-autista>
    <span class="piu" aria-hidden="true">+</span>
    <strong>Aggiungi un autista</strong>
    <span>Nome, telefono e le date di patente, CQC e carta</span>
  </button>`;
}

document.getElementById('griglia-autisti').addEventListener('click', evento => {
  if (evento.target.closest('[data-aggiungi-autista]')) return apriModuloAutista(null);
  const pulsante = evento.target.closest('button[data-azione]');
  if (!pulsante) return;
  const autista = dati.autisti.find(a => a.id === pulsante.dataset.id);
  if (pulsante.dataset.azione === 'documenti') apriSchedaAutista(autista.id, 'documenti');
  if (pulsante.dataset.azione === 'modifica') apriModuloAutista(autista);
});


/* ======================================================================
   2b. TRATTE A SCHEDE
   ====================================================================== */

// Le quattro voci del costo netto, come nel foglio TRATTE (gasolio e pedaggio senza IVA)
function vociCostoTratta(t) {
  const iva = 1 + t.tariffe.iva / 100;
  const c = costiTratta(t);
  return [
    { nome: 'Gasolio', classe: 'gasolio', valore: c.costoGasolio / iva },
    { nome: 'Pedaggio', classe: 'pedaggio', valore: c.pedaggio / iva },
    { nome: 'Autista', classe: 'autista', valore: t.ore * t.tariffe.costoAutistaOra },
    { nome: 'Manutenzione', classe: 'manutenzione', valore: t.km * t.tariffe.manutenzioneKm },
  ];
}

function schedaTrattaHtml(t) {
  const c = costiTratta(t);
  const voci = vociCostoTratta(t);
  const totale = voci.reduce((x, v) => x + v.valore, 0) || 1;
  const d = new Date(t.data + 'T12:00:00');
  const mezzi = [t.trattore, t.rimorchio].filter(Boolean).map(tg => targaHtml(tg, idDaTarga(tg))).join(' ');
  return `
    <article class="scheda-tratta">
      <div class="testa-tratta">
        <span class="data-tratta">${d.getDate()} ${d.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '')} ${d.getFullYear()}</span>
        <strong class="cliente-tratta">${esc(t.cliente) || '<span class="tenue">Cliente da inserire</span>'}</strong>
      </div>
      <div class="percorso-tratta">
        <span class="segno-partenza" aria-hidden="true"></span>
        <span class="luogo">${esc(nomeBreve(t.partenza))}</span>
        <span class="km-tratta">${formatoNumero(t.km)} km</span>
        <span class="segno-arrivo" aria-hidden="true"></span>
        <span class="luogo">${esc(nomeBreve(t.arrivo))}</span>
      </div>
      ${t.tappe?.length ? `<p class="tenue via-tratta">via ${esc(t.tappe.map(nomeBreve).join(', '))}</p>` : ''}
      <div class="mezzi-tratta">${mezzi}<span class="tenue">${formatoNumero(t.carico, 1)} t · ${formatoNumero(t.ore, 1)} h · ${formatoNumero(t.litri)} l</span></div>
      <div class="costi-tratta">
        <div class="barra-costi" role="img" aria-label="Divisione del costo netto">
          ${voci.map(v => `<span class="${v.classe}" style="width:${v.valore / totale * 100}%" title="${v.nome}: ${formatoEuro.format(v.valore)}"></span>`).join('')}
        </div>
        <ul class="legenda-costi">${voci.map(v => `<li><span class="quadratino ${v.classe}" aria-hidden="true"></span>${v.nome} <strong>${formatoEuro.format(v.valore)}</strong></li>`).join('')}</ul>
        ${t.pedaggioReale != null ? `<p class="tenue nota-pedaggio">Pedaggio vero ${formatoEuro.format(t.pedaggioReale)} · stima HERE ${formatoEuro.format(t.pedaggioStimato)}</p>` : ''}
      </div>
      <dl class="numeri-tratta">
        <div><dt>Costo netto</dt><dd>${formatoEuro.format(c.costoNetto)}</dd></div>
        <div><dt>Ricavo</dt><dd>${c.ricavo == null ? '—' : formatoEuro.format(c.ricavo)}</dd></div>
        <div><dt>Margine</dt><dd class="${classeMargine(c.margine)}">${c.margine == null ? 'senza prezzo' : formatoEuro.format(c.margine)}</dd></div>
      </dl>
      <div class="azioni-scheda-flotta">
        <button class="secondario piccolo" data-azione="modifica" data-id="${t.id}">Modifica</button>
        <button class="secondario piccolo pericolo" data-azione="elimina" data-id="${t.id}">Elimina</button>
      </div>
    </article>`;
}

function disegnaSchedeTratte() {
  const griglia = document.getElementById('griglia-tratte');
  if (!griglia) return;
  if (!dati.tratte.length) {
    griglia.innerHTML = `<div class="riquadro">${vuotoHtml('Nessuna tratta salvata',
      'Calcola un percorso e premi «Salva tratta»: qui vedi costi, ricavo e margine di ogni viaggio.', 'Calcola un percorso', 'percorso')}</div>`;
    return;
  }
  const testo = testoCercato('#vista-tratte');
  const elenco = [...dati.tratte]
    .filter(t => !testo || [t.cliente, t.partenza, t.arrivo, ...(t.tappe || []), t.trattore, t.rimorchio, t.note].join(' ').toLowerCase().includes(testo))
    .sort((a, b) => b.data.localeCompare(a.data));
  griglia.innerHTML = elenco.length ? elenco.map(schedaTrattaHtml).join('')
    : `<p class="tenue">Nessuna tratta corrisponde a «${esc(testo)}».</p>`;
}

// Modifica / Elimina: gli stessi di tratte.js, che ascolta solo la tabella
document.getElementById('griglia-tratte').addEventListener('click', evento => {
  const pulsante = evento.target.closest('button[data-azione]');
  if (!pulsante) return;
  const tratta = dati.tratte.find(t => t.id === pulsante.dataset.id);
  if (pulsante.dataset.azione === 'modifica') apriModificaTratta(tratta);
  if (pulsante.dataset.azione === 'elimina' &&
      confirm(`Eliminare la tratta ${nomeBreve(tratta.partenza)} → ${nomeBreve(tratta.arrivo)} del ${formattaData(tratta.data)}?`)) {
    dati.tratte = dati.tratte.filter(t => t !== tratta);
    salvaDati();
    aggiornaTutto();
  }
});


/* ======================================================================
   3. AVVIO
   ====================================================================== */

const vistaScadenze = preparaInterruttore('viste-scadenze', 'data-parte-scadenze',
  'gestionale-flotta-vista-scadenze', 'tempo', () => disegnaLineaTempo());
const vistaAutisti = preparaInterruttore('viste-autisti', 'data-parte-autisti',
  'gestionale-flotta-vista-autisti', 'schede', () => disegnaSchedeAutisti());
const vistaTratte = preparaInterruttore('viste-tratte', 'data-parte-tratte',
  'gestionale-flotta-vista-tratte', 'schede', () => disegnaSchedeTratte());

// Chiamata da aggiornaTutto() (app.js) quando i dati cambiano
function disegnaPagineSchede() {
  if (vistaScadenze() === 'tempo') disegnaLineaTempo();
  if (vistaAutisti() === 'schede') disegnaSchedeAutisti();
  if (vistaTratte() === 'schede') disegnaSchedeTratte();
}

document.getElementById('filtro-stato').addEventListener('change', disegnaLineaTempo);
document.querySelector('input.cerca[data-cerca="#vista-dashboard"]').addEventListener('input', disegnaLineaTempo);
document.querySelector('input.cerca[data-cerca="#vista-autisti"]').addEventListener('input', disegnaSchedeAutisti);
document.querySelector('input.cerca[data-cerca="#vista-tratte"]').addEventListener('input', disegnaSchedeTratte);

disegnaPagineSchede();
if (typeof disegnaCarte === 'function') disegnaCarte();
if (typeof disegnaModulistica === 'function') disegnaModulistica();
