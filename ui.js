/*
  ui.js — L'INTERFACCIA: tutto ciò che rende l'app comoda da usare, su PC e telefono.

    1. NAVIGAZIONE   → menu "Altro" sul telefono, pulsanti che portano a un'altra pagina
    2. PANORAMICA    → la pagina iniziale con la frase riassuntiva
    3. SCHEDA MEZZO  → la finestra che si apre toccando una targa
    4. TABELLE       → etichette per il telefono, ordinamento per colonna, ricerca
    5. AVVIO

  Questo file non salva dati: legge "dati" (app.js) e li mostra.
  Viene richiamato da aggiornaTutto() attraverso la funzione dopoDisegno().
*/


/* ======================================================================
   1. NAVIGAZIONE
   ====================================================================== */

const voci = document.querySelector('.voci');
const pulsanteAltro = document.getElementById('btn-altro');

function chiudiAltro() {
  voci.classList.remove('altro-aperto');
  pulsanteAltro.setAttribute('aria-expanded', 'false');
}

pulsanteAltro.addEventListener('click', evento => {
  evento.stopPropagation();
  const aperto = voci.classList.toggle('altro-aperto');
  pulsanteAltro.setAttribute('aria-expanded', String(aperto));
});

// Sul telefono le voci secondarie si impilano sopra la barra: a ognuna diciamo a che "piano" sta
// (style.css usa --piano per calcolare l'altezza). Così aggiungere una voce non richiede di toccare il CSS.
const secondarie = [...voci.querySelectorAll('.secondaria')];
secondarie.forEach((voce, i) => {
  voce.style.setProperty('--piano', secondarie.length - 1 - i);
  voce.classList.toggle('prima', i === 0);
  voce.classList.toggle('ultima', i === secondarie.length - 1);
});
document.addEventListener('click', evento => {
  if (!evento.target.closest('.voci')) chiudiAltro();
});

// Ogni cambio di pagina: chiude il menu "Altro" e torna in cima
document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
  chiudiAltro();
  window.scrollTo(0, 0);
}));

// Porta a una pagina come se avessi toccato la voce del menu
function vaiA(vista) {
  document.querySelector(`.tab[data-vista="${vista}"]`)?.click();
}
document.querySelectorAll('[data-vai]').forEach(b => b.addEventListener('click', () => vaiA(b.dataset.vai)));


/* --- Flotta: due schede, "Mezzi" (trattori + auto) e "Semirimorchi" ---
   Su PC le scegli anche dalle sottovoci del menu; sul telefono dalle schede in cima alla pagina.
   Mentre cerchi una targa si vedono tutte e due, così la trovi qualunque sia. */
let schedaFlotta = 'mezzi';
const ricercaFlotta = document.querySelector('#vista-mezzi input.cerca');

function mostraFlotta(scheda) {
  if (scheda) schedaFlotta = scheda;
  const cercando = ricercaFlotta.value.trim() !== '';
  document.querySelectorAll('[data-gruppo-flotta]').forEach(gruppo =>
    gruppo.hidden = !cercando && gruppo.dataset.gruppoFlotta !== schedaFlotta);
  document.querySelectorAll('.schede-pagina [data-flotta]').forEach(b =>
    b.setAttribute('aria-selected', String(b.dataset.flotta === schedaFlotta)));
  // La sottovoce del menu è evidenziata solo quando sei davvero nella pagina Flotta
  const inFlotta = !document.getElementById('vista-mezzi').classList.contains('nascosta');
  // Con la vista a schede conta il filtro scelto (Trattori → "Mezzi", Semirimorchi → "Semirimorchi")
  const aSchede = typeof vistaFlotta !== 'undefined' && vistaFlotta === 'schede';
  const corrente = aSchede ? { trattore: 'mezzi', rimorchio: 'semirimorchi' }[filtroFlotta] : schedaFlotta;
  document.querySelectorAll('.sottovoce').forEach(b =>
    b.classList.toggle('attiva', inFlotta && b.dataset.flotta === corrente));
  // Il numero di mezzi in ogni scheda
  const quanti = tipi => dati.mezzi.filter(m => tipi.includes(m.tipo)).length;
  document.getElementById('conta-scheda-mezzi').textContent = quanti(['trattore', 'auto']);
  document.getElementById('conta-scheda-semirimorchi').textContent = quanti(['rimorchio']);
}

document.querySelectorAll('[data-flotta]').forEach(b => b.addEventListener('click', () => {
  if (b.classList.contains('sottovoce')) vaiA('mezzi');
  mostraFlotta(b.dataset.flotta);
}));
ricercaFlotta.addEventListener('input', () => mostraFlotta());
document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => mostraFlotta()));

const NOME_AZIENDA_PREDEFINITO = 'ZUIN AUTOTRASPORTI SRL';

function mostraNomeAzienda() {
  const nome = impostazioni.nomeAzienda || NOME_AZIENDA_PREDEFINITO;
  document.getElementById('nome-azienda').textContent = nome;
  document.getElementById('nome-azienda-telefono').textContent = nome;
  document.title = `${nome} – Gestionale flotta`;
}


/* ======================================================================
   2. PANORAMICA
   ====================================================================== */

// "1 documento scaduto" / "3 documenti scaduti": l'italiano vuole il plurale giusto
function plurale(n, singolare, plurale) {
  return `${n} ${n === 1 ? singolare : plurale}`;
}

function quandoScade(s) {
  if (s.stato === 'da-inserire') return '<strong>manca la data</strong>';
  if (s.giorni < 0) return `<strong>scaduta da ${plurale(-s.giorni, 'giorno', 'giorni')}</strong>${formattaData(s.data)}`;
  if (s.giorni === 0) return `<strong>scade oggi</strong>${formattaData(s.data)}`;
  return `<strong>tra ${plurale(s.giorni, 'giorno', 'giorni')}</strong>${formattaData(s.data)}`;
}

// "tra 3 giorni" / "scaduta da 2 giorni": l'etichetta colorata a destra di ogni scadenza
function etichettaGiorni(s) {
  if (s.stato === 'da-inserire') return '<span class="pillola grigia">manca la data</span>';
  if (s.giorni < 0) return `<span class="pillola rossa">scaduta da ${plurale(-s.giorni, 'giorno', 'giorni')}</span>`;
  if (s.giorni === 0) return '<span class="pillola rossa">scade oggi</span>';
  return `<span class="pillola ${s.stato === 'ok' ? 'verde' : 'gialla'}">tra ${plurale(s.giorni, 'giorno', 'giorni')}</span>`;
}

// Le iniziali dell'autista nel cerchietto ("Mario Rossi" → "MR")
function iniziali(nome) {
  return (nome || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('');
}

function riferimentoPanoramica(s) {
  if (s.tipo === 'autista') return `<span class="cerchio-iniziali" aria-hidden="true">${esc(iniziali(s.riferimento))}</span>`;
  if (s.tipo === 'carta') return `<span class="cerchio-iniziali carta" aria-hidden="true">€</span>`;
  return targaHtml(s.riferimento, s.id);
}

// I gruppi di "Prossime scadenze": ogni scadenza finisce nel primo gruppo che la accetta
const GRUPPI_SCADENZE = [
  { titolo: 'Scadute', prendi: s => s.stato === 'scaduta' },
  { titolo: 'Entro 7 giorni', prendi: s => s.giorni != null && s.giorni <= 7 },
  { titolo: 'Entro 30 giorni', prendi: s => s.giorni != null && s.giorni <= 30 },
  { titolo: 'Più avanti', prendi: s => s.giorni != null },
  { titolo: 'Data da inserire', prendi: () => true },
];

const RIQUADRO_ICONE = {
  scaduti: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  scadenza: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bolle: '<path d="M6 2h9l5 5v15H6z"/><path d="M9 14l2 2 4-4"/>',
  euro: '<path d="M17 6a7 7 0 1 0 0 12M4 10h9M4 14h9"/>',
};

function riquadroDaFare({ tono, icona, etichetta, numero, sotto, azione }) {
  return `
    <button type="button" class="riquadro-da-fare ${tono}" data-azione-panoramica="${azione}">
      <span class="etichetta-da-fare"><svg viewBox="0 0 24 24" aria-hidden="true">${RIQUADRO_ICONE[icona]}</svg>${etichetta}</span>
      <span class="numero-da-fare">${numero}</span>
      <span class="sotto-da-fare">${sotto}</span>
    </button>`;
}

function disegnaPanoramica() {
  const oggi = new Date();
  const dataOggi = oggi.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  document.getElementById('data-oggi').textContent = dataOggi.charAt(0).toUpperCase() + dataOggi.slice(1);

  // --- Il saluto: cambia con l'ora, e usa il nome scritto nelle impostazioni ---
  const ora = oggi.getHours();
  const saluto = ora < 13 ? 'Buongiorno' : ora < 18 ? 'Buon pomeriggio' : 'Buonasera';
  document.getElementById('saluto').textContent = impostazioni.nomeUtente ? `${saluto}, ${impostazioni.nomeUtente}` : saluto;

  // --- La frase riassuntiva, sotto il saluto ---
  const scadenze = elencoScadenze();
  const conta = stato => scadenze.filter(s => s.stato === stato).length;
  const scadute = conta('scaduta'), inScadenza = conta('in-scadenza'), daInserire = conta('da-inserire');
  const parti = [];
  if (scadute) parti.push(plurale(scadute, 'documento scaduto', 'documenti scaduti'));
  if (inScadenza) parti.push(`${inScadenza} in scadenza`);
  if (daInserire) parti.push(`${daInserire} da completare`);
  let frase;
  if (!dati.mezzi.length && !dati.autisti.length) frase = 'Inizia importando il tuo file Excel da Dati e impostazioni.';
  else if (!parti.length) frase = 'Tutti i documenti sono in regola.';
  else frase = parti.length === 1 ? parti[0] + '.' : parti.slice(0, -1).join(', ') + ' e ' + parti.at(-1) + '.';
  document.getElementById('frase-situazione').textContent = frase.charAt(0).toUpperCase() + frase.slice(1);

  // --- I quattro riquadri "Da fare" ---
  const primaScaduta = scadenze.find(s => s.stato === 'scaduta');
  const inScad = scadenze.filter(s => s.stato === 'in-scadenza');
  const mezziInScad = inScad.filter(s => !['autista', 'carta'].includes(s.tipo)).length;
  const autistiInScad = inScad.filter(s => s.tipo === 'autista').length;
  const altriInScad = inScad.length - mezziInScad - autistiInScad;
  const daControllare = dati.viaggi.filter(v => v.daControllare).length;
  const fatturare = dati.viaggi.filter(daFatturare);
  const totaleFatturare = fatturare.reduce((t, v) => t + (importoViaggio(v) || 0), 0);
  const clientiFatturare = new Set(fatturare.map(v => v.cliente || '')).size;

  document.getElementById('riquadri-da-fare').innerHTML = [
    riquadroDaFare({
      tono: scadute ? 'rosso' : 'tranquillo', icona: 'scaduti', etichetta: 'Scaduti', numero: scadute, azione: 'scadenze',
      sotto: primaScaduta
        ? `${esc(primaScaduta.documento)} ${esc(primaScaduta.riferimento)}, da ${plurale(-primaScaduta.giorni, 'giorno', 'giorni')}`
        : 'Nessun documento scaduto',
    }),
    riquadroDaFare({
      tono: inScad.length ? 'giallo' : 'tranquillo', icona: 'scadenza', etichetta: 'In scadenza', numero: inScad.length, azione: 'scadenze',
      sotto: inScad.length
        ? [mezziInScad && plurale(mezziInScad, 'mezzo', 'mezzi'), autistiInScad && plurale(autistiInScad, 'autista', 'autisti'),
           altriInScad && plurale(altriInScad, 'carta', 'carte')].filter(Boolean).join(', ')
        : 'Niente nei prossimi giorni',
    }),
    riquadroDaFare({
      tono: daControllare ? 'blu-chiaro' : 'tranquillo', icona: 'bolle', etichetta: 'Bolle da controllare', numero: daControllare, azione: 'bolle',
      sotto: daControllare ? 'Lette in automatico, da confermare' : 'Nessuna bolla in attesa',
    }),
    riquadroDaFare({
      tono: 'blu-pieno', icona: 'euro', etichetta: 'Da fatturare', numero: formatoEuroTondo.format(totaleFatturare), azione: 'fatturare',
      sotto: fatturare.length
        ? `${plurale(fatturare.length, 'viaggio', 'viaggi')}, ${plurale(clientiFatturare, 'cliente', 'clienti')}`
        : 'Tutto fatturato',
    }),
  ].join('');

  // --- Prossime scadenze, raggruppate ---
  const urgenti = scadenze.filter(s => s.stato !== 'ok');
  const prossime = (urgenti.length ? urgenti : scadenze.filter(s => s.giorni != null)).slice(0, 8);
  const contenitore = document.getElementById('prossime-scadenze');
  if (!dati.mezzi.length && !dati.autisti.length) {
    contenitore.innerHTML = vuotoHtml('Ancora nessuna scadenza',
      'Importa il tuo file Excel oppure aggiungi un mezzo: le scadenze compaiono qui da sole.', 'Vai a Dati e impostazioni', 'dati');
  } else if (!prossime.length) {
    contenitore.innerHTML = '<p class="tutto-ok">Tutti i documenti sono in regola.</p>';
  } else {
    const gruppi = GRUPPI_SCADENZE.map(g => ({ ...g, voci: [] }));
    for (const s of prossime) gruppi.find(g => g.prendi(s)).voci.push(s);
    contenitore.innerHTML = gruppi.filter(g => g.voci.length).map(g => `
      <p class="sopratitolo">${g.titolo}</p>
      <ul class="elenco-scadenze">${g.voci.map(s => `
        <li>
          ${riferimentoPanoramica(s)}
          <span class="testo-scadenza"><strong>${esc(s.documento)}</strong>
            <span class="tenue">${s.tipo === 'autista' ? autistaHtml(s.riferimento, s.id) : esc(s.descrizione)}${s.data ? ' · ' + formattaData(s.data) : ''}</span></span>
          ${etichettaGiorni(s)}
        </li>`).join('')}
      </ul>`).join('') +
      (urgenti.length > prossime.length
        ? `<p class="altri"><button class="link" data-vai="dashboard">Altre ${urgenti.length - prossime.length} da vedere</button></p>` : '');
  }

  // --- Tonnellate degli ultimi 6 mesi (colonne in HTML: il mese in corso è più scuro) ---
  const mesi = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(oggi.getFullYear(), oggi.getMonth() - 11 + i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const tonnellate = mesi.map(m => dati.viaggi.filter(v => (v.data || '').startsWith(m)).reduce((t, v) => t + (v.peso || 0), 0));
  const ultimi6 = tonnellate.slice(6), primi6 = tonnellate.slice(0, 6);
  const somma = x => x.reduce((a, b) => a + b, 0);
  const grafico = document.getElementById('grafico-panoramica');
  if (!somma(ultimi6)) {
    grafico.innerHTML = vuotoHtml('Nessun viaggio negli ultimi mesi',
      'Carica le bolle dalla pagina Viaggi: qui vedrai quante tonnellate trasporti ogni mese.', 'Vai a Viaggi', 'viaggi');
  } else {
    const max = Math.max(...ultimi6);
    const variazione = somma(primi6) ? Math.round((somma(ultimi6) / somma(primi6) - 1) * 100) : null;
    grafico.innerHTML = `
      <p class="totale-grafico"><strong>${formatoNumero(somma(ultimi6))} t</strong>
        ${variazione == null ? '' : `<span class="${variazione >= 0 ? 'su' : 'giu'}">${variazione >= 0 ? '+' : ''}${variazione}%</span>
        <span class="tenue">rispetto ai 6 mesi prima</span>`}</p>
      <div class="colonnine" role="img" aria-label="Tonnellate per mese">
        ${ultimi6.map((t, i) => `<div class="colonnina${i === 5 ? ' attuale' : ''}" title="${nomeMese(mesi[6 + i])}: ${formatoNumero(t, 1)} t">
          <span class="valore-colonnina">${formatoNumero(t)}</span>
          <span class="barra-colonnina" style="height:${Math.max(2, t / max * 100)}%"></span></div>`).join('')}
      </div>
      <div class="mesi-colonnine">${mesi.slice(6).map((m, i) => `<span${i === 5 ? ' class="attuale"' : ''}>${nomeMese(m).slice(0, 3)}</span>`).join('')}</div>`;
  }

  // --- Ultimi viaggi ---
  const ultimiViaggi = [...dati.viaggi].sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.creato || 0) - (a.creato || 0)).slice(0, 4);
  document.getElementById('ultimi-viaggi').innerHTML = ultimiViaggi.length
    ? ultimiViaggi.map(v => {
        const imp = importoViaggio(v);
        return `<li>
          <span class="data-viaggio">${v.data ? formattaData(v.data).slice(0, 5) : '—'}</span>
          <span class="testo-viaggio"><strong>${esc(v.cliente || 'Cliente da inserire')}</strong>
            <span class="tenue">${esc(v.partenza || '?')} → ${esc(v.destinazione || '?')}</span>
            ${v.daControllare ? '<span class="pillola blu">da controllare</span>' : ''}</span>
          <span class="importo-viaggio">${imp == null ? '—' : formatoEuro.format(imp)}</span>
        </li>`;
      }).join('')
    : `<li class="vuoto-lista">${vuotoHtml('Nessun viaggio', 'Carica le bolle: ogni bolla diventa un viaggio.', 'Vai a Viaggi', 'viaggi')}</li>`;

  // --- Tratte del mese ---
  const meseISO = oggi.toISOString().slice(0, 7);
  const nomeDelMese = oggi.toLocaleDateString('it-IT', { month: 'long' });
  document.getElementById('titolo-mese').textContent = `Tratte di ${nomeDelMese}`;
  const delMese = dati.tratte.filter(t => t.data.startsWith(meseISO));
  let km = 0, ricavo = 0, margine = 0;
  for (const t of delMese) {
    const c = costiTratta(t);
    km += t.km;
    if (c.ricavo != null) { ricavo += c.ricavo; margine += c.margine; }
  }
  document.getElementById('cifre-mese').innerHTML = `
    <div><dt>Tratte</dt><dd>${delMese.length}</dd></div>
    <div><dt>Km</dt><dd>${formatoNumero(km)}</dd></div>
    <div><dt>Ricavo</dt><dd>${formatoEuro.format(ricavo)}</dd></div>
    <div><dt>Margine</dt><dd class="${margine < 0 ? 'negativo' : ''}">${formatoEuro.format(margine)}</dd></div>`;
  const ultime = [...dati.tratte].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 3);
  document.getElementById('ultime-tratte').innerHTML = ultime.length
    ? ultime.map(t => `<li><span>${esc(nomeBreve(t.partenza))} → ${esc(nomeBreve(t.arrivo))}</span>
        <span>${formattaData(t.data)}</span></li>`).join('')
    : `<li><span class="tenue">Le tratte salvate dalla pagina Percorso compaiono qui.</span></li>`;

  // --- Flotta ---
  const inServizio = tipo => dati.mezzi.filter(m => m.tipo === tipo && !STATI_ESCLUSI.includes(m.stato)).length;
  const totale = tipo => dati.mezzi.filter(m => m.tipo === tipo && m.stato !== 'Venduto').length;
  document.getElementById('cifre-flotta').innerHTML = `
    <div><dt>Trattori in servizio</dt><dd>${inServizio('trattore')} su ${totale('trattore')}</dd></div>
    <div><dt>Semirimorchi in servizio</dt><dd>${inServizio('rimorchio')} su ${totale('rimorchio')}</dd></div>
    <div><dt>Autisti attivi</dt><dd>${dati.autisti.filter(a => a.stato === 'Attivo').length}</dd></div>
    ${totale('auto') ? `<div><dt>Auto aziendali</dt><dd>${totale('auto')}</dd></div>` : ''}`;
  const fermi = dati.mezzi.filter(m => m.stato === 'Fermo' || m.stato === 'In manutenzione');
  document.getElementById('mezzi-fermi').innerHTML = fermi
    .map(m => `<li><span>${targaHtml(m.targa, m.id)}</span><span>${esc(m.stato)}</span></li>`).join('');

  // --- I numerini nel menu: scadute (rosse) o in scadenza (gialle); bolle da controllare ---
  const menuScadenze = document.getElementById('menu-scadenze');
  menuScadenze.textContent = scadute || inScadenza || '';
  menuScadenze.classList.toggle('giallo', !scadute && inScadenza > 0);
  document.getElementById('menu-viaggi').textContent = daControllare || '';
}

// Una pagina o un riquadro vuoto: un'icona, una frase e il pulsante per riempirlo
function vuotoHtml(titolo, testo, pulsante, vai) {
  return `<div class="vuoto-gentile">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/></svg>
    <strong>${titolo}</strong><span>${testo}</span>
    ${pulsante ? `<button type="button" class="secondario piccolo" data-vai-vuoto="${vai}">${pulsante}</button>` : ''}
  </div>`;
}

// I riquadri "Da fare" e i pulsanti dentro i riquadri vuoti (disegnati dopo: un solo ascoltatore)
document.addEventListener('click', evento => {
  const vuoto = evento.target.closest('[data-vai-vuoto]');
  if (vuoto) vaiA(vuoto.dataset.vaiVuoto);
});
document.getElementById('vista-panoramica').addEventListener('click', evento => {
  const r = evento.target.closest('[data-azione-panoramica]');
  if (!r) return;
  const azione = r.dataset.azionePanoramica;
  if (azione === 'scadenze') vaiA('dashboard');
  if (azione === 'bolle') { vaiA('viaggi'); scegliVistaViaggi('elenco'); scegliFiltroViaggi('da-controllare'); }
  if (azione === 'fatturare') { vaiA('viaggi'); scegliVistaViaggi('fatturazione'); }
});

// "Carica bolle" dalla Panoramica: porta su Viaggi e carica lì
document.querySelector('#vista-panoramica .scegli-bolle').addEventListener('change', evento => {
  const files = [...evento.target.files];
  evento.target.value = '';
  vaiA('viaggi');
  caricaBolle(files);
});


// Accesso: "Mostra" fa vedere la password mentre la scrivi (utile sul telefono)
document.getElementById('btn-mostra-password').addEventListener('click', evento => {
  const campo = document.querySelector('#form-accesso [name=password]');
  const visibile = campo.type === 'password';
  campo.type = visibile ? 'text' : 'password';
  evento.currentTarget.textContent = visibile ? 'Nascondi' : 'Mostra';
  evento.currentTarget.setAttribute('aria-pressed', String(visibile));
});

/* --- "Salvato ✓": compare in basso dopo ogni modifica e sparisce da solo ---
   Se salvi tante cose di fila (es. 10 bolle), compare una volta sola, alla fine. */
let attesaSalvato = null, chiusuraSalvato = null;
function avvisoSalvato() {
  clearTimeout(attesaSalvato);
  attesaSalvato = setTimeout(() => {
    const avviso = document.getElementById('avviso-salvato');
    avviso.hidden = false;
    avviso.classList.remove('esce');
    clearTimeout(chiusuraSalvato);
    chiusuraSalvato = setTimeout(() => {
      avviso.classList.add('esce');
      setTimeout(() => { avviso.hidden = true; }, 250);
    }, 2000);
  }, 300);
}

// "Fotografa bolla" (telefono): la foto diventa un viaggio da controllare, come con "Carica bolle"
document.getElementById('input-fotografa-bolla').addEventListener('change', evento => {
  const files = [...evento.target.files];
  evento.target.value = '';
  if (!files.length) return;
  vaiA('viaggi');
  caricaBolle(files);
});


/* ======================================================================
   3. SCHEDA MEZZO
   ====================================================================== */

const dialogScheda = document.getElementById('dialog-scheda');

function apriScheda(id, sezione) {
  const m = dati.mezzi.find(x => x.id === id);
  if (!m) return;

  const tipo = { trattore: 'Trattore', auto: 'Auto aziendale' }[m.tipo] || `Semirimorchio ${m.tipoRimorchio || ''}`.trim();
  const descrizione = [tipo, [m.marca, m.modello].filter(Boolean).join(' '), m.anno].filter(Boolean).join(', ');

  // Documenti con il loro stato, calcolato con le stesse regole della pagina Scadenze
  const documenti = DOCUMENTI[m.tipo].map(doc => {
    const data = m.scadenze[doc.chiave];
    let badge;
    if (!data) badge = doc.facoltativo ? '<span class="tenue">non inserita</span>' : '<span class="badge da-inserire">Da inserire</span>';
    else {
      const stato = statoScadenza(giorniMancanti(data), doc.preavviso);
      badge = `<span class="badge ${stato}">${ETICHETTE_STATO[stato]}</span>`;
    }
    return `<li><span>${doc.nome}</span><span class="data">${data ? formattaData(data) : ''}</span>${badge}</li>`;
  }).join('');

  const misure = m.altezza || m.larghezza || m.lunghezza
    ? `${numero(m.altezza)} × ${numero(m.larghezza)} × ${numero(m.lunghezza)} m` : '—';
  const dettagli = [
    ['Marca', m.marca], ['Modello', m.modello], ['Anno', m.anno], ['Telaio', m.telaio],
    m.tipo === 'trattore' && ['Autista', m.autista],
    m.tipo === 'rimorchio' && ['Tipo', m.tipoRimorchio],
    m.tipo !== 'auto' && ['Massa complessiva', m.massa ? `${numero(m.massa)} t` : ''],
    m.tipo !== 'auto' && ['Altezza × larghezza × lunghezza', misure],
    ['Note', m.note],
  ].filter(Boolean).map(([nome, valore]) => `<div><dt>${nome}</dt><dd>${esc(valore || '—')}</dd></div>`).join('');

  // Le tratte salvate in cui compare questa targa
  const tratte = dati.tratte
    .filter(t => t.trattore === m.targa || t.rimorchio === m.targa)
    .sort((a, b) => b.data.localeCompare(a.data));
  const kmTotali = tratte.reduce((somma, t) => somma + t.km, 0);
  const elencoTratte = tratte.length
    ? `<p class="tenue">${plurale(tratte.length, 'tratta salvata', 'tratte salvate')}, ${formatoNumero(kmTotali)} km in tutto.</p>
       <ul class="elenco-tratte">${tratte.slice(0, 5).map(t => `<li><span>${esc(nomeBreve(t.partenza))} → ${esc(nomeBreve(t.arrivo))}</span>
         <span>${formattaData(t.data)}, ${formatoNumero(t.km)} km</span></li>`).join('')}</ul>`
    : '<p class="tenue">Nessuna tratta salvata con questo mezzo.</p>';

  document.getElementById('contenuto-scheda').innerHTML = `
    <div class="scheda-testa">
      <span class="targa grande"><span class="targa-ue" aria-hidden="true">I</span><span class="targa-testo">${esc(m.targa)}</span></span>
      <div>
        <div>${badgeStato(m.stato)}</div>
        <div class="sotto">${esc(descrizione)}</div>
      </div>
      <div class="barra chiudi">
        <button type="button" class="secondario" id="scheda-modifica">Modifica</button>
        <button type="button" class="secondario" id="scheda-chiudi" aria-label="Chiudi">✕</button>
      </div>
    </div>
    <div class="scheda-corpo">
      <!-- La foto viene caricata da foto.js (arriva un attimo dopo, perché IndexedDB è asincrono) -->
      <div class="foto-mezzo" id="foto-mezzo"></div>
      <section><h3>Scadenze</h3><ul class="documenti-mezzo">${documenti}</ul></section>
      <section><h3>Libretto e documenti</h3><div id="allegati-scheda"></div></section>
      <section><h3>Dati del mezzo</h3><dl class="dati-mezzo">${dettagli}</dl></section>
      <section><h3>Tratte</h3>${elencoTratte}</section>
    </div>`;

  document.getElementById('scheda-chiudi').addEventListener('click', () => dialogScheda.close());
  document.getElementById('scheda-modifica').addEventListener('click', () => {
    dialogScheda.close();
    apriModuloMezzo(m);
  });
  dialogScheda.showModal();
  mostraFotoScheda(m);
  sezioneAllegati(document.getElementById('allegati-scheda'), 'mezzo', m.id);
  if (sezione === 'documenti') vaiAiDocumenti();
}

// Aperta dal pulsante "Documenti": scorre la scheda fino all'elenco dei file
function vaiAiDocumenti() {
  document.getElementById('allegati-scheda').closest('section').scrollIntoView({ block: 'start' });
}

// Lo stato di un documento con scadenza, come etichetta colorata (usato dalle schede mezzo e autista)
function badgeDocumento(data, doc) {
  if (!data) return doc.facoltativo ? '<span class="tenue">non inserita</span>' : '<span class="badge da-inserire">Da inserire</span>';
  const stato = statoScadenza(giorniMancanti(data), doc.preavviso);
  return `<span class="badge ${stato}">${ETICHETTE_STATO[stato]}</span>`;
}


/* ---------- Scheda dell'autista ---------- */

function apriSchedaAutista(id, sezione) {
  const a = dati.autisti.find(x => x.id === id);
  if (!a) return;

  const scadenze = DOCUMENTI.autista.map(doc => {
    const data = a.scadenze[doc.chiave];
    return `<li><span>${doc.nome}</span><span class="data">${data ? formattaData(data) : ''}</span>${badgeDocumento(data, doc)}</li>`;
  }).join('');

  const mezzi = dati.mezzi.filter(m => m.autista === a.nome).map(m => targaHtml(m.targa, m.id)).join(' ');
  const carte = (dati.carte || []).filter(c => c.assegnata === `autista:${a.id}`).map(c => esc(c.fornitore)).join(', ');
  const telefono = a.telefono
    ? `<a href="tel:${esc(a.telefono.replace(/\s/g, ''))}">${esc(a.telefono)}</a>` : '—';
  const dettagli = [
    ['Telefono', telefono], ['N° patente', esc(a.numeroPatente || '—')], ['N° carta tachigrafica', esc(a.numeroCarta || '—')],
    ['Mezzo', mezzi || '—'], ['Carte carburante', carte || '—'], ['Note', esc(a.note || '—')],
  ].map(([nome, valore]) => `<div><dt>${nome}</dt><dd>${valore}</dd></div>`).join('');

  document.getElementById('contenuto-scheda').innerHTML = `
    <div class="scheda-testa">
      <span class="nome-autista grande">${esc(a.nome)}</span>
      <div><div>${badgeStato(a.stato)}</div><div class="sotto">Autista</div></div>
      <div class="barra chiudi">
        <button type="button" class="secondario" id="scheda-modifica">Modifica</button>
        <button type="button" class="secondario" id="scheda-chiudi" aria-label="Chiudi">✕</button>
      </div>
    </div>
    <div class="scheda-corpo">
      <section><h3>Scadenze</h3><ul class="documenti-mezzo">${scadenze}</ul></section>
      <section><h3>Documenti</h3><div id="allegati-scheda"></div></section>
      <section><h3>Dati</h3><dl class="dati-mezzo">${dettagli}</dl></section>
    </div>`;

  document.getElementById('scheda-chiudi').addEventListener('click', () => dialogScheda.close());
  document.getElementById('scheda-modifica').addEventListener('click', () => {
    dialogScheda.close();
    apriModuloAutista(a);
  });
  dialogScheda.showModal();
  sezioneAllegati(document.getElementById('allegati-scheda'), 'autista', a.id);
  if (sezione === 'documenti') vaiAiDocumenti();
}

document.addEventListener('click', evento => {
  const nome = evento.target.closest('[data-scheda-autista]');
  if (nome) apriSchedaAutista(nome.dataset.schedaAutista);
});

// Un solo ascoltatore per tutte le targhe della pagina, anche quelle disegnate dopo
document.addEventListener('click', evento => {
  const targa = evento.target.closest('button.targa[data-scheda]');
  if (targa) apriScheda(targa.dataset.scheda);
});

// La scheda si chiude anche toccando fuori dalla finestra
dialogScheda.addEventListener('click', evento => { if (evento.target === dialogScheda) dialogScheda.close(); });


/* ======================================================================
   4. TABELLE
   ====================================================================== */

// Sul telefono ogni cella mostra il nome della sua colonna (style.css lo legge da data-label)
function etichettaCelle(tabella) {
  const intestazioni = [...tabella.querySelectorAll('thead th')].map(th => th.textContent.trim());
  tabella.querySelectorAll('tbody tr').forEach(riga => {
    if (riga.cells.length !== intestazioni.length) return;   // riga "vuota" con colspan
    [...riga.cells].forEach((cella, i) => {
      cella.dataset.label = intestazioni[i];
      // cella senza dato ("—" o "— × — × —"): sul telefono la nascondiamo
      cella.classList.toggle('cella-vuota', /^[—×\s]*$/.test(cella.textContent) && !cella.querySelector('button'));
    });
  });
}

// Valore con cui ordinare una cella: un numero se possibile, altrimenti il testo
function valoreCella(cella) {
  const grezzo = cella.dataset.ordina ?? cella.textContent.trim();
  if (grezzo === '' || grezzo === '—') return null;
  const data = grezzo.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (data) return Number(data[3] + data[2] + data[1]);
  const pulito = grezzo.replace(/[€\s]/g, '');
  if (/^-?\d+(\.\d+)?$/.test(pulito)) return Number(pulito);                       // 12.5 (da data-ordina)
  if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$/.test(pulito)) {               // 1.234,50 (formato italiano)
    return Number(pulito.replace(/\./g, '').replace(',', '.'));
  }
  return grezzo.toLowerCase();
}

function ordinaTabella(tabella, indice, verso) {
  const corpo = tabella.tBodies[0];
  const righe = [...corpo.rows].filter(r => !r.querySelector('td.vuoto'));
  righe.sort((a, b) => {
    const va = valoreCella(a.cells[indice]), vb = valoreCella(b.cells[indice]);
    if (va === null) return 1;                               // le celle vuote sempre in fondo
    if (vb === null) return -1;
    const confronto = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
    return verso === 'su' ? confronto : -confronto;
  });
  righe.forEach(r => corpo.append(r));                       // "append" di una riga esistente la sposta in fondo
}

function preparaOrdinamento(tabella) {
  tabella.querySelectorAll('thead th').forEach((th, indice) => {
    if (!th.textContent.trim() || th.classList.contains('ordinabile')) return;
    th.classList.add('ordinabile');
    th.addEventListener('click', () => {
      const verso = th.dataset.verso === 'su' ? 'giu' : 'su';
      tabella.querySelectorAll('th').forEach(altro => delete altro.dataset.verso);
      th.dataset.verso = verso;
      ordinaTabella(tabella, indice, verso);
    });
  });
}

// Dopo che una tabella è stata ridisegnata, rimettiamo l'ordine scelto
function riapplicaOrdinamento(tabella) {
  const th = tabella.querySelector('th[data-verso]');
  if (th) ordinaTabella(tabella, [...th.parentNode.children].indexOf(th), th.dataset.verso);
}

// Ricerca: nasconde le righe che non contengono il testo cercato
function applicaRicerca(campo) {
  const testo = campo.value.trim().toLowerCase();
  document.querySelectorAll(`${campo.dataset.cerca} tbody tr`).forEach(riga => {
    if (riga.querySelector('td.vuoto')) return;
    riga.classList.toggle('nascosta-ricerca', Boolean(testo) && !riga.textContent.toLowerCase().includes(testo));
  });
}
document.querySelectorAll('input.cerca').forEach(campo => campo.addEventListener('input', () => applicaRicerca(campo)));


/* ======================================================================
   5. AVVIO
   ====================================================================== */

// Chiamata da aggiornaTutto() ogni volta che i dati cambiano
function dopoDisegno() {
  disegnaPanoramica();
  mostraContatti();                    // es. dopo aver importato un backup
  document.querySelectorAll('.contenitore-tabella table').forEach(tabella => {
    preparaOrdinamento(tabella);
    riapplicaOrdinamento(tabella);
    etichettaCelle(tabella);
  });
  document.querySelectorAll('input.cerca').forEach(applicaRicerca);
  mostraFlotta();
}

// Anche il filtro "Da sistemare / Tutte" ridisegna la tabella: rimettiamo etichette e ricerca
document.getElementById('filtro-stato').addEventListener('change', dopoDisegno);

mostraNomeAzienda();
dopoDisegno();
