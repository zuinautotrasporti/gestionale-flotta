// =====================================================================
//  leggi-bolla — Edge Function di Supabase
//
//  L'app manda la foto (o il PDF) di una bolla; questa funzione la fa leggere a Claude
//  e restituisce i dati del viaggio già ordinati (DDT, data, cliente, località, targhe, peso).
//
//  Perché una funzione sul server e non direttamente dall'app?
//  Perché la chiave dell'AI (ANTHROPIC_API_KEY) deve restare segreta: l'app è pubblica su GitHub.
//  La chiave sta nei "Secrets" di Supabase e la funzione risponde solo agli utenti autorizzati.
//
//  Variabili (Supabase → Edge Functions → Secrets):
//    ANTHROPIC_API_KEY   obbligatoria
//    MODELLO_BOLLA       facoltativa, predefinito "claude-haiku-5-5" (veloce ed economico)
// =====================================================================

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function risposta(corpo: unknown, stato = 200) {
  return new Response(JSON.stringify(corpo), { status: stato, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

// Lo "strumento" obbliga Claude a rispondere con questi campi, in un formato fisso (niente testo libero da interpretare)
const STRUMENTO = {
  name: 'registra_bolla',
  description: 'Registra i dati letti da un documento di trasporto (DDT/bolla) o formulario rifiuti.',
  input_schema: {
    type: 'object',
    properties: {
      ddt: { type: 'string', description: 'Numero del documento di trasporto, esattamente come scritto (es. DDTBRU26-07238, 1234/A)' },
      data: { type: 'string', description: 'Data del documento in formato AAAA-MM-GG' },
      cliente: { type: 'string', description: 'Chi commissiona il trasporto e lo paga (di solito il mittente o "per conto di"). Mai ZUIN AUTOTRASPORTI, che è il vettore.' },
      partenza: { type: 'string', description: 'Comune di carico/partenza, solo il nome del comune' },
      destinazione: { type: 'string', description: 'Comune di scarico/destinazione della merce, solo il nome del comune' },
      targa_trattore: { type: 'string', description: 'Targa del trattore/motrice, senza spazi' },
      targa_rimorchio: { type: 'string', description: 'Targa del semirimorchio/rimorchio, senza spazi' },
      peso_netto_kg: { type: 'number', description: 'Peso NETTO della merce in kg (non il lordo, non la tara). Se c\'è solo un peso, quello.' },
      merce: { type: 'string', description: 'Descrizione breve della merce' },
      dubbi: { type: 'string', description: 'Campi letti con incertezza o illeggibili, in poche parole. Vuoto se tutto è chiaro.' },
    },
    required: [],
  },
};

function istruzioni(contesto: { targhe?: string[]; clienti?: string[] }) {
  return [
    'Questa è la bolla (DDT) o il formulario di un trasporto eseguito da ZUIN AUTOTRASPORTI SRL, il vettore.',
    'Leggi il documento e chiama lo strumento registra_bolla con i dati trovati.',
    'Regole: non inventare nulla; se un campo non c\'è o è illeggibile lascialo vuoto e scrivilo in "dubbi".',
    'Le date sono italiane (giorno/mese/anno). Le targhe italiane sono AA000AA (o AA00000 per rimorchi vecchi).',
    contesto.targhe?.length ? `Targhe dei mezzi Zuin (preferiscile se una targa letta ci somiglia): ${contesto.targhe.join(', ')}.` : '',
    contesto.clienti?.length ? `Clienti già noti (se il cliente è uno di questi, scrivilo esattamente così): ${contesto.clienti.join(', ')}.` : '',
  ].filter(Boolean).join('\n');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return risposta({ errore: 'Metodo non consentito' }, 405);

  try {
    // 1. Chi sta chiamando? Solo gli utenti nella lista "autorizzati" del database
    const chiaveProgetto = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? '';
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, chiaveProgetto, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: autorizzato, error: erroreAccesso } = await supabase.rpc('e_autorizzato');
    if (erroreAccesso || autorizzato !== true) return risposta({ errore: 'Utente non autorizzato' }, 403);

    // 2. Il file
    const { file, tipo, contesto = {} } = await req.json();
    if (!file || !tipo) return risposta({ errore: 'Manca il file della bolla' }, 400);
    if (file.length > 7_000_000) return risposta({ errore: 'File troppo grande (massimo circa 5 MB)' }, 413);

    const ePdf = tipo === 'application/pdf';
    const bloccoFile = ePdf
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: file } }
      : { type: 'image', source: { type: 'base64', media_type: tipo, data: file } };

    const chiave = Deno.env.get('ANTHROPIC_API_KEY');
    if (!chiave) return risposta({ errore: 'Manca ANTHROPIC_API_KEY nei Secrets di Supabase' }, 500);
    const modello = Deno.env.get('MODELLO_BOLLA') ?? 'claude-haiku-5-5';

    // 3. La richiesta a Claude
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': chiave, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: modello,
        max_tokens: 1024,
        tools: [STRUMENTO],
        tool_choice: { type: 'tool', name: 'registra_bolla' },
        messages: [{ role: 'user', content: [bloccoFile, { type: 'text', text: istruzioni(contesto) }] }],
      }),
    });
    const corpo = await r.json();
    if (!r.ok) return risposta({ errore: `AI: ${corpo?.error?.message ?? r.status}` }, 502);

    const uso = corpo.content?.find((b: { type: string }) => b.type === 'tool_use');
    if (!uso) return risposta({ errore: 'L\'AI non ha restituito dati' }, 502);
    return risposta({ dati: uso.input, modello, token: corpo.usage });
  } catch (e) {
    return risposta({ errore: String((e as Error)?.message ?? e) }, 500);
  }
});
