/*
  flotta-schede.js — LA FLOTTA A SCHEDE (lezione 13).

  Nella pagina Flotta ogni mezzo diventa una scheda: foto grande, targa, modello, autista
  e le scadenze a semaforo (verde = a posto, giallo = in scadenza, rosso = scaduta).
  In alto i filtri rapidi (Tutti, Trattori, Semirimorchi, Auto, Da sistemare) e
  l'interruttore "Schede / Tabella": la tabella di prima resta, per chi la preferisce.

  Questo file non salva dati sui mezzi: li legge da "dati" (app.js).
  I pulsanti Documenti e Modifica li gestisce già app.js (ascolta tutta la pagina Flotta).
*/

const CHIAVE_VISTA_FLOTTA = 'gestionale-flotta-vista-flotta';
let vistaFlotta = localStorage.getItem(CHIAVE_VISTA_FLOTTA) || 'schede';
let filtroFlotta = 'tutti';

const FILTRI_FLOTTA = [
  { id: 'tutti', nome: 'Tutti', prendi: () => true },
  { id: 'trattore', nome: 'Trattori', prendi: m => m.tipo === 'trattore' },
  { id: 'rimorchio', nome: 'Semirimorchi', prendi: m => m.tipo === 'rimorchio' },
  { id: 'auto', nome: 'Auto', prendi: m => m.tipo === 'auto' },
  { id: 'problemi', nome: 'Da sistemare', prendi: m => gravitaMezzo(m) < 3 },
];

const NOME_TIPO_SCHEDA = { trattore: 'Trattore', rimorchio: 'Semirimorchio', auto: 'Auto aziendale' };


/* ======================================================================
   1. LO STATO DEI DOCUMENTI DI UN MEZZO
   ====================================================================== */

// Per ogni documento: { nome, stato, giorni }. Le date facoltative mancanti non contano.
function documentiDelMezzo(m) {
  return DOCUMENTI[m.tipo].flatMap(doc => {
    const data = m.scadenze[doc.chiave];
    const nome = doc.nome.replace(' (taratura)', '').replace('Cronotachigrafo', 'Tachigrafo');
    if (!data) return doc.facoltativo ? [] : [{ nome, stato: 'da-inserire', giorni: null }];
    const giorni = giorniMancanti(data);
    return [{ nome, stato: statoScadenza(giorni, doc.preavviso), giorni }];
  });
}

// 0 = qualcosa è scaduto, 1 = in scadenza, 2 = manca una data, 3 = tutto a posto (serve per ordinare)
function gravitaMezzo(m) {
  if (STATI_ESCLUSI.includes(m.stato)) return 4;
  return Math.min(3, ...documentiDelMezzo(m).map(d => URGENZA[d.stato]));
}

function pillolaDocumento(d) {
  if (d.stato === 'ok') return `<span class="pillola verde">✓ ${d.nome}</span>`;
  if (d.stato === 'da-inserire') return `<span class="pillola grigia">${d.nome} da inserire</span>`;
  if (d.stato === 'scaduta') return `<span class="pillola rossa">! ${d.nome} scaduta da ${d.giorni === -1 ? '1 giorno' : -d.giorni + ' gg'}</span>`;
  return `<span class="pillola gialla">${d.nome} ${d.giorni === 0 ? 'scade oggi' : `tra ${d.giorni} gg`}</span>`;
}


/* ======================================================================
   2. LE SCHEDE
   ====================================================================== */

function schedaMezzoHtml(m) {
  const fermo = STATI_ESCLUSI.includes(m.stato);
  const gravita = gravitaMezzo(m);
  const modello = [[m.marca, m.modello].filter(Boolean).join(' '), m.anno].filter(Boolean).join(' · ');
  let sotto = '';
  if (m.tipo === 'trattore') sotto = m.autista ? `autista ${esc(m.autista)}` : 'autista da assegnare';
  if (m.tipo === 'rimorchio') sotto = esc(m.tipoRimorchio || '');
  const pillole = fermo ? badgeStato(m.stato) : documentiDelMezzo(m).map(pillolaDocumento).join('');

  return `
    <article class="scheda-flotta${gravita === 0 ? ' con-scaduti' : ''}${fermo ? ' spenta' : ''}">
      <button type="button" class="foto-scheda" data-apri-mezzo="${m.id}" data-foto="${m.id}" aria-label="Apri la scheda di ${esc(m.targa)}">
        <span class="foto-segnaposto">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 16V7h11v9M13 10h4l4 4v2h-8"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/></svg>
          Aggiungi una foto
        </span>
      </button>
      <div class="corpo-scheda-flotta">
        <div class="riga-targa">${targaHtml(m.targa, m.id)}<span class="tenue">${NOME_TIPO_SCHEDA[m.tipo]}</span></div>
        <div class="modello-scheda">
          <strong>${esc(modello) || 'Modello da inserire'}</strong>
          ${sotto ? `<span class="tenue">${sotto}</span>` : ''}
          ${!fermo && m.stato && m.stato !== 'Attivo' ? badgeStato(m.stato) : ''}
        </div>
        <div class="pillole">${pillole}</div>
        <div class="azioni-scheda-flotta">
          ${pulsanteDocumenti('mezzo', m.id)}
          <button class="secondario piccolo" data-azione="modifica" data-id="${m.id}">Modifica</button>
        </div>
      </div>
    </article>`;
}

function disegnaSchedeFlotta() {
  const filtri = document.getElementById('filtri-flotta');
  const griglia = document.getElementById('griglia-schede-flotta');
  if (!filtri || !griglia) return;

  const visibili = dati.mezzi;
  filtri.innerHTML = FILTRI_FLOTTA.map(f => {
    const quanti = visibili.filter(f.prendi).length;
    if (f.id === 'problemi' && !quanti) return '';
    return `<button type="button" class="filtro-pillola${f.id === 'problemi' ? ' allarme' : ''}" data-filtro-flotta="${f.id}"
      aria-pressed="${f.id === filtroFlotta}">${f.nome} · ${quanti}</button>`;
  }).join('');

  if (!dati.mezzi.length) {
    griglia.innerHTML = `<div class="riquadro intera-griglia">${vuotoHtml('Ancora nessun mezzo',
      'Aggiungi il primo mezzo con il pulsante qui sopra, oppure importa il tuo file Excel.', 'Vai a Dati e impostazioni', 'dati')}</div>`;
    return;
  }

  const filtro = FILTRI_FLOTTA.find(f => f.id === filtroFlotta) || FILTRI_FLOTTA[0];
  const testo = document.querySelector('#vista-mezzi input.cerca').value.trim().toLowerCase();
  const elenco = dati.mezzi
    .filter(filtro.prendi)
    .filter(m => !testo || [m.targa, m.marca, m.modello, m.autista, m.tipoRimorchio, NOME_TIPO_SCHEDA[m.tipo]]
      .join(' ').toLowerCase().includes(testo))
    .sort((a, b) => gravitaMezzo(a) - gravitaMezzo(b) || a.targa.localeCompare(b.targa));

  const tipoNuovo = ['rimorchio', 'auto'].includes(filtroFlotta) ? filtroFlotta : 'trattore';
  const nomeNuovo = { trattore: 'un mezzo', rimorchio: 'un semirimorchio', auto: "un'auto" }[tipoNuovo];
  griglia.innerHTML = (elenco.length
    ? elenco.map(schedaMezzoHtml).join('')
    : `<p class="tenue intera-griglia">Nessun mezzo corrisponde${testo ? ` a «${esc(testo)}»` : ''}.</p>`) + `
    <button type="button" class="scheda-aggiungi" data-aggiungi-mezzo="${tipoNuovo}">
      <span class="piu" aria-hidden="true">+</span>
      <strong>Aggiungi ${nomeNuovo}</strong>
      <span>Targa, libretto e scadenze: bastano due minuti</span>
    </button>`;

  caricaFotoSchede();
  if (typeof mostraFlotta === 'function') mostraFlotta();   // evidenzia la sottovoce giusta nel menu
}


/* ======================================================================
   3. LE FOTO NELLE SCHEDE
   ====================================================================== */

// Indirizzi delle foto già lette (id mezzo → indirizzo, oppure null se non ha foto):
// così ridisegnare la pagina non rilegge ogni volta le foto dal disco o dal database.
const fotoSchede = new Map();

async function caricaFotoSchede() {
  if (typeof leggiFoto !== 'function') return;
  for (const riquadro of document.querySelectorAll('#griglia-schede-flotta [data-foto]')) {
    const id = riquadro.dataset.foto;
    // La chiave comprende la versione: se la foto cambia su un altro dispositivo, la rileggiamo
    const chiave = `${id}|${dati.mezzi.find(m => m.id === id)?.foto}`;
    if (!fotoSchede.has(chiave)) {
      fotoSchede.set(chiave, null);
      try {
        const blob = await leggiFoto(id);
        if (blob) fotoSchede.set(chiave, URL.createObjectURL(blob));
      } catch (errore) { console.error(errore); }
    }
    const indirizzo = fotoSchede.get(chiave);
    if (indirizzo && riquadro.isConnected) {
      riquadro.classList.add('con-foto');
      riquadro.innerHTML = `<img src="${indirizzo}" alt="" loading="lazy">`;
    }
  }
}

// foto.js avvisa quando una foto cambia o viene tolta: la rileggiamo
document.addEventListener('foto-cambiata', evento => {
  for (const [chiave, indirizzo] of fotoSchede) {
    if (!chiave.startsWith(evento.detail + '|')) continue;
    if (indirizzo) URL.revokeObjectURL(indirizzo);
    fotoSchede.delete(chiave);
  }
  disegnaSchedeFlotta();
});


/* ======================================================================
   4. SCHEDE O TABELLA, FILTRI, PULSANTI
   ====================================================================== */

function scegliVistaFlotta(vista) {
  vistaFlotta = vista;
  try { localStorage.setItem(CHIAVE_VISTA_FLOTTA, vista); } catch {}
  document.querySelectorAll('#viste-flotta button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vistaFlotta === vista)));
  document.querySelectorAll('[data-parte-flotta]').forEach(el => { el.hidden = el.dataset.parteFlotta !== vista; });
  if (vista === 'schede') disegnaSchedeFlotta();
}

document.getElementById('viste-flotta').addEventListener('click', evento => {
  const b = evento.target.closest('[data-vista-flotta]');
  if (b) scegliVistaFlotta(b.dataset.vistaFlotta);
});

document.getElementById('filtri-flotta').addEventListener('click', evento => {
  const b = evento.target.closest('[data-filtro-flotta]');
  if (!b) return;
  filtroFlotta = b.dataset.filtroFlotta;
  disegnaSchedeFlotta();
});

document.getElementById('griglia-schede-flotta').addEventListener('click', evento => {
  const foto = evento.target.closest('[data-apri-mezzo]');
  if (foto) apriScheda(foto.dataset.apriMezzo);
  const nuovo = evento.target.closest('[data-aggiungi-mezzo]');
  if (nuovo) apriModuloMezzo(null, nuovo.dataset.aggiungiMezzo);
});

document.getElementById('btn-nuovo-mezzo-flotta').addEventListener('click', () =>
  apriModuloMezzo(null, ['rimorchio', 'auto'].includes(filtroFlotta) ? filtroFlotta : 'trattore'));

document.querySelector('#vista-mezzi input.cerca').addEventListener('input', () => {
  if (vistaFlotta === 'schede') disegnaSchedeFlotta();
});

// Le sottovoci del menu (Mezzi / Semirimorchi) scelgono anche il filtro delle schede
document.querySelectorAll('.sottovoce[data-flotta]').forEach(b => b.addEventListener('click', () => {
  filtroFlotta = b.dataset.flotta === 'semirimorchi' ? 'rimorchio' : 'trattore';
  disegnaSchedeFlotta();
}));

scegliVistaFlotta(vistaFlotta);
