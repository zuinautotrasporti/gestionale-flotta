/*
  viaggi-riepilogo.js — FATTURAZIONE, EXCEL E STATISTICHE DEI VIAGGI (lezione 12).

  La pagina Viaggi ha tre viste, scelte dai pulsanti in alto:
    - Elenco        → la tabella di sempre (viaggi.js), con il filtro per mese per ritrovare le bolle
    - Fatturazione  → quanto c'è da fatturare, cliente per cliente; "Segna fatturati"; Excel
    - Statistiche   → tonnellate per mese, importo per cliente, viaggi per trattore

  Tutto si calcola dai viaggi salvati: qui non si salva niente di nuovo,
  tranne il segno "fatturato" quando premi "Segna fatturati".
*/

let vistaViaggi = 'elenco';


/* ======================================================================
   1. LE TRE VISTE
   ====================================================================== */

function scegliVistaViaggi(vista) {
  vistaViaggi = vista;
  document.querySelectorAll('#viste-viaggi button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === vista)));
  document.querySelectorAll('#vista-viaggi [data-parte]').forEach(el => { el.hidden = el.dataset.parte !== vista; });
  disegnaRiepilogoViaggi();
}

document.getElementById('viste-viaggi').addEventListener('click', evento => {
  const b = evento.target.closest('button[data-vista]');
  if (b) scegliVistaViaggi(b.dataset.vista);
});

// "2026-12" → "Dicembre 2026"
function nomeMese(chiave) {
  const [a, m] = chiave.split('-').map(Number);
  const testo = new Date(a, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  return testo.charAt(0).toUpperCase() + testo.slice(1);
}

function mesiDeiViaggi() {
  return [...new Set(dati.viaggi.map(v => (v.data || '').slice(0, 7)).filter(Boolean))].sort().reverse();
}

// Riempie un menu dei mesi tenendo la scelta fatta
function riempiMesi(select, primaVoce) {
  const scelto = select.value;
  select.innerHTML = `<option value="">${primaVoce}</option>` +
    mesiDeiViaggi().map(m => `<option value="${m}"${m === scelto ? ' selected' : ''}>${nomeMese(m)}</option>`).join('');
}


/* ======================================================================
   2. FATTURAZIONE
   ====================================================================== */

// I viaggi da considerare: consegnati e non fatturati, eventualmente di un solo mese
function viaggiDaFatturare(mese) {
  return dati.viaggi.filter(v => daFatturare(v) && (!mese || (v.data || '').startsWith(mese)));
}

function raggruppaPerCliente(viaggi) {
  const gruppi = new Map();
  for (const v of viaggi) {
    const nome = v.cliente || 'Senza cliente';
    if (!gruppi.has(nome)) gruppi.set(nome, { cliente: nome, viaggi: [], tonnellate: 0, importo: 0, senzaPrezzo: 0 });
    const g = gruppi.get(nome);
    g.viaggi.push(v);
    g.tonnellate += v.peso || 0;
    const imp = importoViaggio(v);
    if (imp == null) g.senzaPrezzo++; else g.importo += imp;
  }
  return [...gruppi.values()].sort((a, b) => b.importo - a.importo);
}

function disegnaFatturazione() {
  const selMese = document.getElementById('mese-fatturazione');
  riempiMesi(selMese, 'Tutto il da fatturare');
  const viaggi = viaggiDaFatturare(selMese.value);
  const gruppi = raggruppaPerCliente(viaggi);
  const totale = gruppi.reduce((s, g) => s + g.importo, 0);
  const daControllare = viaggi.filter(v => v.daControllare).length;

  document.getElementById('sintesi-fatturazione').innerHTML = viaggi.length
    ? `<strong>${formatoEuro.format(totale)}</strong> da fatturare in ${viaggi.length} ${viaggi.length === 1 ? 'viaggio' : 'viaggi'}, ` +
      `${gruppi.length} ${gruppi.length === 1 ? 'cliente' : 'clienti'}.` +
      (daControllare ? ` <span class="badge in-scadenza">${daControllare} bolle ancora da controllare</span>` : '')
    : 'Niente da fatturare in questo periodo.';

  const corpo = document.getElementById('tabella-fatturazione');
  corpo.innerHTML = gruppi.length ? gruppi.map(g => `
    <tr>
      <td><strong>${esc(g.cliente)}</strong></td>
      <td data-ordina="${g.viaggi.length}">${g.viaggi.length}</td>
      <td data-ordina="${g.tonnellate}">${formatoNumero(g.tonnellate, 2)}</td>
      <td data-ordina="${g.importo}">${formatoEuro.format(g.importo)}${g.senzaPrezzo
        ? ` <span class="badge in-scadenza" title="Viaggi senza prezzo: l'importo non li comprende">${g.senzaPrezzo} senza prezzo</span>` : ''}</td>
      <td class="azioni">
        <button type="button" class="secondario piccolo" data-excel-cliente="${esc(g.cliente)}">Excel</button>
        <button type="button" class="piccolo" data-fattura-cliente="${esc(g.cliente)}">Segna fatturati</button>
      </td>
    </tr>`).join('')
    : '<tr><td colspan="5" class="vuoto">Nessun viaggio consegnato da fatturare.</td></tr>';
}

document.getElementById('mese-fatturazione').addEventListener('change', () => { disegnaFatturazione(); dopoDisegno(); });

document.getElementById('tabella-fatturazione').addEventListener('click', evento => {
  const mese = document.getElementById('mese-fatturazione').value;
  const perCliente = nome => viaggiDaFatturare(mese).filter(v => (v.cliente || 'Senza cliente') === nome);

  const excel = evento.target.closest('[data-excel-cliente]');
  if (excel) {
    const nome = excel.dataset.excelCliente;
    esportaExcel(perCliente(nome), `fatturare-${nome}-${mese || 'tutto'}`);
  }

  const fattura = evento.target.closest('[data-fattura-cliente]');
  if (fattura) {
    const nome = fattura.dataset.fatturaCliente;
    const elenco = perCliente(nome);
    const totale = elenco.reduce((s, v) => s + (importoViaggio(v) || 0), 0);
    if (!confirm(`Segnare come fatturati ${elenco.length} viaggi di ${nome} (${formatoEuro.format(totale)})?`)) return;
    elenco.forEach(v => { v.fatturato = true; });
    salvaDati();
    aggiornaTutto();
  }
});

document.getElementById('btn-excel-fatturazione').addEventListener('click', () => {
  const mese = document.getElementById('mese-fatturazione').value;
  esportaExcel(viaggiDaFatturare(mese), `da-fatturare-${mese || 'tutto'}`);
});


/* ======================================================================
   3. EXCEL (con SheetJS, la stessa libreria che legge il tuo file)
   ====================================================================== */

function esportaExcel(viaggi, nomeFile) {
  if (typeof XLSX === 'undefined') return alert('La libreria Excel non è stata caricata: controlla la connessione e ricarica la pagina.');
  if (!viaggi.length) return alert('Non ci sono viaggi da esportare.');
  const ordinati = [...viaggi].sort((a, b) => (a.data || '').localeCompare(b.data || ''));

  // Foglio 1: un viaggio per riga. Date e numeri restano numeri, così in Excel si possono sommare.
  const intestazione = ['Data', 'N° DDT', 'Cliente', 'Partenza', 'Destinazione', 'Trattore', 'Semirimorchio',
    'Autista', 'Peso (t)', 'Prezzo (€/t)', 'A corpo (€)', 'Importo (€)', 'Stato', 'Fatturato', 'Note'];
  const righe = ordinati.map(v => [
    v.data ? new Date(v.data + 'T12:00:00') : '', v.ddt || '', v.cliente || '', v.partenza || '', v.destinazione || '',
    v.trattore || '', v.rimorchio || '', v.autista || '', v.peso ?? '', v.prezzoTonnellata ?? '', v.importoCorpo ?? '',
    importoViaggio(v) ?? '', v.stato || '', v.fatturato ? 'Sì' : 'No', v.note || '',
  ]);
  const n = righe.length;
  // La riga del totale usa formule vere: se correggi un valore in Excel, il totale si aggiorna
  const foglio = XLSX.utils.aoa_to_sheet([intestazione, ...righe, [], ['TOTALE']], { cellDates: true });
  const somma = (col, valore) => ({ t: 'n', v: valore, f: `SUM(${col}2:${col}${n + 1})` });
  foglio[`I${n + 3}`] = somma('I', ordinati.reduce((t, v) => t + (v.peso || 0), 0));
  foglio[`L${n + 3}`] = somma('L', ordinati.reduce((t, v) => t + (importoViaggio(v) || 0), 0));
  foglio['!ref'] = `A1:O${n + 3}`;
  foglio['!cols'] = [10, 16, 22, 16, 18, 10, 12, 18, 9, 11, 11, 12, 11, 9, 30].map(wch => ({ wch }));
  for (let r = 1; r <= n + 2; r++) {
    const cella = (c) => foglio[XLSX.utils.encode_cell({ r, c })];
    if (cella(0) && r <= n) cella(0).z = 'dd/mm/yyyy';
    if (cella(8)) cella(8).z = '0.00';
    [9, 10, 11].forEach(c => { if (cella(c)) cella(c).z = '#,##0.00 "€"'; });
  }

  // Foglio 2: riepilogo per cliente
  const gruppi = raggruppaPerCliente(ordinati);
  const riepilogo = XLSX.utils.aoa_to_sheet([
    ['Cliente', 'Viaggi', 'Tonnellate', 'Importo (€)', 'Viaggi senza prezzo'],
    ...gruppi.map(g => [g.cliente, g.viaggi.length, Number(g.tonnellate.toFixed(3)), Number(g.importo.toFixed(2)), g.senzaPrezzo]),
  ]);
  riepilogo['!cols'] = [26, 8, 11, 13, 18].map(wch => ({ wch }));
  gruppi.forEach((_, i) => { const c = riepilogo[XLSX.utils.encode_cell({ r: i + 1, c: 3 })]; if (c) c.z = '#,##0.00 "€"'; });

  const cartella = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(cartella, foglio, 'Viaggi');
  XLSX.utils.book_append_sheet(cartella, riepilogo, 'Riepilogo clienti');
  XLSX.writeFile(cartella, `${nomeFile.replace(/[^\w-]+/g, '_')}.xlsx`);
}

// Nell'Elenco: esporta i viaggi che vedi (filtro stato + mese)
document.getElementById('btn-excel-elenco').addEventListener('click', () => {
  const mese = document.getElementById('mese-viaggi').value;
  esportaExcel(dati.viaggi.filter(v => passaIlFiltro(v)), `viaggi-${mese || 'tutti'}`);
});


/* ======================================================================
   4. STATISTICHE (grafici SVG disegnati a mano, un colore solo: il blu dell'app)
   ====================================================================== */

const COLORE_BARRA = 'var(--blu)';

// Grafico a barre orizzontali: [{ nome, valore, testo }]
function barreOrizzontali(voci, formato) {
  if (!voci.length) return '<p class="tenue">Nessun dato nel periodo.</p>';
  const max = Math.max(...voci.map(v => v.valore)) || 1;
  return `<div class="barre-orizzontali">${voci.map(v => `
    <div class="riga-barra" title="${esc(v.nome)}: ${formato(v.valore)}">
      <span class="nome-barra">${esc(v.nome)}</span>
      <span class="traccia-barra"><span class="barra" style="width:${Math.max(1, v.valore / max * 100)}%"></span></span>
      <span class="valore-barra">${formato(v.valore)}</span>
    </div>`).join('')}</div>`;
}

// Arrotonda il massimo dell'asse a un numero tondo (es. 1873 → 2000), così le tacche si leggono bene
function tondo(x) {
  if (x <= 0) return 0;
  const p = 10 ** Math.floor(Math.log10(x));
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(m => m >= x);
}

// Colonne per mese, con tooltip al passaggio: [{ mese, valore }]
function colonneMesi(voci, formato) {
  const L = 480, A = 220, sx = 48, sotto = 28, sopra = 14;
  const max = tondo(Math.max(...voci.map(v => v.valore), 0));
  const scala = max > 0 ? (A - sotto - sopra) / max : 0;
  const passo = (L - sx) / voci.length;
  const larga = Math.min(36, passo * 0.6);
  const tacche = max > 0 ? [0, max / 2, max] : [0];
  const asse = tacche.map(t => {
    const y = A - sotto - t * scala;
    return `<line x1="${sx}" x2="${L}" y1="${y}" y2="${y}" class="griglia"/><text x="${sx - 6}" y="${y + 4}" text-anchor="end" class="etichetta-asse">${Math.round(t).toLocaleString('it-IT')}</text>`;
  }).join('');
  const barre = voci.map((v, i) => {
    const h = v.valore * scala, x = sx + passo * i + (passo - larga) / 2, y = A - sotto - h;
    const raggio = Math.min(4, h / 2);
    // Barra con gli angoli arrotondati solo in cima (la base resta dritta sull'asse)
    const forma = h > 0 ? `<path d="M${x},${A - sotto} V${y + raggio} Q${x},${y} ${x + raggio},${y} H${x + larga - raggio} Q${x + larga},${y} ${x + larga},${y + raggio} V${A - sotto} Z" fill="${COLORE_BARRA}"/>` : '';
    const breve = nomeMese(v.mese).slice(0, 3);
    return `<g class="colonna"><rect x="${sx + passo * i}" y="0" width="${passo}" height="${A}" fill="transparent"><title>${nomeMese(v.mese)}: ${formato(v.valore)}</title></rect>${forma}
      <text x="${x + larga / 2}" y="${A - 8}" text-anchor="middle" class="etichetta-asse">${breve}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 ${L} ${A}" class="grafico" role="img" aria-label="Grafico per mese">${asse}${barre}</svg>`;
}

function disegnaStatistiche() {
  const periodo = Number(document.getElementById('periodo-statistiche').value || 12);
  const adesso = new Date();
  const mesi = Array.from({ length: periodo }, (_, i) => {
    const d = new Date(adesso.getFullYear(), adesso.getMonth() - (periodo - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const nelPeriodo = dati.viaggi.filter(v => v.data && v.data.slice(0, 7) >= mesi[0]);

  const perMese = chiave => mesi.map(m => ({ mese: m, valore: nelPeriodo.filter(v => v.data.startsWith(m)).reduce((s, v) => s + chiave(v), 0) }));
  const tonnellate = perMese(v => v.peso || 0);
  const importi = perMese(v => importoViaggio(v) || 0);

  const somma = (elenco, nome, valore) => {
    const mappa = new Map();
    elenco.forEach(v => { const k = nome(v); if (k) mappa.set(k, (mappa.get(k) || 0) + valore(v)); });
    return [...mappa].map(([n, val]) => ({ nome: n, valore: val })).sort((a, b) => b.valore - a.valore);
  };
  const perCliente = somma(nelPeriodo, v => v.cliente || 'Senza cliente', v => importoViaggio(v) || 0).slice(0, 8);
  const perTrattore = somma(nelPeriodo, v => v.trattore, () => 1);

  const totT = tonnellate.reduce((s, x) => s + x.valore, 0), totE = importi.reduce((s, x) => s + x.valore, 0);
  document.getElementById('numeri-statistiche').innerHTML = `
    <div><dt>Viaggi</dt><dd>${formatoNumero(nelPeriodo.length)}</dd></div>
    <div><dt>Tonnellate</dt><dd>${formatoNumero(totT)}</dd></div>
    <div><dt>Importo (senza IVA)</dt><dd>${formatoEuro.format(totE)}</dd></div>
    <div><dt>Media per viaggio</dt><dd>${nelPeriodo.length ? formatoEuro.format(totE / nelPeriodo.length) : '—'}</dd></div>`;

  const t = x => `${formatoNumero(x, 1)} t`;
  document.getElementById('grafico-tonnellate').innerHTML = colonneMesi(tonnellate, t);
  document.getElementById('grafico-importi').innerHTML = colonneMesi(importi, x => formatoEuro.format(x));
  document.getElementById('grafico-clienti').innerHTML = barreOrizzontali(perCliente, x => formatoEuro.format(x));
  document.getElementById('grafico-trattori').innerHTML = barreOrizzontali(perTrattore, x => `${x} ${x === 1 ? 'viaggio' : 'viaggi'}`);
}

document.getElementById('periodo-statistiche').addEventListener('change', disegnaStatistiche);


/* ======================================================================
   5. AVVIO
   ====================================================================== */

// Chiamata da aggiornaTutto() (app.js) ogni volta che i dati cambiano
function disegnaRiepilogoViaggi() {
  riempiMesi(document.getElementById('mese-viaggi'), 'Tutti i mesi');
  if (vistaViaggi === 'fatturazione') disegnaFatturazione();
  if (vistaViaggi === 'statistiche') disegnaStatistiche();
}

document.getElementById('mese-viaggi').addEventListener('change', () => { disegnaViaggi(); dopoDisegno(); });

scegliVistaViaggi('elenco');
