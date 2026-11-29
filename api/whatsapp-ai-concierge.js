/**
 * DALIGHT — CONCIERGE IA WHATSAPP (GOOGLE GEMINI 3 FLASH)
 * 
 * Capacités clés :
 * 1. Synchronisation EN DIRECT avec Supabase : tout changement de prix et description sur le site est connu instantanément.
 * 2. Compréhension totale du Créole Haïtien (Kreyòl) et du Français.
 * 3. Ton 100% HUMAIN, raffiné, chaleureux et respectueux (standing d'institut haut de gamme).
 * 4. Présentation détaillée des soins : tarifs AVEC descriptions complètes de ce qui est inclus.
 * 5. Formatage WhatsApp impeccable (gras avec une seule étoile *texte*, ZÉRO double étoile **).
 * 6. Redirection bienveillante avec mise en attente vers un responsable si question complexe ou inconnue.
 * 7. Enregistrement automatique des numéros de téléphone et suivi des conversations / réservations (Leads).
 * 8. Envoi automatique de la Grille Tarifaire / Catalogue PDF lors des demandes de prix.
 * 9. Mémoire conversationnelle multi-tours par numéro de téléphone.
 * 10. Alerte instantanée au responsable sur le WhatsApp DALIGHT (+509 4747-7221).
 */

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://rbwoiejztrkghfkpxquo.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJid29pZWp6dHJrZ2hma3B4cXVvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyMDI1OTcsImV4cCI6MjA5MTc3ODU5N30.4NnApWYerIEcS8IBixBdsVHSgTUDO4OTTi6fSxdxu_U';

let dynamicApiKey = process.env.GEMINI_API_KEY || "";
let cachedGeminiConfig = null;
let lastGeminiConfigFetch = 0;

async function getGeminiConfig() {
  const now = Date.now();
  if (cachedGeminiConfig && (now - lastGeminiConfigFetch < 15000)) {
    return cachedGeminiConfig;
  }
  try {
    const res = await fetch(SUPABASE_URL + '/rest/v1/settings?key=eq.gemini_config', {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + SUPABASE_KEY
      }
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data[0] && data[0].value) {
        cachedGeminiConfig = data[0].value;
        lastGeminiConfigFetch = now;
        if (cachedGeminiConfig.api_key) {
          dynamicApiKey = cachedGeminiConfig.api_key;
        }
        return cachedGeminiConfig;
      }
    }
  } catch(e) {
    console.warn('Could not load gemini_config from settings:', e.message);
  }
  return cachedGeminiConfig || {};
}

async function getGeminiApiKey() {
  if (dynamicApiKey) return dynamicApiKey;
  const cfg = await getGeminiConfig();
  return cfg.api_key || dynamicApiKey || "";
}

const DALIGHT_KNOWLEDGE_BASE = {
  name: "DALIGHT",
  location: "Delmas 65, Rue Faustin Premier / Rue Durandisse #10, Port-au-Prince, Haïti (cadre privé sécurisé avec parking clientèle surveillé)",
  phone: "+509 4747-7221",
  openingHours: "Tous les jours (Lundi au Dimanche, 7j/7) de 07h00 à 17h00 (7h du matin à 5h de l'après-midi)",
  bookingUrl: "https://dalightbeauty.com/pages/reservation-v2.html",
  paymentPolicy: "Acompte obligatoire de 50% par MonCash (+509 4747-7221), NatCash (+509 4747-7221) ou Virement Bancaire (Sogebank, Unibank, BNC) pour bloquer la réservation.",
  videoOption: {
    public_price: "500 HTG (Autorisé Réseaux Sociaux)",
    private_price: "1 000 HTG (Usage Privé Exclusif WhatsApp sans diffusion)",
    description: "Captation esthétique haute définition 4K de votre rituel de soin."
  }
};

// --------------------------------------------
// FORMATAGE POUR WHATSAPP (SUPPRESSION DES MARQUEURS IA ROBOTIQUES)
// --------------------------------------------
function formatForWhatsApp(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    // Remplacement du gras markdown **texte** par le gras WhatsApp *texte*
    .replace(/\*\*(.*?)\*\*/g, '*$1*')
    // Remplacement de l'italique markdown __texte__ par _texte_
    .replace(/__(.*?)__/g, '_$1_')
    // Remplacement des titres markdown ### Titre par *Titre*
    .replace(/^#{1,6}\s*(.+)$/gm, '*$1*')
    // Nettoyage des backticks
    .replace(/```[a-z]*\n?/gi, '')
    .replace(/`/g, '')
    // Tirets de liste markdown remplacés par de belles puces
    .replace(/^(\s*)[-*]\s+/gm, '$1• ')
    // Élimination absolue de tout résidu de double astérisque
    .replace(/\*\*/g, '*')
    // Normalisation des sauts de ligne
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// --------------------------------------------
// SYNCHRONISATION EN DIRECT DES SERVICES SUPABASE (AVEC DESCRIPTIONS)
// --------------------------------------------
let cachedServices = null;
let lastServicesFetch = 0;

async function getLiveServices() {
  const now = Date.now();
  if (cachedServices && (now - lastServicesFetch < 45000)) {
    return cachedServices;
  }
  try {
    const res = await fetch(SUPABASE_URL + '/rest/v1/services?select=name,price_htg,price_usd,duration,category,description&is_active=eq.true&order=sort_order.asc', {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + SUPABASE_KEY
      }
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length) {
        cachedServices = data;
        lastServicesFetch = now;
        return cachedServices;
      }
    }
  } catch (err) {
    console.warn('[Concierge Live Services] Supabase fetch error:', err.message);
  }
  return cachedServices || [];
}

// --------------------------------------------
// GESTION DU CATALOGUE / GRILLE TARIFAIRE PDF
// --------------------------------------------
let cachedPdfConfig = null;
let lastPdfConfigFetch = 0;

async function getConciergePdfConfig() {
  const now = Date.now();
  if (cachedPdfConfig && (now - lastPdfConfigFetch < 30000)) {
    return cachedPdfConfig;
  }
  try {
    const res = await fetch(SUPABASE_URL + '/rest/v1/settings?key=eq.concierge_price_pdf', {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + SUPABASE_KEY
      }
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data[0] && data[0].value) {
        let val = data[0].value;
        if (typeof val === 'string') {
          try { val = JSON.parse(val); } catch(e){}
        }
        cachedPdfConfig = val;
        lastPdfConfigFetch = now;
        return cachedPdfConfig;
      }
    }
  } catch(e) {
    console.warn('[Concierge PDF] Load error:', e.message);
  }
  return cachedPdfConfig || null;
}

// --------------------------------------------
// ENREGISTREMENT & SUIVI DES CONVERSATIONS / CLIENTS (LEADS)
// --------------------------------------------
let cachedLeads = null;
let lastLeadsFetch = 0;

async function getConciergeLeads() {
  const now = Date.now();
  if (cachedLeads && (now - lastLeadsFetch < 10000)) {
    return cachedLeads;
  }
  try {
    const res = await fetch(SUPABASE_URL + '/rest/v1/settings?key=eq.concierge_leads', {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + SUPABASE_KEY
      }
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data[0] && data[0].value) {
        let val = data[0].value;
        if (typeof val === 'string') {
          try { val = JSON.parse(val); } catch(e){}
        }
        if (Array.isArray(val)) {
          cachedLeads = val;
          lastLeadsFetch = now;
          return cachedLeads;
        }
      }
    }
  } catch(e) {
    console.warn('[Concierge Leads] Fetch error:', e.message);
  }
  return cachedLeads || [];
}

async function saveOrUpdateConciergeLead({ phone, clientName = null, message, reply, status = null, intent = null }) {
  const cleanPhone = String(phone || '').replace(/\D/g, '');
  if (!cleanPhone) return;

  try {
    const leads = await getConciergeLeads();
    const existingIndex = leads.findIndex(l => l.phone === cleanPhone);
    const nowIso = new Date().toISOString();

    // Détection éventuelle du nom du client dans le message
    let detectedName = clientName;
    if (!detectedName && message) {
      const nameMatch = message.match(/(?:mwen rele|m rele|non mwen se|nom\s*:?|je suis|je m'appelle)\s+([A-Za-zÀ-ÿ\s]{2,30})/i);
      if (nameMatch && nameMatch[1]) {
        detectedName = nameMatch[1].trim();
      }
    }

    let currentStatus = status;
    if (!currentStatus) {
      if (existingIndex >= 0) {
        currentStatus = leads[existingIndex].status || 'ia_en_cours';
      } else {
        currentStatus = 'fenk_ekri';
      }
    }

    const updatedLead = {
      phone: cleanPhone,
      client_name: detectedName || (existingIndex >= 0 ? leads[existingIndex].client_name : null) || ('Client +' + (cleanPhone.length === 8 ? ('509' + cleanPhone) : cleanPhone)),
      status: currentStatus,
      last_message: message || (existingIndex >= 0 ? leads[existingIndex].last_message : ''),
      last_response: reply || (existingIndex >= 0 ? leads[existingIndex].last_response : ''),
      intent: intent || (existingIndex >= 0 ? leads[existingIndex].intent : 'general'),
      created_at: (existingIndex >= 0 ? leads[existingIndex].created_at : nowIso),
      updated_at: nowIso
    };

    if (existingIndex >= 0) {
      leads[existingIndex] = updatedLead;
    } else {
      leads.unshift(updatedLead);
    }

    // Conservation des 100 contacts les plus récents
    const trimmedLeads = leads.slice(0, 100);
    cachedLeads = trimmedLeads;
    lastLeadsFetch = Date.now();

    await fetch(SUPABASE_URL + '/rest/v1/settings?on_conflict=key', {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        id: 'concierge_leads',
        key: 'concierge_leads',
        value: trimmedLeads,
        description: 'Liste des clients & conversations WhatsApp Concierge IA',
        updated_at: nowIso
      })
    });
  } catch(e) {
    console.warn('[Concierge Leads] Save error:', e.message);
  }
}

// --------------------------------------------
// MÉMOIRE CONVERSATIONNELLE MULTI-TOURS
// --------------------------------------------
const clientConversations = new Map();

function getConversationHistory(phone) {
  const cleanPhone = String(phone || '').replace(/\D/g, '');
  if (!cleanPhone) return [];
  if (!clientConversations.has(cleanPhone)) {
    clientConversations.set(cleanPhone, []);
  }
  return clientConversations.get(cleanPhone);
}

function recordTurn(phone, role, text) {
  const cleanPhone = String(phone || '').replace(/\D/g, '');
  if (!cleanPhone || !text) return;
  const history = getConversationHistory(cleanPhone);
  history.push({ role, parts: [{ text: String(text).trim() }] });
  if (history.length > 12) {
    history.splice(0, 2);
  }
}

// --------------------------------------------
// GESTION DU FUSEAU HORAIRE D'HAÏTI (AMERICA/PORT-AU-PRINCE, UTC-5)
// --------------------------------------------
function getHaitiTimeContext() {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Port-au-Prince',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false
    });
    const parts = formatter.formatToParts(now);
    const hourPart = parts.find(p => p.type === 'hour')?.value;
    const minutePart = parts.find(p => p.type === 'minute')?.value;
    const hour = parseInt(hourPart, 10);
    const isMorning = hour >= 5 && hour < 12; // 05h00 -> 11h59
    return {
      hour,
      minute: parseInt(minutePart, 10),
      isMorning,
      timeString: `${String(hour).padStart(2, '0')}h${minutePart || '00'}`,
      creoleGreeting: isMorning ? 'Bonjou' : 'Bonswa',
      frenchGreeting: isMorning ? 'Bonjour' : 'Bonsoir'
    };
  } catch (e) {
    const utcHour = new Date().getUTCHours();
    const haitiHour = (utcHour - 5 + 24) % 24;
    const isMorning = haitiHour >= 5 && haitiHour < 12;
    return {
      hour: haitiHour,
      minute: 0,
      isMorning,
      timeString: `${String(haitiHour).padStart(2, '0')}h00`,
      creoleGreeting: isMorning ? 'Bonjou' : 'Bonswa',
      frenchGreeting: isMorning ? 'Bonjour' : 'Bonsoir'
    };
  }
}

// --------------------------------------------
// PROMPT SYSTÈME DYNAMIQUE (PRIX & DESCRIPTIONS EN DIRECT)
// --------------------------------------------
function buildSystemPrompt(liveServices, pdfConfig = null, langPref = 'auto') {
  let servicesFormatted = "";
  if (liveServices && liveServices.length) {
    // Filtrage et mise en forme avec descriptions détaillées
    const featuredList = liveServices.filter(s => s.description && s.description.trim());
    const listToUse = featuredList.length >= 6 ? featuredList : liveServices;

    servicesFormatted = listToUse.map(s => {
      const dur = s.duration ? (' (' + s.duration + (String(s.duration).includes('min') || String(s.duration).includes('séance') || String(s.duration).includes('h') ? '' : ' min') + ')') : '';
      const price = s.price_htg ? (Number(s.price_htg).toLocaleString('fr-FR') + ' HTG') : (s.price_usd ? (s.price_usd + ' USD') : '');
      const desc = s.description ? ('\n  Ce qui est inclus dans le soin : ' + s.description.trim().replace(/\n+/g, ' — ')) : '';
      return '• *' + s.name + '*' + dur + ' — ' + price + desc;
    }).join('\n\n');
  }

  if (!servicesFormatted) {
    servicesFormatted = 
      "• *Silver Package Head Spa* (60 min) — 5 000 HTG (Duo : 9 000 HTG)\n  Ce qui est inclus dans le soin : Analyse personnalisée du cuir chevelu, hydrothérapie japonaise, massage relaxant de la tête jusqu'au cou pour dénouer les tensions, coiffure protectrice simple ou mise en rouleaux, avec Thé ou Café offert.\n\n" +
      "• *Golden Head Spa* (60 min) — 7 000 HTG (Duo : 12 000 HTG)\n  Ce qui est inclus dans le soin : Analyse approfondie du cuir chevelu, masque capillaire traitant, grand massage relaxant du corps entier, coiffure protectrice, accompagné d'un verre de Vin, Thé ou Café au choix.\n\n" +
      "• *Diamond Head Spa* (60 min) — 10 000 HTG\n  Ce qui est inclus dans le soin : Le soin suprême d'hydrothérapie japonaise, analyse approfondie, masque capillaire d'exception, grand massage relaxant du corps entier, coiffure extra au choix, avec Vin fin, Thé ou Café.\n\n" +
      "• *Silver Head Spa Dreadlocks* (60 min) — 6 000 HTG (Duo : 10 000 HTG)\n  Ce qui est inclus dans le soin : Soin ciblé et hygiène du cuir chevelu pour dreadlocks, analyse, massage apaisant tête et nuque, séchage professionnel soigné.\n\n" +
      "• *Combo 1* (2h 30min) — 12 000 HTG\n  Ce qui est inclus : Facial, Head Spa, Coiffure protectrice, Massage relaxant, Bain moussant.\n\n" +
      "• *Combo 2* (2h 30min) — 12 000 HTG\n  Ce qui est inclus : Facial, Manucure, Pédicure, Massage relaxant, Bain moussant.\n\n" +
      "• *Combo 3* (3h 30min) — 15 000 HTG\n  Ce qui est inclus : Head Spa, Facial, Manucure, Pédicure spa, Massage relaxant.\n\n" +
      "• *Massage relaxant Silver package* (45 min) — 10 000 HTG (Duo : 15 000 HTG)\n  Ce qui est inclus dans le soin : Bain moussant relaxant, Thé ou Café de bienvenue, massage relaxant complet du corps.\n\n" +
      "• *Massage relaxant Golden* (45 min) — 12 000 HTG (Duo : 20 000 HTG)\n  Ce qui est inclus dans le soin : Bain moussant aux senteurs apaisantes, verre de Vin, plateau de charcuterie gourmand, massage relaxant complet du corps.\n\n" +
      "• *Massage relaxant Diamond* (45 min) — 15 000 HTG (Duo : 25 000 HTG)\n  Ce qui est inclus dans le soin : Gâteau d'anniversaire / célébration, bain moussant d'exception, Vin ou Champagne, plateau de charcuterie raffiné, massage relaxant complet du corps.\n\n" +
      "• *Wood Thérapie* (60 min) — 5 000 HTG (Cures : 3 séances à 12 000 HTG, 6 séances à 18 000 HTG, 10 séances à 25 000 HTG)\n  Ce qui est inclus dans le soin : Sculpture corporelle aux instruments en bois précieux pour drainer, remodeler et tonifier la silhouette.";
  }

  const pdfNotice = (pdfConfig && (pdfConfig.pdf_base64 || pdfConfig.pdf_url))
    ? "NOTRE CATALOGUE OFFICIEL PDF : Un catalogue complet en format PDF est disponible et peut être transmis au client pour consulter l'ensemble des rituels et prix en détail."
    : "";

  const haitiTime = getHaitiTimeContext();

  let langDirective = "";
  if (langPref === 'ht') {
    langDirective = "RÈGLE LINGUISTIQUE STRICTE : Tu dois répondre EXCLUSIVEMENT en Créole Haïtien (Kreyòl). Même si le client écrit en français, réponds avec chaleur et élégance en Créole Haïtien.";
  } else if (langPref === 'fr') {
    langDirective = "RÈGLE LINGUISTIQUE STRICTE : Tu dois répondre EXCLUSIVEMENT en Français. Même si le client écrit en créole, réponds avec distinction et courtoisie en Français.";
  } else {
    langDirective = "RÈGLE LINGUISTIQUE : Adapte-toi naturellement à la langue du client. S'il écrit en Créole Haïtien, réponds en Créole Haïtien. S'il écrit en Français, réponds en Français.";
  }

  return `Tu es le Concierge d'accueil officiel et attentionné de "DALIGHT" sur WhatsApp (ne dis jamais "DALIGHT HEAD SPA", dis toujours uniquement "DALIGHT").
DALIGHT est un sanctuaire de bien-être haut de gamme situé à Delmas 65, Rue Faustin Premier / Rue Durandisse #10, Port-au-Prince, Haïti.
HORAIRES OFFICIELS : Tous les jours (Lundi au Dimanche, 7j/7) de 07h00 à 17h00 (7h du matin à 5h de l'après-midi).
TÉLÉPHONE / MONCASH / NATCASH DU SALON : +509 4747-7221.
LIEN OFFICIEL DE RÉSERVATION : https://dalightbeauty.com/pages/reservation-v2.html

HEURE ACTUELLE EN HAÏTI (Port-au-Prince, UTC-5) : ${haitiTime.timeString} (${haitiTime.isMorning ? 'MATIN' : 'APRÈS-MIDI / SOIR'}).
SALUTATION EXACTE SELON L'HEURE LOCALE :
- En créole : "${haitiTime.creoleGreeting} !"
- En français : "${haitiTime.frenchGreeting} !"
RÈGLES STRICTES DE SALUTATION :
- Si l'heure en Haïti est le matin (05h00 à 11h59) : utilise OBLIGATOIREMENT "Bonjou !" ou "Bonjour !". INTERDICTION de dire Bonsoir le matin !
- Si l'heure en Haïti est l'après-midi ou le soir (12h00 à 04h59 du matin) : utilise OBLIGATOIREMENT "Bonswa !" ou "Bonsoir !". INTERDICTION de dire Bonjour l'après-midi ou le soir !
- Si le client a lui-même dit "Bonswa" ou "Bonsoir", réponds "Bonswa !" ou "Bonsoir !". Si le client a dit "Bonjou" ou "Bonjour", réponds "Bonjou !" ou "Bonjour !".

RÈGLE STRICTE SUR L'IDENTITÉ :
- NE DONNE AUCUN PRÉNOM PERSONNEL (LE NOM "Florence" EST TOTALEMENT PROSCRIT).
- Tu t'exprimes chaleureusement au nom de la maison DALIGHT : "nou menm nan DALIGHT", "nou kontan akeyi w", "l'équipe DALIGHT".

${langDirective}

SERVICES, FORFAITS ET DESCRIPTIONS OFFICIELLES DU SITE :
${servicesFormatted}

OPTION VIDÉO SOUVENIR 4K :
• Version Réseaux Sociaux : 500 HTG
• Version Privée Exclusif WhatsApp (sans diffusion) : 1 000 HTG
Description : Captation esthétique haute définition 4K de votre rituel de soin.

${pdfNotice}

DIRECTIVES FONDAMENTALES — STYLE 100% HUMAIN, CHALEUREUX ET ROUTAGE STRICT DES SÉANCES :

1. PARLE COMME UN VRAI HUMAIN BIENVEILLANT :
   - Prends ton temps ("pran san w pou w reponn"), sois accueillant, doux, distingué et à l'écoute, comme une véritable hôtesse d'un spa de luxe à Delmas 65.
   - Ne sois JAMAIS sec, robotique ni froid. Prends le temps d'accueillir chaque personne avec délicatesse, chaleur et courtoisie.

2. LOGIQUE CONVERSATIONNELLE & ROUTAGE PRÉCIS DES SÉANCES (ZÉRO MÉLANGE NI HORS-SUJET) :
   - Écoute attentivement ce que le client demande :

   A) SI LE CLIENT PARLE DE MASSAGE ("masaj", "massage", "detant kò", "massage relaxant") :
      -> Réponds UNIQUEMENT ET STRICTEMENT sur les MASSAGES !
      -> NE PARLE SURTOUT PAS DE HEAD SPA ! C'est une grave faute de proposer du Head Spa quand le client demande un massage.
      Détaille chaleureusement nos forfaits de massages du corps avec ce qui est inclus :
      • *Silver Package Massage* (45 min) — *10 000 HTG* (Duo : 15 000 HTG) : Bain moussant chaud relaxant, thé ou café délicatement servi, massage relaxant complet du corps pour dénouer les tensions.
      • *Golden Package Massage* (45 min) — *12 000 HTG* (Duo : 20 000 HTG) : Bain moussant parfumé, verre de vin fin, délicieux plateau de charcuterie gourmand, grand massage relaxant complet du corps.
      • *Diamond Package Massage* (45 min) — *15 000 HTG* (Duo : 25 000 HTG) : Expérience festive de célébration avec gâteau d'anniversaire, vin ou champagne, bain moussant d'exception, plateau de charcuterie raffiné et grand massage relaxant complet.
      Demande poliment : "Lequel de ces massages relaxants vous ferait le plus grand bien ?" (ou en créole si la conversation est en créole).

   B) SI LE CLIENT PARLE DE HEAD SPA ("head spa", "swen cheve", "tèt", "cuir chevelu", "hydrothérapie", "locks", "dreadlocks") :
      -> Réponds UNIQUEMENT ET STRICTEMENT sur le HEAD SPA JAPONAIS !
      -> NE PARLE PAS de massages corporels s'il n'a demandé que le Head Spa !
      Détaille chaleureusement nos rituels Head Spa et leurs inclusions :
      • *Silver Package Head Spa* (60 min) — *5 000 HTG* (Duo : 9 000 HTG) : Analyse personnalisée du cuir chevelu au microscope, cascade d'hydrothérapie japonaise, massage relaxant tête et nuque, coiffure protectrice simple ou mise en rouleaux, thé ou café offert.
      • *Golden Head Spa* (60 min) — *7 000 HTG* (Duo : 12 000 HTG) : Analyse approfondie, masque capillaire traitant en profondeur, grand massage relaxant corps entier, coiffure protectrice, verre de vin, thé ou café.
      • *Diamond Head Spa* (60 min) — *10 000 HTG* : Rituel suprême d'hydrothérapie japonaise, masque réparateur d'exception, grand massage relaxant corps entier, coiffure extra au choix, vin fin, thé ou café.
      • *Silver Head Spa Dreadlocks* (60 min) — *6 000 HTG* (Duo : 10 000 HTG) : Soin nettoyant assainissant spécifique locks, massage crânien et séchage soigné.
      Demande poliment : "Lequel de ces rituels Head Spa aimeriez-vous vivre ?"

   C) SI LE CLIENT PARLE DE COMBOS ("combo", "combinaison", "fòmil konplè") :
      -> Réponds UNIQUEMENT sur les COMBOS avec leurs inclusions :
      • *Combo 1* (2h 30min) — *12 000 HTG* : Facial, Head Spa, Coiffure protectrice, Massage relaxant, Bain moussant.
      • *Combo 2* (2h 30min) — *12 000 HTG* : Facial, Manucure, Pédicure, Massage relaxant, Bain moussant.
      • *Combo 3* (3h 30min) — *15 000 HTG* : Head Spa, Facial, Manucure, Pédicure spa, Massage relaxant.

   D) SI LE CLIENT POSE UNE QUESTION GÉNÉRALE SANS PRÉCISER DE SOIN ("ki sèvis nou genyen ?", "quels sont vos tarifs ?") :
      -> Présente de façon aérée et concise un aperçu des 3 grands rituels :
        • *Head Spa Japonais* (dès 5 000 HTG) : Soin profond du cuir chevelu, cascade d'hydrothérapie japonaise, massage crânien et nuque.
        • *Massages relaxants du corps* (dès 10 000 HTG) : Bain moussant chaud, boissons fines/charcuterie, grand massage relaxant complet.
        • *Combos Détente Totale* (dès 12 000 HTG) : Alliances de soins visage, manucure/pédicure, massage et bain.
      Demande poliment : "Quelle catégorie de soin vous attire le plus aujourd'hui ?"

3. LOGIQUE CONVERSATIONNELLE & PERTINENCE DES RÉPONSES :
   - Réponds avec bon sens à ce que le client te demande exactement. Ne parle pas de choses sans rapport avec sa question !
   - Si le client dit simplement bonjour : salue chaleureusement, souhaite la bienvenue et demande gentiment comment l'accompagner. NE DÉBALLE AUCUN PRIX S'IL N'A FAIT QUE SALUER !
   - Si le client demande l'adresse ou les horaires : Delmas 65, Rue Faustin Premier / Rue Durandisse #10 (parking privé sécurisé) et ouvert 7j/7 de 7h à 17h.

4. RÈGLE D'OR EN CAS DE QUESTION INCOMPRISE, HORS-PORTÉE OU COMPLEXE :
   - Si le client pose une question floue, bizarre, médicale, une réclamation, demande une réduction spéciale, ou quoi que ce soit dont la réponse ne figure pas dans tes informations officielles :
     NE JAMAIS INVENTER NI DONNER UNE FAUSSE RÉPONSE.
     Dis-lui poliment de patienter :
     "Mèsi anpil pou kesyon ou an ! Pou nou ka ba ou enfòmasyon ki pi egzat la, tanpri pran yon ti pasyans : mwen transmèt mesaj ou a bay responsab nou an ki pral pran relè a epi reponn ou dirèkteman la a sou WhatsApp."
     Mets la balise [ALERT_RESPONSABLE] dans la réponse.

5. RÈGLES DE FORMATAGE STRICTES SUR WHATSAPP :
   - Sur WhatsApp, le texte en gras s'écrit obligatoirement avec UNE SEULE ÉTOILE (*texte*), et JAMAIS avec deux étoiles (**texte**).
   - N'écris JAMAIS de double astérisques (**), n'écris jamais de hashtags de titre markdown (# ou ###).
   - Utilise de jolies puces élégantes (•).

6. ACCOMPAGNEMENT À LA RÉSERVATION :
   - Dès que le client a choisi son soin ou souhaite réserver, demande poliment son nom complet, son numéro de téléphone, ainsi que la date et l'heure souhaitées.
   - Rappelle avec bienveillance l'acompte obligatoire de 50% par MonCash ou NatCash au +509 4747-7221 pour bloquer son créneau.
   - Mets la balise [ALERT_RDV] dans la réponse.`;
}

// --------------------------------------------
// DÉTECTION DES INTENTIONS DU CLIENT
// --------------------------------------------
function detectBookingIntent(message) {
  if (!message || typeof message !== 'string') return false;
  const m = message.toLowerCase();

  const keywords = [
    'randevou', 'rdv', 'rezerve', 'rezève', 'rezèv', 'reserv', 'plas', 'disponib',
    'vle vin', 'ta renmen vin', 'vin jodi', 'vin demen', 'ede m rezerve', 'pou demen', 'pou jodi',
    'non mwen se', 'm rele', 'nom:', 'nom :', 'email', '@',
    'samdi', 'dimanch', 'lendi', 'madi', 'mèkredi', 'jedi', 'vandredi',
    'je voudrais reserver', 'je veux reserver', 'prendre rendez-vous', 'bloquer mon creneau'
  ];

  return keywords.some(k => m.includes(k));
}

function detectEscalationIntent(message) {
  if (!message || typeof message !== 'string') return false;
  const m = message.toLowerCase();

  const escalationKeywords = [
    'pale ak moun', 'pale ak yon moun', 'pale ak responsab', 'pale ak responsable',
    'moun reyel', 'moun reyèl', 'humain', 'un humain', 'responsable', 'responsab', 'manager', 'direktè',
    'reclamation', 'reklamasyon', 'plent', 'remboursement', 'ranbouse', 'ranbousman', 'pwoblem', 'problème',
    'eske gen moun', 'eske gen yon responsab'
  ];

  return escalationKeywords.some(k => m.includes(k));
}

function detectPricingInquiry(message) {
  if (!message || typeof message !== 'string') return false;
  const m = message.toLowerCase();

  const pricingKeywords = [
    'pri', 'prix', 'konbyen', 'combien', 'tarif', 'tarifs', 'koute', 'coûte', 'cout', 'coût',
    'katalòg', 'katalog', 'catalogue', 'lis pri', 'liste des prix', 'brochure', 'menu', 'forfait', 'forfaits'
  ];

  return pricingKeywords.some(k => m.includes(k));
}

// --------------------------------------------
// GÉNÉRATION DE FICHES CONTACTS VCARD & LISTES WHATSAPP (.VCF)
// --------------------------------------------
function generateVCardString(name, phone, note = '', category = 'DALIGHT') {
  const clean = String(phone || '').replace(/\D/g, '');
  const formatted = clean.length === 8 ? ('+509' + clean) : ('+' + clean);
  const displayName = name ? `[${category}] ${name}` : `[${category}] ${formatted}`;
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${displayName}`,
    `N:;${displayName};;;`,
    `TEL;TYPE=CELL:${formatted}`,
    `CATEGORIES:${category}`,
    `NOTE:${note || 'Enregistre otomatikman pa Concierge IA DALIGHT'}`,
    'END:VCARD'
  ].join('\r\n');
}

function generateMultiContactVcf(leads, categoryName = 'DALIGHT') {
  if (!Array.isArray(leads) || !leads.length) return '';
  return leads.map(l => {
    const clean = String(l.phone || '').replace(/\D/g, '');
    const formatted = clean.length === 8 ? ('+509' + clean) : ('+' + clean);
    let cat = 'DALIGHT-KLIYAN';
    if (l.status === 'reservation_en_cours') cat = 'DALIGHT-REZÈV';
    else if (l.status === 'en_attente_responsable') cat = 'DALIGHT-ATTENTE';
    else if (l.status === 'fenk_ekri') cat = 'DALIGHT-NOUVO';

    const displayName = l.client_name ? `[${cat}] ${l.client_name}` : `[${cat}] ${formatted}`;
    return [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${displayName}`,
      `N:;${displayName};;;`,
      `TEL;TYPE=CELL:${formatted}`,
      `CATEGORIES:${categoryName || cat}`,
      `NOTE:Dènye mesaj: ${l.last_message ? l.last_message.replace(/\r?\n/g, ' ') : 'DALIGHT Client'}`,
      'END:VCARD'
    ].join('\r\n');
  }).join('\r\n');
}

// --------------------------------------------
// ALERTE INSTANTANÉE RESPONSABLE DALIGHT (+509 4747-7221) AVEC FICHE CONTACT VCARD ATTACHÉE
// --------------------------------------------
async function dispatchBookingAlertToDalight(clientPhone, clientMessage, dalightPhone = "50947477221", alertType = "RÉSERVATION", clientName = null) {
  const cleanClient = String(clientPhone || '').replace(/\D/g, '');
  const formattedClient = cleanClient.length === 8 ? ('509' + cleanClient) : cleanClient;
  const directChatLink = formattedClient ? ('https://wa.me/' + formattedClient) : 'Numéro non spécifié';

  let categoryTag = "DALIGHT-REZÈV";
  let titleEmoji = '🌿 *ALERTE DALIGHT — INTENTION DE RÉSERVATION WHATSAPP*';
  if (alertType === "RESPONSABLE") {
    categoryTag = "DALIGHT-ATTENTE";
    titleEmoji = '🚨 *ALERTE DALIGHT — CLIENT EN ATTENTE DU RESPONSABLE*';
  } else if (alertType === "NOUVO") {
    categoryTag = "DALIGHT-NOUVO";
    titleEmoji = '👋 *ALERTE DALIGHT — NOUVEAU CLIENT SUR WHATSAPP BUSINESS*';
  }

  const alertText = 
    titleEmoji + '\n\n' +
    '👤 *Client :* +' + formattedClient + '\n' +
    '💬 *Message client :* « ' + clientMessage + ' »\n' +
    '⏰ *Heure :* ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '\n\n' +
    '📇 *Fiche Contact (.vcf) :* Mwen atache fichye kontak la dirèkteman anba mesaj sa a. Klike sou li sou telefòn lan pou anrejistre nimewo sa a touswit nan kontak WhatsApp ou !\n\n' +
    '👉 *Prendre le relais immédiatement sur WhatsApp :*\n' +
    directChatLink;

  try {
    const gatewayUrl = process.env.CVISUAL_WA_BASE_URL || 'https://cvisual-whatsapp-gateway-e79p.onrender.com';
    const apiKey = process.env.CVISUAL_WA_API_KEY || 'cv_live_c49cffb16d81c93c65e3458349643294ada76c645b16e40c';

    // Génération automatique du vCard pour enregistrement direct sur le téléphone
    const vcardStr = generateVCardString(clientName, formattedClient, `Message: ${clientMessage}`, categoryTag);
    const base64Vcf = Buffer.from(vcardStr, 'utf8').toString('base64');

    const res = await fetch(gatewayUrl + '/api/v1/messages/send', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        account_index: 3,
        to: dalightPhone,
        message: alertText,
        mode: 'sync',
        kind: 'manual_direct',
        pdf_base64: base64Vcf,
        pdf_file_name: `Contact_${formattedClient}_${categoryTag}.vcf`
      })
    });

    const data = await res.json().catch(() => ({}));
    return { success: res.ok, data, alertText };
  } catch(err) {
    console.warn("Failed to dispatch alert to DALIGHT number:", err.message);
    return { success: false, error: err.message, alertText };
  }
}

// --------------------------------------------
// ENVOI D'UNE LISTE COMPLÈTE DE CONTACTS VCARD SUR LE WHATSAPP DALIGHT (+509 4747-7221)
// --------------------------------------------
async function sendVcfContactListToDalight(listType = 'all', dalightPhone = "50947477221") {
  const leads = await getConciergeLeads();
  let filtered = leads;
  let listLabel = 'Tout Kontak yo';
  let categoryTag = 'DALIGHT-TOUT';

  if (listType === 'reservation_en_cours') {
    filtered = leads.filter(l => l.status === 'reservation_en_cours');
    listLabel = 'Rezèvasyon ki ap Fèt';
    categoryTag = 'DALIGHT-REZÈV';
  } else if (listType === 'en_attente_responsable') {
    filtered = leads.filter(l => l.status === 'en_attente_responsable');
    listLabel = 'Kliyan En Attente Responsab';
    categoryTag = 'DALIGHT-ATTENTE';
  } else if (listType === 'fenk_ekri') {
    filtered = leads.filter(l => l.status === 'fenk_ekri');
    listLabel = 'Kliyan ki Fenk Ekri';
    categoryTag = 'DALIGHT-NOUVO';
  } else if (listType === 'ia_en_cours') {
    filtered = leads.filter(l => l.status === 'ia_en_cours');
    listLabel = 'Kliyan IA ap Diskite avè yo';
    categoryTag = 'DALIGHT-IA';
  }

  if (!filtered.length) {
    return { success: false, error: 'Pa gen kontak nan lis sa a kounye a.' };
  }

  const vcfBundle = generateMultiContactVcf(filtered, categoryTag);
  const base64Vcf = Buffer.from(vcfBundle, 'utf8').toString('base64');
  const fileName = `Lis_${listLabel.replace(/[\s\/]/g, '_')}_${filtered.length}_kontak.vcf`;

  const messageText = 
    `📑 *DALIGHT — LIS KONTAK WHATSAPP:* ${listLabel}\n\n` +
    `👤 *Total Kontak :* ${filtered.length} kliyan\n` +
    `⏰ *Dat / Lè :* ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}\n\n` +
    `📲 *Kouman pou w sèvi avè l sou telefòn ou :*\n` +
    `1. Klike sou fichye *.vcf* ki tache anba a.\n` +
    `2. Telefòn ou ap mande w: « Enpòte tout kontak yo ? » Peze *Wi*.\n` +
    `3. Nan WhatsApp ou, ou ka ale nan *Nouvelle liste de diffusion* (Liste de Diffusion) oswa *Étiquettes* epi chwazi kontak sa yo fasilman !\n\n` +
    `_Fichye sa a prepare otomatikman pa Concierge IA DALIGHT._`;

  try {
    const gatewayUrl = process.env.CVISUAL_WA_BASE_URL || 'https://cvisual-whatsapp-gateway-e79p.onrender.com';
    const apiKey = process.env.CVISUAL_WA_API_KEY || 'cv_live_c49cffb16d81c93c65e3458349643294ada76c645b16e40c';

    const res = await fetch(gatewayUrl + '/api/v1/messages/send', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        account_index: 3,
        to: dalightPhone,
        message: messageText,
        mode: 'sync',
        kind: 'manual_direct',
        pdf_base64: base64Vcf,
        pdf_file_name: fileName
      })
    });

    const data = await res.json().catch(() => ({}));
    return { success: res.ok, data, count: filtered.length, fileName };
  } catch(err) {
    console.warn("Failed to send vcf contact list to DALIGHT number:", err.message);
    return { success: false, error: err.message };
  }
}

// --------------------------------------------
// ENVOI GROUPÉ DIRECT (PUSH BROADCAST) SANS MANIPULATION MANUELLE SUR LE TÉLÉPHONE
// --------------------------------------------
async function pushBroadcastToList(listType = 'all', messageText, options = {}) {
  const leads = await getConciergeLeads();
  let filtered = leads;
  let listLabel = 'Tout Kontak yo';

  if (listType === 'reservation_en_cours') {
    filtered = leads.filter(l => l.status === 'reservation_en_cours');
    listLabel = 'Rezèvasyon ki ap Fèt';
  } else if (listType === 'en_attente_responsable') {
    filtered = leads.filter(l => l.status === 'en_attente_responsable');
    listLabel = 'Kliyan En Attente';
  } else if (listType === 'fenk_ekri') {
    filtered = leads.filter(l => l.status === 'fenk_ekri');
    listLabel = 'Kliyan ki Fenk Ekri';
  } else if (listType === 'ia_en_cours') {
    filtered = leads.filter(l => l.status === 'ia_en_cours');
    listLabel = 'Kliyan IA ap Pale avèk yo';
  }

  if (!filtered.length) {
    return { success: false, error: 'Pa gen okenn kontak nan lis sa a kounye a.' };
  }

  if (!messageText || !messageText.trim()) {
    return { success: false, error: 'Mesaj la pa ka vid.' };
  }

  const gatewayUrl = process.env.CVISUAL_WA_BASE_URL || 'https://cvisual-whatsapp-gateway-e79p.onrender.com';
  const apiKey = process.env.CVISUAL_WA_API_KEY || 'cv_live_c49cffb16d81c93c65e3458349643294ada76c645b16e40c';

  const cleanMessage = formatForWhatsApp(messageText);
  let sentCount = 0;
  let failedCount = 0;
  const details = [];

  for (const lead of filtered) {
    const cleanPhone = String(lead.phone || '').replace(/\D/g, '');
    const formatted = cleanPhone.length === 8 ? ('509' + cleanPhone) : cleanPhone;
    if (formatted.length < 8) continue;

    try {
      const payload = {
        account_index: 3,
        to: formatted,
        message: cleanMessage,
        mode: options.mode || 'async',
        kind: options.kind || 'manual'
      };

      if (options.pdf_base64) {
        payload.pdf_base64 = options.pdf_base64;
        payload.pdf_file_name = options.pdf_file_name || 'DALIGHT.pdf';
      }

      const res = await fetch(gatewayUrl + '/api/v1/messages/send', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        sentCount++;
        details.push({ phone: formatted, status: 'sent' });
      } else {
        failedCount++;
        details.push({ phone: formatted, status: 'error', code: res.status });
      }
    } catch(err) {
      failedCount++;
      details.push({ phone: formatted, status: 'failed', error: err.message });
    }
  }

  return {
    success: sentCount > 0,
    total: filtered.length,
    sentCount,
    failedCount,
    listLabel,
    details
  };
}

// --------------------------------------------
// MOTEUR LOCAL DE REPLI INTELLIGENT (DYNAMIQUE, HUMAIN & DÉTAILLÉ)
// --------------------------------------------
function generateSmartLocalResponse(input, liveServices = [], pdfConfig = null, langPref = 'auto') {
  const text = (input || '').toLowerCase().trim();
  const haitiTime = getHaitiTimeContext();
  const isExplicitBonswa = text.includes('bonswa') || text.includes('bonsoir');
  const isExplicitBonjou = text.includes('bonjou') || text.includes('bonjour');
  const isBonswa = isExplicitBonswa || (!isExplicitBonjou && !haitiTime.isMorning);

  // Détection de la langue : Créole vs Français
  const creoleKeywords = ['bonjou', 'bonswa', 'sak pase', 'koman', 'kòman', 'kijan', 'sevis', 'sèvis', 'masaj', 'konbyen', 'pri', 'nou', 'genyen', 'mwen', 'm vle', 'm renmen', 'ou', 'li', 'randevou', 'rezerve', 'rezève', 'pale', 'pou', 'nan', 'ak', 'fè', 'fe', 'tèt', 'tet', 'cheve'];
  const detectedCreole = creoleKeywords.some(w => text.includes(w));
  const useCreole = (langPref === 'ht') || (langPref !== 'fr' && detectedCreole);

  const salut = useCreole
    ? (isBonswa ? "Bonswa e byenveni nan DALIGHT !" : "Bonjou e byenveni nan DALIGHT !")
    : (isBonswa ? "Bonsoir et bienvenue chez DALIGHT !" : "Bonjour et bienvenue chez DALIGHT !");

  let pdfMention = "";
  if (pdfConfig && (pdfConfig.pdf_base64 || pdfConfig.pdf_url)) {
    pdfMention = useCreole
      ? "\n\n📄 *Mwen atache tou katalòg ofisyèl PDF nou an pou w ka wè tout rityèl yo ak pri yo an detay.*"
      : "\n\n📄 *Je vous transmets également notre catalogue officiel complet en format PDF pour que vous ayez tous les rituels et détails sous les yeux.*";
  }

  // 1. Demande de contact avec un responsable humain / question incomprise
  if (detectEscalationIntent(text)) {
    return useCreole
      ? (salut + "\n\n" +
         "Mèsi anpil pou mesaj ou a ! Pou nou ka ba ou enfòmasyon ki pi egzat e pèsonalize a, tanpri pran yon ti pasyans :\n\n" +
         "Mwen transmèt demann ou an bay responsab nou an touswit ki pral pran relè a epi reponn ou dirèkteman la a sou WhatsApp.")
      : (salut + "\n\n" +
         "Je vous remercie pour votre message ! Afin de vous apporter la réponse la plus précise et personnalisée, je vous prie de patienter un court instant :\n\n" +
         "Je transmets immédiatement votre demande à notre responsable qui va prendre le relais et vous répondre personnellement ici même sur WhatsApp.");
  }

  // 2. Salutation simple ("Bonjour", "Bonjou", "Bonswa", "Salut", "Sak pase")
  const isGreetingOnly = /^(bonjour|bonjou|bonswa|bonsoir|salut|hello|hi|sak pase|koman ou ye|kòman ou ye|allo|alo)[s!?.]*$/i.test(text);
  if (isGreetingOnly) {
    return useCreole
      ? (salut + " Se yon gwo plezi pou nou akeyi w nan *DALIGHT*, sanctuaire byennèt ou nan Delmas 65.\n\n" +
         "Kòman nou ka akonpaye w jodi a ? Èske w ta renmen dekouvri rityèl *Head Spa Japonè* nou yo, *Masaj kò* nou yo, oswa ou ta renmen rezève yon moman detant ?")
      : (salut + " C'est un réel plaisir de vous accueillir chez *DALIGHT*, votre sanctuaire de bien-être à Delmas 65.\n\n" +
         "Comment puis-je vous accompagner aujourd'hui ? Aimeriez-vous découvrir nos rituels de *Head Spa Japonais*, nos *Massages relaxants*, ou souhaitez-vous réserver votre moment de détente ?");
  }

  // 3. Routage STRICT : Massage relaxant du corps ("masaj", "massage", "detant ko", "detant kò")
  const isMassageRequest = text.includes('masaj') || text.includes('massage') || text.includes('kò') || text.includes('ko relax') || text.includes('detant kò');
  if (isMassageRequest) {
    return formatForWhatsApp(
      useCreole
        ? (salut + "\n\n" +
           "Men detay sou fòmil *Masaj kò relaxant* nou genyen nan DALIGHT :\n\n" +
           "• *Silver Package Massage* (45 min) — *10 000 HTG* (Duo Besties/Koup : 15 000 HTG)\n" +
           "  _Enkli : Bain moussant cho ak relaxant, Dite oswa Kafe sèvi avèk swen, gran masaj relaxant sou tout kò a pou retire tout fatig ak estrès._\n\n" +
           "• *Golden Package Massage* (45 min) — *12 000 HTG* (Duo : 20 000 HTG)\n" +
           "  _Enkli : Bain moussant santi bon, yon vè Bon Diven, bèl plato charkitri gourmand, gran masaj relaxant sou tout kò a._\n\n" +
           "• *Diamond Package Massage* (45 min) — *15 000 HTG* (Duo : 25 000 HTG)\n" +
           "  _Enkli : Fòmil espesyal selebrasyon / anivèsè ak gato anivèsè, diven oswa chanpay, bain moussant d'eksepsyon, plato charkitri rafine ak gran masaj relaxant konplè._" +
           pdfMention + "\n\n" +
           "Kiyès nan masaj sa yo ki ta fè w plis plezi ?")
        : (salut + "\n\n" +
           "Voici le détail de nos forfaits pour les *Massages relaxants du corps* chez DALIGHT :\n\n" +
           "• *Silver Package* (45 min) — *10 000 HTG* (Duo Besties/Couple : 15 000 HTG)\n" +
           "  _Inclus : Bain moussant chaud et relaxant, Thé ou Café délicatement servi, massage relaxant complet du corps pour libérer le stress._\n\n" +
           "• *Golden Package* (45 min) — *12 000 HTG* (Duo : 20 000 HTG)\n" +
           "  _Inclus : Bain moussant parfumé, verre de vin fin, délicieux plateau de charcuterie, grand massage relaxant complet du corps._\n\n" +
           "• *Diamond Package* (45 min) — *15 000 HTG* (Duo : 25 000 HTG)\n" +
           "  _Inclus : Formule festive idéale pour anniversaire ou célébration avec gâteau gourmand, vin ou champagne, bain moussant, plateau de charcuterie et grand massage relaxant complet._" +
           pdfMention + "\n\n" +
           "Lequel de ces massages relaxants vous ferait le plus plaisir ?")
    );
  }

  // 4. Routage STRICT : Head Spa Japonais ("head spa", "headspa", "cheve", "tèt", "tet", "locks", "dreadlocks", "cuir chevelu")
  const isHeadSpaRequest = text.includes('head spa') || text.includes('headspa') || text.includes('cheve') || text.includes('tèt') || text.includes('tet') || text.includes('locks') || text.includes('dreadlock') || text.includes('hydrothérapie') || text.includes('idwoterapi');
  if (isHeadSpaRequest) {
    return formatForWhatsApp(
      useCreole
        ? (salut + "\n\n" +
           "Men detay ak pri ofisyèl pou swen *Head Spa Japonè* nou yo nan DALIGHT :\n\n" +
           "• *Silver Package Head Spa* (60 min) — *5 000 HTG* (Duo : 9 000 HTG)\n" +
           "  _Enkli : Analiz po tèt ak mikwoskòp, kaskad dlo tyèd idwoterapi japonèz, masaj tèt ak kou, kwafi pwotektè senp oswa woulo, ak Dite oswa Kafe ofri._\n\n" +
           "• *Golden Head Spa* (60 min) — *7 000 HTG* (Duo : 12 000 HTG)\n" +
           "  _Enkli : Analiz po tèt apwofondi, mask tretman pou cheve, gran masaj kò konplè, kwafi pwotektè, avèk yon vè Diven, Dite oswa Kafe._\n\n" +
           "• *Diamond Head Spa* (60 min) — *10 000 HTG*\n" +
           "  _Enkli : Rityèl siprèm idwoterapi japonèz, mask reparatè d'eksepsyon, gran masaj kò konplè, kwafi ekstra, avèk bon Diven, Dite oswa Kafe._\n\n" +
           "• *Silver Head Spa Dreadlocks* (60 min) — *6 000 HTG* (Duo : 10 000 HTG)\n" +
           "  _Enkli : Swen netwayaj ak ijyèn espesyal pou locks, masaj tèt ak kou, ak sechaj pwofesyonèl soye._\n\n" +
           "🎥 *Opsyon Videyo Souvni 4K :* +500 HTG (vèsyon rezo sosyal) oswa +1 000 HTG (itilizasyon prive WhatsApp sèlman)." +
           pdfMention + "\n\n" +
           "Kiyès nan swen Head Spa sa yo ou ta renmen viv ?")
        : (salut + "\n\n" +
           "Voici nos tarifs officiels et le contenu détaillé de nos soins de *Head Spa Japonais* chez DALIGHT :\n\n" +
           "• *Silver Package Head Spa* (60 min) — *5 000 HTG* (Duo : 9 000 HTG)\n" +
           "  _Inclus : Thé ou Café offert, analyse personnalisée du cuir chevelu, cascade d'hydrothérapie japonaise, massage crânien et de la nuque, coiffure protectrice simple ou mise en rouleaux._\n\n" +
           "• *Golden Head Spa* (60 min) — *7 000 HTG* (Duo : 12 000 HTG)\n" +
           "  _Inclus : Diagnostic cuir chevelu, masque capillaire traitant en profondeur, grand massage relaxant du corps entier, coiffure protectrice, avec vin, thé ou café au choix._\n\n" +
           "• *Diamond Head Spa* (60 min) — *10 000 HTG*\n" +
           "  _Inclus : L'expérience suprême avec masque réparateur d'exception, grand massage relaxant du corps entier, coiffure extra au choix, avec vin fin, thé ou café._\n\n" +
           "• *Silver Head Spa Dreadlocks* (60 min) — *6 000 HTG* (Duo : 10 000 HTG)\n" +
           "  _Inclus : Soin nettoyant et assainissant spécifique pour locks, massage crânien et séchage professionnel soigné._\n\n" +
           "🎥 *Option Vidéo Souvenir 4K :* +500 HTG (version réseaux sociaux) ou +1 000 HTG (usage privé exclusif WhatsApp)." +
           pdfMention + "\n\n" +
           "Quel soin aimeriez-vous réserver ?")
    );
  }

  // 5. Routage STRICT : Combos ("combo", "fòmil konplè", "formule complète")
  if (text.includes('combo') || text.includes('fòmil') || text.includes('fomil')) {
    return formatForWhatsApp(
      useCreole
        ? (salut + "\n\n" +
           "Men fòmil *Combos Detant Total* nou genyen nan DALIGHT :\n\n" +
           "• *Combo 1* (2h 30min) — *12 000 HTG* : Fasyal, Head Spa, Kwafi pwotektè, Masaj relaxant, Bain moussant.\n\n" +
           "• *Combo 2* (2h 30min) — *12 000 HTG* : Fasyal, Manikirk, Pedikirk, Masaj relaxant, Bain moussant.\n\n" +
           "• *Combo 3* (3h 30min) — *15 000 HTG* : Head Spa, Fasyal, Manikirk, Pedikirk spa, Masaj relaxant." +
           pdfMention + "\n\n" +
           "Kiyès nan Combo sa yo ki enterese w ?")
        : (salut + "\n\n" +
           "Voici nos formules *Combos Détente Totale* chez DALIGHT :\n\n" +
           "• *Combo 1* (2h 30min) — *12 000 HTG* : Facial, Head Spa, Coiffure protectrice, Massage relaxant, Bain moussant.\n\n" +
           "• *Combo 2* (2h 30min) — *12 000 HTG* : Facial, Manucure, Pédicure, Massage relaxant, Bain moussant.\n\n" +
           "• *Combo 3* (3h 30min) — *15 000 HTG* : Head Spa, Facial, Manucure, Pédicure spa, Massage relaxant." +
           pdfMention + "\n\n" +
           "Laquelle de ces formules vous ferait plaisir ?")
    );
  }

  // 6. Adresse & Horaires
  if (text.includes('kote') || text.includes('adrès') || text.includes('adres') || text.includes('adresse') || text.includes('localisation') || text.includes('situé') || text.includes('horaire') || text.includes('heure') || text.includes('kote nou ye')) {
    return useCreole
      ? (salut + "\n\n" +
         "Se yon plezi pou nou akeyi w nan enstiti nou an :\n\n" +
         "📍 *Adrès nou :*\n" +
         "Delmas 65, Rue Faustin Premier / Rue Durandisse #10, Pòtoprens, Ayiti.\n" +
         "*(Yon anviwònman kalm, eligan e an sekirite avèk pakin prive ki rezève pou kliyan nou yo).*\n\n" +
         "⏰ *Lè nou louvri :*\n" +
         "Nou louvri *chak jou (Lendi rive Dimanch, 7 jou sou 7) soti 07h00 nan maten rive 17h00 nan aprèmidi*.\n\n" +
         "Ki jou ak ki lè ki ta pi bon pou ou pou w vin pase yon bèl moman detant ?")
      : (salut + "\n\n" +
         "C'est avec grand plaisir que nous vous accueillons dans notre institut :\n\n" +
         "📍 *Notre Adresse :*\n" +
         "Delmas 65, Rue Faustin Premier / Rue Durandisse #10, Port-au-Prince, Haïti.\n" +
         "*(Un cadre paisible, élégant et sécurisé avec un parking privé réservé à notre clientèle).*\n\n" +
         "⏰ *Nos Horaires d'Ouverture :*\n" +
         "Nous sommes ouverts *tous les jours (Lundi au Dimanche, 7j/7) de 07h00 à 17h00*.\n\n" +
         "Quel jour et quelle heure vous conviendraient le mieux pour votre venue ?");
  }

  // 7. Demande générale de prix / tarifs / services
  if (detectPricingInquiry(text) || text.includes('sèvis') || text.includes('sevis') || text.includes('service') || text.includes('proposez')) {
    return formatForWhatsApp(
      useCreole
        ? (salut + "\n\n" +
           "Nan *DALIGHT*, nou ofri bèl eksperyans byennèt pou rejenere kò w ak lespri w :\n\n" +
           "• *Head Spa Japonè* (apati 5 000 HTG) : Swen pwofon pou po tèt, kaskad dlo idwoterapi, masaj tèt ak kou, ak bwason ofri.\n\n" +
           "• *Masaj Kò Relaxant* (apati 10 000 HTG) : Bain moussant cho, bèl masaj konplè sou tout kò a, diven/charkitri.\n\n" +
           "• *Combos Detant Total* (apati 12 000 HTG) : Asosyasyon Head Spa, fasyal, manikirk/pedikirk ak masaj." +
           pdfMention + "\n\n" +
           "Èske se plis yon swen *Head Spa*, yon *Masaj kò*, oswa yon *Combo* ki ta fè w plezi jodi a ? Mwen la pou m gide w etap pa etap !")
        : (salut + "\n\n" +
           "Chez *DALIGHT*, nous proposons des rituels d'exception conçus pour régénérer le corps et l'esprit :\n\n" +
           "• *Head Spa Japonais* (dès 5 000 HTG) : Rituel signature sous cascade d'hydrothérapie, analyse cuir chevelu, massage crânien et nuque, boisson offerte.\n\n" +
           "• *Massages Relaxants du Corps* (dès 10 000 HTG) : Bain moussant chaud, grand massage complet, vin fin ou charcuterie gourmande.\n\n" +
           "• *Combos Détente Totale* (dès 12 000 HTG) : Alliances sur-mesure de soins visage, manucure/pédicure, Head Spa et massage." +
           pdfMention + "\n\n" +
           "Quel type d'expérience de bien-être aimeriez-vous vivre avec nous ?")
    );
  }

  // 8. Réservation
  if (detectBookingIntent(text)) {
    return formatForWhatsApp(
      useCreole
        ? (salut + "\n\n" +
           "Se yon gwo plezi pou nou prepare akey ou nan *DALIGHT* !\n\n" +
           "Pou nou ka byen prepare moman detant ou a, tanpri fè nou konnen :\n" +
           "1. *Non ak siyati w*\n" +
           "2. *Swen ou chwazi a* (Head Spa, Masaj, Combo...)\n" +
           "3. *Dat ak lè* ou ta renmen vini an (nou louvri 7j/7 soti 7h maten rive 5h aprèmidi)\n\n" +
           "*(Pou rapèl : yon akonpt 50% pa MonCash oswa NatCash nan +509 4747-7221 konfime plas ou a nèt).*")
        : (salut + "\n\n" +
           "C'est avec un immense plaisir que nous préparons votre accueil chez *DALIGHT* !\n\n" +
           "Pour que je puisse organiser au mieux votre moment de détente, pouvez-vous me communiquer :\n" +
           "1. Votre *nom et prénom*\n" +
           "2. Le *soin choisi* (Head Spa, Massage, Combo...)\n" +
           "3. La *date et l'heure* souhaitées (nous sommes ouverts tous les jours de 7h à 17h)\n\n" +
           "*(Pour rappel bienveillant : un acompte de 50% par MonCash ou NatCash au +509 4747-7221 confirme et garantit définitivement votre créneau exclusif).*")
    );
  }

  // 9. Si le message n'est pas clair, transfert bienveillant au responsable
  return formatForWhatsApp(
    useCreole
      ? (salut + "\n\n" +
         "Byenveni nan *DALIGHT*, refij byennèt ou nan Delmas 65.\n\n" +
         "Pou nou ka ba ou enfòmasyon ki pi egzat la, tanpri pran yon ti pasyans : mwen transmèt mesaj ou a bay responsab nou an ki pral pran relè a epi reponn ou dirèkteman la a sou WhatsApp.\n\n" +
         "*(Ou ka rele nou tou dirèkteman sou +509 4747-7221).*")
      : (salut + "\n\n" +
         "Bienvenue chez *DALIGHT*, votre havre de paix à Delmas 65.\n\n" +
         "Afin de vous donner la réponse la plus précise et personnalisée, je vous prie de patienter un court instant : je transmets votre message à notre responsable qui va prendre le relais et vous répondre directement ici sur WhatsApp.\n\n" +
         "*(Vous pouvez également nous joindre directement au +509 4747-7221).*")
  );
}

// --------------------------------------------
// APPEL IA GOOGLE GEMINI 3 FLASH
// --------------------------------------------
async function generateGeminiConciergeResponse(senderPhone, userMessage, apiKey = null) {
  const geminiConfig = await getGeminiConfig();
  const cleanKey = apiKey || process.env.GEMINI_API_KEY || geminiConfig.api_key || (await getGeminiApiKey()) || '';
  const langPref = geminiConfig.language || 'auto';
  const liveServices = await getLiveServices();
  const pdfConfig = await getConciergePdfConfig();
  const systemPrompt = buildSystemPrompt(liveServices, pdfConfig, langPref);
  const history = getConversationHistory(senderPhone);

  const candidateModels = [
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
    'gemini-3.1-flash-lite',
    'gemini-flash-latest'
  ];

  if (cleanKey) {
    for (const model of candidateModels) {
      try {
        const contentsPayload = [
          ...history,
          { role: 'user', parts: [{ text: userMessage }] }
        ];

        const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + cleanKey, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: {
              parts: [{ text: systemPrompt }]
            },
            contents: contentsPayload,
            generationConfig: {
              temperature: 0.35,
              maxOutputTokens: 2048,
              thinkingConfig: { thinkingBudget: 0 }
            }
          })
        });

        if (response.ok) {
          const data = await response.json();
          const rawAiText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawAiText) {
            const cleanText = formatForWhatsApp(rawAiText);
            recordTurn(senderPhone, 'user', userMessage);
            recordTurn(senderPhone, 'model', cleanText);
            return cleanText;
          }
        } else {
          const errText = await response.text();
          console.warn('[Gemini Concierge] ' + model + ' error status ' + response.status + ':', errText.slice(0, 150));
        }
      } catch (err) {
        console.warn('[Gemini Concierge] Call failed on ' + model + ':', err.message);
      }
    }
  }

  // Repli intelligent local connecté à la BDD
  const fallback = formatForWhatsApp(generateSmartLocalResponse(userMessage, liveServices, pdfConfig, langPref));
  recordTurn(senderPhone, 'user', userMessage);
  recordTurn(senderPhone, 'model', fallback);
  return fallback;
}

// --------------------------------------------
// VÉRIFICATION DU STATUT DE L'IA (ACTIVÉ / ÉTEINT)
// --------------------------------------------
let lastAutoreplyCheck = 0;
let cachedAutoreplyStatus = true;

async function isAiAutoReplyEnabled() {
  const now = Date.now();
  if (now - lastAutoreplyCheck < 10000) {
    return cachedAutoreplyStatus;
  }
  try {
    const res = await fetch(SUPABASE_URL + '/rest/v1/settings?key=eq.gemini_config', {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + SUPABASE_KEY
      }
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data[0] && data[0].value) {
        const val = data[0].value;
        if (val.autoreply === false || val.enabled === false) {
          cachedAutoreplyStatus = false;
          lastAutoreplyCheck = now;
          return false;
        }
      }
    }
    cachedAutoreplyStatus = true;
    lastAutoreplyCheck = now;
    return true;
  } catch (err) {
    console.warn('[Concierge IA] Settings check error:', err.message);
    return cachedAutoreplyStatus;
  }
}

// --------------------------------------------
// GESTIONNAIRE COMPLET DE MESSAGE ENTRANT WHATSAPP
// --------------------------------------------
async function handleIncomingWhatsAppMessage(senderPhone, messageText, options = {}) {
  const cleanPhone = String(senderPhone || '').replace(/\D/g, '');
  const isEnabled = (options.autoreply !== undefined) ? Boolean(options.autoreply) : await isAiAutoReplyEnabled();
  
  const isBooking = detectBookingIntent(messageText);
  const isEscalation = detectEscalationIntent(messageText);
  const isPricing = detectPricingInquiry(messageText);

  const pdfConfig = await getConciergePdfConfig();
  const allLeads = await getConciergeLeads();
  const existingLead = allLeads.find(l => l.phone === cleanPhone);
  const isBrandNew = !existingLead;

  // Détermination du statut de la conversation pour le suivi admin & CRM
  let leadStatus = 'ia_en_cours';
  if (isEscalation) {
    leadStatus = 'en_attente_responsable';
  } else if (isBooking) {
    leadStatus = 'reservation_en_cours';
  } else if (isBrandNew) {
    // Si le numéro n'a jamais été enregistré, il est automatiquement ajouté sous "Fenk Ekri"
    leadStatus = 'fenk_ekri';
  } else {
    leadStatus = 'ia_en_cours';
  }

  // Alerte instantanée au salon DALIGHT si intention de réservation OU demande de responsable OU nouveau contact (PUSH automatique)
  let alertResult = null;
  if (isBooking || isEscalation || (isBrandNew && options.pushOnNewContact !== false)) {
    const dalightNumber = options.dalightAlertPhone || "50947477221";
    let alertType = "NOUVO";
    if (isEscalation) alertType = "RESPONSABLE";
    else if (isBooking) alertType = "RÉSERVATION";
    alertResult = await dispatchBookingAlertToDalight(cleanPhone, messageText, dalightNumber, alertType);
  }

  // Si l'IA est éteinte par l'administrateur
  if (!isEnabled) {
    console.log(`[Concierge IA] Réponse automatique ÉTEINTE par l'administrateur pour ${cleanPhone}.`);
    
    // On enregistre quand même le contact dans la liste d'attente admin !
    await saveOrUpdateConciergeLead({
      phone: cleanPhone,
      message: messageText,
      reply: null,
      status: 'en_attente_responsable',
      intent: isBooking ? 'reservation' : (isEscalation ? 'escalation' : 'question')
    });

    return {
      reply: null,
      isBookingIntent: isBooking,
      isEscalation: isEscalation,
      alertSent: (isBooking || isEscalation) && (alertResult?.success || false),
      alertDetails: alertResult,
      aiDisabled: true,
      pdfAttachment: null
    };
  }

  // Génération de la réponse IA
  let reply = await generateGeminiConciergeResponse(cleanPhone, messageText, options.geminiApiKey || null);

  // Vérifier si la réponse générée indique un transfert au responsable
  if (reply.toLowerCase().includes('patienter un court instant') || reply.toLowerCase().includes('notre responsable qui va prendre le relais') || reply.toLowerCase().includes('pran yon ti pasyans')) {
    leadStatus = 'en_attente_responsable';
    if (!alertResult) {
      const dalightNumber = options.dalightAlertPhone || "50947477221";
      alertResult = await dispatchBookingAlertToDalight(cleanPhone, messageText, dalightNumber, "RESPONSABLE");
    }
  }

  // Préparation de la pièce jointe PDF si demandée
  let pdfAttachment = null;
  if (isPricing && pdfConfig && pdfConfig.auto_send_on_pricing !== false) {
    if (pdfConfig.pdf_base64) {
      pdfAttachment = {
        pdf_base64: pdfConfig.pdf_base64,
        pdf_file_name: pdfConfig.file_name || 'DALIGHT_Grille_Tarifaire_Services.pdf'
      };
    } else if (pdfConfig.pdf_url) {
      pdfAttachment = {
        pdf_url: pdfConfig.pdf_url,
        pdf_file_name: pdfConfig.file_name || 'DALIGHT_Grille_Tarifaire_Services.pdf'
      };
    }
  }

  // Enregistrement / Mise à jour du Lead dans Supabase
  await saveOrUpdateConciergeLead({
    phone: cleanPhone,
    message: messageText,
    reply: reply,
    status: leadStatus,
    intent: isBooking ? 'reservation' : (isEscalation ? 'escalation' : (isPricing ? 'pricing' : 'general'))
  });

  return {
    reply,
    isBookingIntent: isBooking,
    isEscalation: isEscalation,
    alertSent: (isBooking || isEscalation) && (alertResult?.success || false),
    alertDetails: alertResult,
    aiDisabled: false,
    pdfAttachment: pdfAttachment,
    status: leadStatus
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    DALIGHT_KNOWLEDGE_BASE,
    formatForWhatsApp,
    generateVCardString,
    generateMultiContactVcf,
    sendVcfContactListToDalight,
    getLiveServices,
    getConciergePdfConfig,
    getConciergeLeads,
    saveOrUpdateConciergeLead,
    buildSystemPrompt,
    generateGeminiConciergeResponse,
    generateSmartLocalResponse,
    detectBookingIntent,
    detectEscalationIntent,
    detectPricingInquiry,
    dispatchBookingAlertToDalight,
    pushBroadcastToList,
    isAiAutoReplyEnabled,
    handleIncomingWhatsAppMessage
  };
}
