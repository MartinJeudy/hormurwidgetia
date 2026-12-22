import React, { useState, useRef, useEffect } from 'react';
import {
  X, Send, Mic, Square, RotateCcw, ChevronRight, ArrowUpRight,
  Calendar, Music, Home, Ticket, Play, Image as ImageIcon, MessageCircle
} from 'lucide-react';
import styles from './widgetStyles';
import Bulles from './Bulles';
import {
  ACCEPTS, MAX_SAVED_MESSAGES, composeForAgent, contextRow, interruptedBy, isGiven,
  isHormurSite, readConversation, readGiven, readRequest, settle, titleOf
} from './conversation';

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Réglages
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const CHAT_URL = '/.netlify/functions/chat';
const CACHE_DURATION = 10 * 60 * 1000;
const REQUEST_TIMEOUT = 28000;
// Conversation gardée le temps de la visite : fermer puis rouvrir le widget,
// ou changer de page, ne fait pas perdre les résultats. Le site, quand il sait
// la garder lui-même, fait foi : elle survit alors à l'onglet.
const CONVERSATION_KEY = 'hormur_widget_conversation_v2';
// Dates des réponses offertes sans compte (voir settle).
const GIVEN_KEY = 'hormur_widget_offertes_v1';
// Marge gardée en bas sur téléphone quand le site hôte ne gère pas lui-même
// la hauteur visible (ancienne intégration).
const LEGACY_BOTTOM_MARGIN = 80;

const WELCOME = 'Bonjour\u00A0! Que cherchez-\u2060vous sur\u00A0Hormur\u00A0?';

// Les trois recherches possibles. La clef « profile » est celle attendue par
// l'agent : qui cherche un artiste est un hôte, qui cherche un lieu est un
// artiste, qui cherche un événement est un spectateur.
const CHOICES = [
  {
    profile: 'spectateur',
    Icon: Ticket,
    label: 'Un événement',
    desc: 'Concert, spectacle ou exposition près de chez vous',
    said: 'Je cherche un événement',
    reply: 'Dans quelle ville, et pour quand\u00A0?',
    placeholder: 'Ex. : Lyon, samedi'
  },
  {
    profile: 'hote',
    Icon: Music,
    label: 'Un artiste',
    desc: 'Pour une soirée chez vous ou dans votre lieu',
    said: 'Je cherche un artiste',
    reply: "Dans quelle ville, et quel type d'artiste cherchez-\u2060vous\u00A0? (musique,\u00A0théâtre…)",
    placeholder: 'Ex. : Nantes, du jazz'
  },
  {
    profile: 'artiste',
    Icon: Home,
    label: 'Un lieu',
    desc: 'Pour présenter votre art',
    said: 'Je cherche un lieu',
    reply: 'Dans quelle ville, et quel type de lieu cherchez-\u2060vous pour votre art\u00A0? (appartement,\u00A0jardin…)',
    placeholder: 'Ex. : Lille, un jardin'
  }
];

// Invitation à créer un compte, sous des résultats, pour qui n'en a pas :
// selon ce qui vient d'être trouvé. Elle n'empêche jamais de continuer.
const INVITES = {
  Artiste: ['Un artiste vous plaît\u00A0?', 'Créez votre compte gratuit pour lui écrire.'],
  Lieu: ['Un lieu vous plaît\u00A0?', 'Créez votre compte gratuit pour y proposer votre art.'],
  'Événement': ['Une sortie vous tente\u00A0?', 'Créez votre compte gratuit pour garder vos coups de cœur.']
};

// Réponse à découvrir avec un compte : ce qui vient d'être trouvé, au
// singulier puis au pluriel.
const FOUND = {
  Artiste: [
    ['Un artiste trouvé pour\u00A0vous', 'Créez votre compte gratuit pour le découvrir et lui écrire.'],
    ['artistes trouvés pour\u00A0vous', 'Créez votre compte gratuit pour les découvrir et leur écrire.']
  ],
  Lieu: [
    ['Un lieu trouvé pour\u00A0vous', 'Créez votre compte gratuit pour le découvrir et y proposer votre art.'],
    ['lieux trouvés pour\u00A0vous', 'Créez votre compte gratuit pour les découvrir et y proposer votre art.']
  ],
  'Événement': [
    ['Un événement trouvé pour\u00A0vous', 'Créez votre compte gratuit pour le découvrir.'],
    ['événements trouvés pour\u00A0vous', 'Créez votre compte gratuit pour les découvrir.']
  ]
};

const TYPE_LABELS = {
  artiste: 'Artiste',
  artist: 'Artiste',
  lieu: 'Lieu',
  place: 'Lieu',
  evenement: 'Événement',
  'événement': 'Événement',
  event: 'Événement'
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Outils
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const loadConversation = () => {
  try {
    return readConversation(JSON.parse(sessionStorage.getItem(CONVERSATION_KEY)));
  } catch (e) {
    return null;
  }
};

const saveConversation = (conversation) => {
  try {
    sessionStorage.setItem(CONVERSATION_KEY, JSON.stringify(conversation));
  } catch (e) { /* stockage indisponible : la conversation vit le temps de l'onglet */ }
};

const clearConversation = () => {
  try {
    sessionStorage.removeItem(CONVERSATION_KEY);
  } catch (e) { /* rien à effacer */ }
};

// Réponses offertes sans compte : gardées par le navigateur, ou le temps de la
// page s'il refuse.
let givenHere = [];

const loadGiven = () => {
  try {
    return readGiven(JSON.parse(localStorage.getItem(GIVEN_KEY)));
  } catch (e) {
    return givenHere;
  }
};

const countGiven = () => {
  givenHere = readGiven([...loadGiven(), Date.now()]);
  try {
    localStorage.setItem(GIVEN_KEY, JSON.stringify(givenHere));
  } catch (e) { /* stockage indisponible : comptées le temps de la page */ }
};

// Réponses gardées dix minutes, par conversation : l'agent se souvient de ce
// qui a été dit dans la sienne, la même question ailleurs n'a pas la même
// réponse.
const getCacheKey = (message, scope) => {
  const normalized = message.toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .sort()
    .join('_');
  return `hormur_cache_${scope}_${normalized}`;
};

const getCachedResponse = (message, scope) => {
  try {
    const cacheKey = getCacheKey(message, scope);
    const cached = localStorage.getItem(cacheKey);
    if (!cached) return null;
    const { data, timestamp } = JSON.parse(cached);
    if (Date.now() - timestamp > CACHE_DURATION) {
      localStorage.removeItem(cacheKey);
      return null;
    }
    return data;
  } catch (e) {
    return null;
  }
};

const setCachedResponse = (message, scope, data) => {
  try {
    localStorage.setItem(getCacheKey(message, scope), JSON.stringify({ data, timestamp: Date.now() }));
    const allKeys = Object.keys(localStorage).filter((k) => k.startsWith('hormur_cache_'));
    if (allKeys.length > 50) {
      allKeys.slice(0, allKeys.length - 50).forEach((k) => localStorage.removeItem(k));
    }
  } catch (e) { /* stockage indisponible : pas de mémoire des réponses */ }
};

const extractYouTubeId = (url) => {
  if (!url) return null;
  const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[7].length === 11) ? match[7] : null;
};

// Format d'enregistrement accepté par le navigateur (Safari n'écrit pas de webm).
const pickAudioMime = () => {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
  for (const candidate of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) return candidate;
    } catch (e) { /* navigateur sans isTypeSupported */ }
  }
  return '';
};

const canRecordAudio = () =>
  typeof navigator !== 'undefined' &&
  !!navigator.mediaDevices &&
  typeof navigator.mediaDevices.getUserMedia === 'function' &&
  typeof MediaRecorder !== 'undefined';

const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onloadend = () => resolve(String(reader.result).split(',')[1]);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

const readHostManaged = () => {
  try {
    return new URLSearchParams(window.location.search).get('v') === '2';
  } catch (e) {
    return false;
  }
};

const isCoarsePointer = () => {
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch (e) {
    return false;
  }
};

// Vrai sur les plus petits téléphones : le champ y demande un texte court,
// pour qu'aucun exemple ne soit coupé à côté du micro et de l'envoi.
const useTinyScreen = () => {
  const [tiny, setTiny] = useState(false);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const query = window.matchMedia('(max-width: 359px)');
    const update = () => setTiny(query.matches);
    update();
    if (!query.addEventListener) return undefined;
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return tiny;
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Morceaux d'affichage
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Texte d'une réponse, avec les liens markdown [texte](url) rendus en boutons.
const MessageContent = ({ content }) => {
  if (!content) return null;
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = linkRegex.exec(content)) !== null) {
    const before = content.slice(lastIndex, match.index);
    if (before.trim()) parts.push({ type: 'text', value: before.trim() });
    parts.push({ type: 'link', label: match[1], url: match[2] });
    lastIndex = match.index + match[0].length;
  }
  const rest = content.slice(lastIndex);
  if (rest.trim()) parts.push({ type: 'text', value: rest.trim() });

  return (
    <>
      {parts.map((part, i) => (part.type === 'text' ? (
        <p key={i}>{part.value}</p>
      ) : (
        <a key={i} className="hw-link" href={part.url} target="_blank" rel="noopener noreferrer">
          {part.label}
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      )))}
    </>
  );
};

const typeOf = (result) => TYPE_LABELS[String(result.type || '').toLowerCase()];

// Image d'une fiche, ou celle de sa vidéo ; un dessin quand il n'y en a pas.
const ResultImage = ({ result, size = 26 }) => {
  const [failed, setFailed] = useState(false);
  const youtubeId = extractYouTubeId(result.video_url);
  const image = result.image_url || (youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : null);

  return image && !failed
    ? <img src={image} alt="" loading="lazy" onError={() => setFailed(true)} />
    : <ImageIcon size={size} aria-hidden="true" />;
};

const ResultCard = ({ result }) => {
  const youtubeId = extractYouTubeId(result.video_url);
  const typeLabel = typeOf(result);
  const meta = [result.city, result.date].filter(Boolean).join(' · ');
  const title = result.title || 'Sans titre';

  const inner = (
    <>
      <div className="hw-card-media">
        <ResultImage result={result} />
        {youtubeId && <span className="hw-card-play" aria-hidden="true"><Play size={12} fill="currentColor" /></span>}
      </div>
      <div className="hw-card-body">
        {typeLabel && <span className="hw-card-type">{typeLabel}</span>}
        <h4 className="hw-card-title">{title}</h4>
        {meta && <p className="hw-card-meta">{meta}</p>}
        {result.genre && <p className="hw-card-meta">{result.genre}</p>}
        {result.visualPrice && <p className="hw-card-price">{result.visualPrice}</p>}
      </div>
      {result.url && <ChevronRight className="hw-card-arrow" size={18} aria-hidden="true" />}
    </>
  );

  if (!result.url) return <div className="hw-card">{inner}</div>;

  return (
    <a
      className="hw-card"
      href={result.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${title}, voir la fiche (nouvel onglet)`}
    >
      {inner}
    </a>
  );
};

const CalendlyButton = ({ profile }) => {
  const button = profile === 'artiste'
    ? { label: 'Discuter avec Éléonore', url: 'https://calendly.com/eleonore-hormur/15min' }
    : { label: 'Échanger avec Martin', url: 'https://calendly.com/martin-jeudy/15min' };

  return (
    <a className="hw-secondary" href={button.url} target="_blank" rel="noopener noreferrer">
      <Calendar size={16} aria-hidden="true" />
      {button.label}
    </a>
  );
};

// Titre et raison de l'invitation, selon ce qui a été trouvé.
const inviteText = (results, locked) => {
  const type = INVITES[typeOf(results[0])] ? typeOf(results[0]) : 'Artiste';
  if (!locked) return INVITES[type];
  if (results.length === 1) return FOUND[type][0];
  const [found, why] = FOUND[type][1];
  return [`${results.length}\u00A0${found}`, why];
};

// Sous des fiches, elle accompagne. `locked` : elle tient lieu de réponse, avec
// les images de ce qui a été trouvé. Sans `onAccount`, elle reste dans le fil
// sans ses boutons : une plus récente les porte.
const AccountInvite = React.forwardRef(({ results, locked = false, onAccount }, ref) => {
  const [title, why] = inviteText(results, locked);

  return (
    <section ref={ref} className="hw-invite" aria-label={title} tabIndex={locked ? -1 : undefined}>
      {locked && (
        <div className="hw-found" aria-hidden="true">
          {results.slice(0, 5).map((result, i) => <span key={i}><ResultImage result={result} size={22} /></span>)}
        </div>
      )}
      <h4 className="hw-invite-title">{title}</h4>
      {onAccount && (
        <>
          <p className="hw-invite-text">{why} Votre recherche reprend juste après, là où vous en étiez.</p>
          <div className="hw-invite-actions">
            <button type="button" className="hw-primary" onClick={() => onAccount('signup')}>Créer mon compte</button>
            <button type="button" className="hw-text-btn" onClick={() => onAccount('login')}>J’ai déjà un compte</button>
          </div>
        </>
      )}
    </section>
  );
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Widget
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Début d'une conversation : les repères de la page, s'il y en a, puis l'accueil.
const opening = (page) => [
  ...(page && page.chips.length ? [{ type: 'context', chips: page.chips }] : []),
  { type: 'bot', content: WELCOME, welcome: true }
];

const HormurWidget = ({ isEmbed = false, bottomOffset = 20 }) => {
  const [initial] = useState(loadConversation);
  const [hostManaged] = useState(() => isEmbed && readHostManaged());
  const [recordingSupported] = useState(canRecordAudio);
  const isTiny = useTinyScreen();

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(() => (initial ? initial.messages : []));
  const [inputValue, setInputValue] = useState('');
  const [userProfile, setUserProfile] = useState(() => (initial ? initial.userProfile || null : null));
  const [sessionId, setSessionId] = useState(() => (initial ? initial.sessionId || null : null));
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  // Demande de la page d'où vient la personne (voir readRequest) ; null quand
  // le widget est ouvert depuis le menu.
  const [page, setPage] = useState(null);
  // « guest » ou « member » ; null tant que le site ne l'a pas dit.
  const [account, setAccount] = useState(null);
  // Retour après l'inscription : la conversation reprend.
  const [resumed, setResumed] = useState(false);
  // Message arrivé de la page pendant une recherche : il part juste après.
  const [queued, setQueued] = useState(null);
  const [greeted, setGreeted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 0,
    height: typeof window !== 'undefined' ? window.innerHeight : 0
  }));

  const threadEndRef = useRef(null);
  const lastBotRef = useRef(null);
  const inviteRef = useRef(null);
  const inputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const animationFrameRef = useRef(null);
  // Date du dernier échange.
  const updatedAtRef = useRef(initial ? initial.updatedAt : 0);
  // Origine du site, une fois reconnu ; s'il a déjà ouvert le widget ; et s'il
  // garde lui-même la conversation.
  const hostRef = useRef(null);
  const openedRef = useRef(false);
  const hostKeepsRef = useRef(false);
  const lastRequestRef = useRef(null);
  // Page à rattacher au prochain message : ses repères, sa ville.
  const attachedRef = useRef(null);
  // Même valeur que `account`, lue au retour d'une recherche : le site peut
  // l'avoir dite entre-temps.
  const accountRef = useRef(null);

  const activeChoice = CHOICES.find((choice) => choice.profile === userProfile);
  const hasConversation = messages.some((message) => message.type === 'user');
  const lastMessage = messages[messages.length - 1];
  const busy = isLoading || isTranscribing;
  // La dernière réponse attend un compte : l'invitation prend la place du champ.
  const held = account === 'guest' && !isLoading && !!lastMessage && lastMessage.locked === true;
  const canSend = inputValue.trim().length > 0 && !busy;

  // ───── Conversation ─────

  const pushMessages = (...added) => {
    updatedAtRef.current = Date.now();
    setMessages((prev) => [...prev, ...added]);
  };

  const tellHost = (message) => {
    if (hostRef.current) window.parent.postMessage(message, hostRef.current);
  };

  const botReply = (data) => ({
    type: 'bot',
    content: data.message || "Désolé, je n'ai pas de réponse.",
    results: Array.isArray(data.results) ? data.results : [],
    showCalendly: data.showCalendly === true
  });

  const botError = (content) => ({ type: 'bot', content, results: [], showCalendly: true });

  // La réponse de l'agent rejoint le fil : offerte, ou à découvrir avec un
  // compte. `before` : le fil avant la question.
  const receive = (data, before) => {
    const reply = settle(botReply(data), { account: accountRef.current, messages: before, given: loadGiven() });
    if (isGiven(reply, accountRef.current)) countGiven();
    if (reply.locked) tellHost({ type: 'HORMUR_WIDGET_LIMIT' });
    pushMessages(reply);
  };

  const askAccount = (action) => tellHost({ type: 'HORMUR_WIDGET_ACCOUNT', action, limit: held });

  const requestChat = (body, signal) => fetch(CHAT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      userProfile: userProfile || 'indefini',
      sessionId: sessionId || null,
      timestamp: new Date().toISOString(),
      ...body
    }),
    signal
  });

  // `now` : la conversation en cours. Donnée quand le site vient de la
  // transmettre, avant que l'état du composant ne la connaisse.
  const send = async (content, now = { messages, userProfile, sessionId }) => {
    const profile = now.userProfile || 'indefini';
    const attached = attachedRef.current;
    attachedRef.current = null;
    const row = attached && contextRow(now.messages, attached.chips);
    const context = attached ? attached.context : '';
    const asked = composeForAgent(content, { context, messages: now.messages, updatedAt: updatedAtRef.current });

    pushMessages(...(row ? [row] : []), { type: 'user', content, context });
    setIsLoading(true);
    setResumed(false);

    try {
      const scope = `${now.sessionId}_${profile}`;
      const cached = now.sessionId ? getCachedResponse(asked, scope) : null;
      if (cached) {
        receive(cached, now.messages);
        return;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
      let response;
      try {
        response = await requestChat({
          message: asked,
          audioData: null,
          userProfile: profile,
          sessionId: now.sessionId || null
        }, controller.signal);
      } finally {
        clearTimeout(timeoutId);
      }

      if (!response.ok) throw new Error('HTTP ' + response.status);

      const data = await response.json();
      if (data.sessionId && !now.sessionId) setSessionId(data.sessionId);

      if (now.sessionId && data.results && data.results.length > 0) {
        setCachedResponse(asked, scope, {
          message: data.message,
          results: data.results,
          showCalendly: data.showCalendly
        });
      }

      receive(data, now.messages);
    } catch (error) {
      pushMessages(botError(error.name === 'AbortError'
        ? 'La recherche a pris trop de temps. Pouvez-\u2060vous réessayer avec une demande plus courte\u00A0?'
        : "La recherche n'a pas abouti. Pouvez-\u2060vous réessayer\u00A0?"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = () => {
    const userMessage = inputValue.trim();
    if (!userMessage || busy) return;
    setInputValue('');
    send(userMessage);
  };

  // Ouverture demandée par le site. Les champs qui suivent ne viennent que
  // d'un site Hormur récent ; sans eux, rien ne change.
  const receiveOpen = (event) => {
    setIsOpen(true);
    if (!isHormurSite(event.origin)) return;
    hostRef.current = event.origin;
    if (event.data.account) {
      accountRef.current = event.data.account;
      setAccount(event.data.account);
    }

    // Le message arrive plusieurs fois : la conversation n'est reprise qu'à
    // la première, une demande n'est suivie qu'une fois.
    const first = !openedRef.current;
    openedRef.current = true;
    let now = { messages, userProfile, sessionId };
    if (first && event.data.conversation !== undefined) {
      hostKeepsRef.current = true;
      clearConversation();
      const kept = readConversation(event.data.conversation);
      now = kept || { messages: [], userProfile: null, sessionId: null };
      updatedAtRef.current = kept ? kept.updatedAt : 0;
      setMessages(now.messages);
      setUserProfile(now.userProfile);
      setSessionId(now.sessionId);
    }

    const received = readRequest(event.data.request);
    const request = received && received.id !== lastRequestRef.current ? received : null;
    if (request) lastRequestRef.current = request.id;

    // Fermée avant sa réponse, la recherche repart, sauf si la personne vient
    // d'écrire autre chose.
    const interrupted = first ? interruptedBy(now.messages) : null;
    if (interrupted && !(request && request.query)) {
      if (request && !request.resume) setPage(request);
      attachedRef.current = { chips: [], context: interrupted.context };
      setMessages(interrupted.messages);
      send(interrupted.content, { ...now, messages: interrupted.messages });
      return;
    }

    if (!request) return;
    const ongoing = now.messages.some((message) => message.type === 'user');
    if (request.resume) {
      setResumed(ongoing);
      return;
    }
    setPage(request);
    // Une conversation en cours garde son fil : la page ne s'y invite
    // qu'avec une nouvelle phrase.
    if (ongoing && !request.query) return;

    attachedRef.current = request;
    now = {
      ...now,
      messages: ongoing ? now.messages : opening(request),
      userProfile: request.profile || now.userProfile
    };
    setMessages(now.messages);
    setUserProfile(now.userProfile);
    if (!request.query) return;
    if (busy) setQueued(request.query);
    else send(request.query, now);
  };

  // La commande du site est toujours lue par la dernière version affichée.
  const receiveOpenRef = useRef(receiveOpen);
  receiveOpenRef.current = receiveOpen;

  const handleChoice = (choice) => {
    setUserProfile(choice.profile);
    pushMessages(
      { type: 'user', content: choice.said, choice: true },
      { type: 'bot', content: choice.reply }
    );
    if (!isCoarsePointer() && inputRef.current) inputRef.current.focus();
  };

  const handleReset = () => {
    if (isRecording) cancelRecording();
    if (hostKeepsRef.current) tellHost({ type: 'HORMUR_WIDGET_CONVERSATION', conversation: null });
    else clearConversation();
    attachedRef.current = page;
    setMessages([]);
    setUserProfile(page ? page.profile : null);
    setSessionId(null);
    setInputValue('');
    setResumed(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // ───── Voix ─────

  const releaseAudio = (recorder) => {
    try {
      if (recorder && recorder.stream) recorder.stream.getTracks().forEach((track) => track.stop());
    } catch (e) { /* flux déjà fermé */ }
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = null;
    if (audioContextRef.current) {
      try { audioContextRef.current.close(); } catch (e) { /* déjà fermé */ }
      audioContextRef.current = null;
    }
    analyserRef.current = null;
  };

  const analyzeAudio = () => {
    if (!analyserRef.current) return;
    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(dataArray);
    const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
    setAudioLevel(Math.min(100, average / 1.28));
    animationFrameRef.current = requestAnimationFrame(analyzeAudio);
  };

  const startRecording = async () => {
    if (busy || isRecording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setInputValue('');

      // Niveau sonore pour l'animation ; l'enregistrement fonctionne sans.
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        audioContextRef.current = new AudioContextClass();
        analyserRef.current = audioContextRef.current.createAnalyser();
        audioContextRef.current.createMediaStreamSource(stream).connect(analyserRef.current);
        analyserRef.current.fftSize = 256;
        analyzeAudio();
      } catch (e) { /* pas d'animation du niveau sonore */ }

      const mimeType = pickAudioMime();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = () => releaseAudio(recorder);
      recorder.start(100);
      setIsRecording(true);
    } catch (error) {
      pushMessages({
        type: 'bot',
        content: "Le micro n'est pas accessible. Autorisez-le dans votre navigateur, ou écrivez votre message."
      });
    }
  };

  const cancelRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => releaseAudio(recorder);
      try { recorder.stop(); } catch (e) { releaseAudio(recorder); }
    }
    audioChunksRef.current = [];
    setIsRecording(false);
    setAudioLevel(0);
  };

  // Fin de l'enregistrement : la voix est d'abord mise en texte, sans
  // interroger l'agent. sendAfter=false : ce texte est posé dans le champ pour
  // relecture. sendAfter=true : il part comme un message écrit.
  const finishRecording = (sendAfter) => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || !isRecording) return;

    recorder.onstop = async () => {
      const mimeType = recorder.mimeType || pickAudioMime() || 'audio/webm';
      releaseAudio(recorder);
      setIsRecording(false);
      setAudioLevel(0);

      // Laisse arriver les derniers morceaux
      await wait(200);
      const chunks = audioChunksRef.current;
      audioChunksRef.current = [];
      if (chunks.length === 0) return;

      const audioBlob = new Blob(chunks, { type: mimeType });
      if (audioBlob.size < 1000) return;

      setIsTranscribing(true);
      try {
        const audioData = await blobToBase64(audioBlob);
        const response = await requestChat({
          message: '',
          audioData,
          audioMime: mimeType,
          transcribeOnly: true
        });
        const data = await response.json();
        const text = (data.transcribedText || '').trim();

        if (!text) {
          pushMessages({
            type: 'bot',
            content: data.message || "Je n'ai pas compris l'enregistrement. Pouvez-\u2060vous réessayer, ou écrire votre message\u00A0?"
          });
          return;
        }

        if (!sendAfter) {
          setInputValue(text);
          if (inputRef.current) inputRef.current.focus();
          return;
        }

        setQueued(text);
      } catch (error) {
        pushMessages(botError("L'enregistrement n'a pas pu être envoyé. Pouvez-\u2060vous réessayer, ou écrire votre message\u00A0?"));
      } finally {
        setIsTranscribing(false);
      }
    };

    try {
      recorder.stop();
    } catch (e) {
      cancelRecording();
    }
  };

  // ───── Effets ─────

  // Message d'accueil
  useEffect(() => {
    if (isOpen && messages.length === 0) setMessages(opening(page));
  }, [isOpen, messages.length, page]);

  // Mémoire de la conversation : chez le site qui la garde, sinon dans l'onglet
  useEffect(() => {
    if (!hasConversation) return;
    const conversation = {
      title: titleOf(messages),
      messages: messages.slice(-MAX_SAVED_MESSAGES),
      userProfile,
      sessionId,
      updatedAt: updatedAtRef.current
    };
    if (hostKeepsRef.current) tellHost({ type: 'HORMUR_WIDGET_CONVERSATION', conversation });
    else saveConversation(conversation);
  }, [messages, userProfile, sessionId, hasConversation]);

  // Message en attente : la voix mise en texte, ou une demande de la page
  // arrivée pendant une recherche
  useEffect(() => {
    if (!queued || busy) return;
    setQueued(null);
    send(queued);
  }, [queued, busy]);

  // Défilement : une réponse se lit depuis son début (sa phrase puis ses
  // résultats) ; pour le reste, le dernier message reste visible.
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!isLoading && last && last.type === 'bot' && lastBotRef.current && messages.length > 1) {
      lastBotRef.current.scrollIntoView({ block: 'start' });
    } else if (threadEndRef.current) {
      threadEndRef.current.scrollIntoView({ block: 'end' });
    }
  }, [messages, isLoading, isOpen]);

  // Le champ s'efface devant l'invitation : elle reprend la main au clavier.
  useEffect(() => {
    if (held && isOpen && inviteRef.current) inviteRef.current.focus({ preventScroll: true });
  }, [held, isOpen]);

  // Texte d'attente qui évolue pendant une recherche longue
  useEffect(() => {
    if (isLoading) setGreeted(true);
    if (!isLoading) {
      setLoadingStep(0);
      // Le champ, désactivé pendant la recherche, reprend la main au clavier
      if (isOpen && !isCoarsePointer() && inputRef.current) inputRef.current.focus();
      return undefined;
    }
    const first = setTimeout(() => setLoadingStep(1), 4000);
    const second = setTimeout(() => setLoadingStep(2), 13000);
    return () => {
      clearTimeout(first);
      clearTimeout(second);
    };
  }, [isLoading, isOpen]);

  // Notifier le parent (iframe) de l'état ouvert/fermé
  useEffect(() => {
    if (isEmbed && window.parent !== window) {
      window.parent.postMessage({ type: 'HORMUR_WIDGET_STATE', isOpen, accepts: ACCEPTS }, '*');
    }
  }, [isOpen, isEmbed]);

  // Commandes d'ouverture/fermeture envoyées par le parent (mode embed)
  useEffect(() => {
    if (!isEmbed) return undefined;
    const handleParentCommand = (event) => {
      if (!event.data || !event.data.type) return;
      if (event.data.type === 'HORMUR_WIDGET_OPEN') receiveOpenRef.current(event);
      if (event.data.type === 'HORMUR_WIDGET_CLOSE') setIsOpen(false);
    };
    window.addEventListener('message', handleParentCommand);
    return () => window.removeEventListener('message', handleParentCommand);
  }, [isEmbed]);

  // Échap ferme le widget ; à l'ouverture sur ordinateur, le champ est prêt
  useEffect(() => {
    if (!isOpen) return undefined;
    if (!isCoarsePointer() && inputRef.current) inputRef.current.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Taille visible de la fenêtre (barre du navigateur, clavier)
  useEffect(() => {
    const update = () => {
      const vv = window.visualViewport;
      setViewport({
        width: window.innerWidth,
        height: Math.round(vv ? vv.height : window.innerHeight)
      });
    };
    update();
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', update);
      window.visualViewport.addEventListener('scroll', update);
    }
    window.addEventListener('resize', update);
    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', update);
        window.visualViewport.removeEventListener('scroll', update);
      }
      window.removeEventListener('resize', update);
    };
  }, []);

  // Micro libéré si le widget est retiré en cours d'enregistrement
  useEffect(() => () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      try { recorder.stop(); } catch (e) { /* déjà arrêté */ }
    }
    releaseAudio(recorder);
  }, []);

  // ───── Cadre du panneau ─────
  // v=2 (site hôte récent) : le site gère le cadre, le widget remplit l'iframe.
  // Ancienne intégration : même chose sur ordinateur ; sur téléphone, une
  // marge basse garde la saisie au-dessus de la barre du navigateur.
  // Page de démonstration : panneau flottant, plein écran sur téléphone.

  const narrow = viewport.width <= 768;
  let panelClass = 'hw-panel';
  let panelStyle;

  if (isEmbed) {
    if (!hostManaged && narrow && isCoarsePointer()) {
      const height = Math.max(240, viewport.height - LEGACY_BOTTOM_MARGIN);
      panelClass += ' hw-panel--phone';
      panelStyle = { height: `${height}px` };
    } else {
      panelClass += ' hw-panel--fill';
    }
  } else if (narrow) {
    panelClass += ' hw-panel--phone';
    panelStyle = { height: `${viewport.height}px` };
  } else {
    panelClass += ' hw-panel--float';
    panelStyle = { right: '20px', bottom: `${bottomOffset}px` };
  }

  // L'exemple guide la première demande ; ensuite le champ redevient neutre.
  let placeholder = isTiny ? 'Votre recherche' : 'Décrivez votre recherche';
  if (isLoading) placeholder = 'Recherche en cours';
  else if (messages.some((m) => m.type === 'user' && !m.choice)) placeholder = isTiny ? 'Une précision\u00A0?' : 'Précisez votre recherche';
  else if (hasConversation && activeChoice) placeholder = activeChoice.placeholder;

  const loadingText = ['', 'Recherche en cours', 'Encore quelques secondes'][loadingStep];

  return (
    <div className="hw-root">
      <style>{styles}</style>

      {/* Bouton flottant : page de démonstration seulement. En mode embed,
          c'est le site hôte qui ouvre le widget. */}
      {!isEmbed && !isOpen && (
        <button
          type="button"
          className="hw-fab"
          style={{ bottom: `${bottomOffset}px` }}
          onClick={() => setIsOpen(true)}
          aria-label="Ouvrir la recherche IA"
        >
          <MessageCircle size={26} aria-hidden="true" />
        </button>
      )}

      {isOpen && (
        <>
          {!isEmbed && <div className="hw-backdrop" onClick={() => setIsOpen(false)} />}

          <div className={panelClass} style={panelStyle} role="dialog" aria-label="Recherche IA Hormur">
            <header className="hw-header">
              <Bulles id="titre" className={isLoading ? 'hb-cherche' : (greeted ? '' : 'hb-entre')} />
              <div className="hw-titles">
                <h3 className="hw-title">Recherche IA</h3>
                <p className="hw-subtitle">{resumed ? 'Votre recherche reprend ici' : 'Artistes, lieux et événements'}</p>
              </div>
              {hasConversation && (
                <button
                  type="button"
                  className="hw-icon-btn"
                  onClick={handleReset}
                  aria-label="Nouvelle recherche"
                  title="Nouvelle recherche"
                >
                  <RotateCcw size={19} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                className="hw-icon-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Fermer"
                title="Fermer"
              >
                <X size={22} aria-hidden="true" />
              </button>
            </header>

            <div className="hw-thread" role="log" aria-live="polite">
              {messages.map((message, idx) => (message.type === 'context' ? (
                <ul key={idx} className="hw-row hw-context" aria-label="Votre recherche sur le site">
                  {message.chips.map((chip) => <li key={chip}>{chip}</li>)}
                </ul>
              ) : message.locked && account === 'guest' ? (
                <div key={idx} className="hw-row hw-row--bot" ref={idx === messages.length - 1 ? lastBotRef : null}>
                  <AccountInvite
                    ref={idx === messages.length - 1 ? inviteRef : null}
                    locked
                    results={message.results}
                    onAccount={idx === messages.length - 1 ? askAccount : null}
                  />
                </div>
              ) : message.type === 'bot' ? (
                <div
                  key={idx}
                  className="hw-row hw-row--bot"
                  ref={idx === messages.length - 1 ? lastBotRef : null}
                >
                  <div className="hw-bubble hw-bubble--bot">
                    <MessageContent content={message.content} />
                  </div>

                  {message.welcome && !hasConversation && page && page.suggestions.length > 0 && (
                    <div className="hw-suggestions">
                      {page.suggestions.map((suggestion) => (
                        <button key={suggestion} type="button" className="hw-suggestion" onClick={() => send(suggestion)}>
                          «&nbsp;{suggestion}&nbsp;»
                        </button>
                      ))}
                    </div>
                  )}

                  {message.welcome && !hasConversation && !page && (
                    <div className="hw-choices">
                      {CHOICES.map((choice) => (
                        <button
                          key={choice.profile}
                          type="button"
                          className="hw-choice"
                          onClick={() => handleChoice(choice)}
                        >
                          <span className="hw-choice-icon"><choice.Icon size={20} aria-hidden="true" /></span>
                          <span className="hw-choice-text">
                            <span className="hw-choice-label">{choice.label}</span>
                            <span className="hw-choice-desc">{choice.desc}</span>
                          </span>
                          <ChevronRight className="hw-choice-chevron" size={18} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  )}

                  {message.results && message.results.length > 0 && (
                    <div className="hw-results">
                      {message.results.map((result, ridx) => (
                        <ResultCard key={ridx} result={result} />
                      ))}
                    </div>
                  )}

                  {message.showCalendly && <CalendlyButton profile={userProfile} />}
                </div>
              ) : (
                <div key={idx} className="hw-row hw-row--user">
                  <div className="hw-bubble hw-bubble--user">
                    <p>{message.content}</p>
                  </div>
                </div>
              )))}

              {isLoading && (
                <div className="hw-row hw-row--bot">
                  <div className="hw-bubble hw-bubble--bot hw-typing" role="status" aria-label="Recherche en cours">
                    <span className="hw-dots" aria-hidden="true"><span /><span /><span /></span>
                    {loadingText && <span className="hw-typing-text">{loadingText}</span>}
                  </div>
                </div>
              )}

              {account === 'guest' && !held && !isLoading && lastMessage && lastMessage.results && lastMessage.results.length > 0 && (
                <AccountInvite results={lastMessage.results} onAccount={askAccount} />
              )}

              <div ref={threadEndRef} />
            </div>

            {!held && <div className="hw-composer">
              {isRecording ? (
                <div className="hw-recording">
                  <button
                    type="button"
                    className="hw-rec-stop"
                    onClick={() => finishRecording(false)}
                    aria-label="Arrêter et relire le texte"
                    title="Arrêter et relire le texte"
                  >
                    <Square size={14} fill="currentColor" aria-hidden="true" />
                  </button>
                  <div className="hw-bars" aria-hidden="true">
                    {[...Array(28)].map((_, i) => (
                      <span
                        key={i}
                        style={{ height: `${Math.max(18, Math.min(100, audioLevel + (Math.random() * 30)))}%` }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    className="hw-rec-send"
                    onClick={() => finishRecording(true)}
                    aria-label="Envoyer l'enregistrement"
                    title="Envoyer"
                  >
                    <Send size={17} aria-hidden="true" />
                  </button>
                </div>
              ) : isTranscribing ? (
                <div className="hw-transcribing" role="status">
                  <span className="hw-dots" aria-hidden="true"><span /><span /><span /></span>
                  <span>Transcription en cours</span>
                </div>
              ) : (
                <div className="hw-composer-row">
                  {recordingSupported && (
                    <button
                      type="button"
                      className="hw-mic"
                      onClick={startRecording}
                      disabled={isLoading}
                      aria-label="Dicter votre message"
                      title="Dicter votre message"
                    >
                      <Mic size={20} aria-hidden="true" />
                    </button>
                  )}
                  <input
                    ref={inputRef}
                    type="text"
                    className="hw-input"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    aria-label="Votre message"
                    enterKeyHint="send"
                    autoComplete="off"
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    className="hw-send"
                    onClick={handleSendMessage}
                    disabled={!canSend}
                    aria-label="Envoyer"
                    title="Envoyer"
                  >
                    <Send size={19} aria-hidden="true" />
                  </button>
                </div>
              )}
              <p className="hw-notice">Réponses générées par une IA. Les fiches font foi.</p>
            </div>}
          </div>
        </>
      )}
    </div>
  );
};

export default HormurWidget;
