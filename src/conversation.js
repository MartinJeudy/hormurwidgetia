// Conversation de la recherche IA : ce que le site transmet à l'ouverture, ce
// qui part vers l'agent, ce qui est gardé pour plus tard.
// Sans React ni navigateur : vérifié par `node test/conversation.mjs`.

// Ce que ce widget sait recevoir du site. Il l'annonce dans ses messages : un
// site plus récent que le widget sait ainsi à quoi s'en tenir.
export const ACCEPTS = ['request', 'conversation'];

export const PROFILES = ['artiste', 'hote', 'spectateur'];

export const MAX_SAVED_MESSAGES = 40;

// L'agent oublie une conversation restée 24 h sans message. Un peu avant, le
// message suivant lui rappelle la recherche en cours.
const AGENT_MEMORY_MS = 23 * 60 * 60 * 1000;

/** Le site qui parle au widget est-il Hormur ? (la page peut être affichée ailleurs) */
export const isHormurSite = (origin) => {
  try {
    const { protocol, hostname } = new URL(origin);
    if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
    return protocol === 'https:' && (hostname === 'hormur.com' || hostname.endsWith('.hormur.com'));
  } catch (e) {
    return false;
  }
};

const text = (value, max = 300) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const texts = (value, count, max) => (Array.isArray(value) ? value.slice(0, count).map((v) => text(v, max)).filter(Boolean) : []);
const webUrl = (value) => (typeof value === 'string' && /^https?:\/\//i.test(value) ? value.slice(0, 1000) : '');

const readResult = (result) => ({
  type: text(result.type, 40),
  title: text(result.title),
  city: text(result.city),
  date: text(result.date),
  genre: text(result.genre),
  visualPrice: text(result.visualPrice),
  image_url: webUrl(result.image_url),
  video_url: webUrl(result.video_url),
  url: webUrl(result.url)
});

const readMessage = (message) => {
  if (!message) return null;
  if (message.type === 'context') {
    const chips = texts(message.chips, 3, 80);
    return chips.length ? { type: 'context', chips } : null;
  }
  const content = text(message.content, 4000);
  if (!content) return null;
  if (message.type === 'user') return { type: 'user', content, choice: message.choice === true, context: text(message.context, 160) };
  if (message.type !== 'bot') return null;
  return {
    type: 'bot',
    content,
    results: (Array.isArray(message.results) ? message.results : []).slice(0, 10).filter(Boolean).map(readResult),
    showCalendly: message.showCalendly === true,
    locked: message.locked === true
  };
};

/** Conversation gardée (par l'onglet ou par le site), relue et vérifiée ; null s'il n'y en a pas. */
export const readConversation = (saved) => {
  if (!saved || !Array.isArray(saved.messages)) return null;
  const messages = saved.messages.slice(-MAX_SAVED_MESSAGES).map(readMessage).filter(Boolean);
  if (!messages.some((message) => message.type === 'user')) return null;
  return {
    messages,
    userProfile: PROFILES.includes(saved.userProfile) ? saved.userProfile : null,
    sessionId: text(saved.sessionId, 80) || null,
    updatedAt: Number.isFinite(saved.updatedAt) ? saved.updatedAt : 0
  };
};

/** Demande de la page d'où vient la personne ; null si elle ne dit rien d'utile. */
export const readRequest = (request) => {
  if (!request || !request.id) return null;
  return {
    id: String(request.id),
    resume: request.resume === true,
    query: text(request.query, 600),
    profile: PROFILES.includes(request.profile) ? request.profile : null,
    chips: texts(request.chips, 3, 80),
    context: text(request.context, 160),
    suggestions: texts(request.suggestions, 4, 160)
  };
};

// Ce que la personne a écrit elle-même, sans les trois choix de départ.
const written = (messages) => messages
  .filter((message) => message.type === 'user' && !message.choice)
  .map((message) => message.content);

/** La recherche en une phrase : la plus parlante des trois dernières demandes. */
export const titleOf = (messages) => written(messages).slice(-3)
  .reduce((best, content) => (content.length >= best.length ? content : best), '')
  .slice(0, 160);

/**
 * Recherche fermée avant sa réponse : la demande restée seule au bout du fil,
 * la ville qui l'accompagnait, et le fil prêt à la recevoir de nouveau ; null
 * sinon.
 */
export const interruptedBy = (messages) => {
  const last = messages[messages.length - 1];
  if (!last || last.type !== 'user' || last.choice) return null;
  return { content: last.content, context: last.context || '', messages: messages.slice(0, -1) };
};

/** Repères de la page affichés en dernier dans le fil. */
const lastChips = (messages) => {
  const last = messages.filter((message) => message.type === 'context').pop();
  return last ? last.chips : [];
};

/** Repères à afficher avant le prochain message, ou null s'ils y sont déjà. */
export const contextRow = (messages, chips) => (
  chips.length && chips.join('|') !== lastChips(messages).join('|') ? { type: 'context', chips } : null
);

// ───── Sans compte : une recherche offerte ─────

// Réponses avec des fiches offertes sans compte, sur 30 jours. Une réponse
// sans fiche (« Dans quelle ville ? », une question sur Hormur) ne compte pas.
export const FREE_ANSWERS = 1;
const FREE_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

const hasCards = (message) => message.type === 'bot' && Array.isArray(message.results) && message.results.length > 0;

/** Dates des réponses offertes, relues et vérifiées : seules comptent celles des 30 derniers jours. */
export const readGiven = (saved, now = Date.now()) => (Array.isArray(saved) ? saved : [])
  .filter((date) => Number.isFinite(date) && date <= now && now - date < FREE_PERIOD_MS)
  .slice(-FREE_ANSWERS);

/**
 * Ce que la réponse devient pour qui n'a pas de compte : offerte, ou à
 * découvrir avec un compte une fois les réponses offertes reçues.
 *
 * `messages` : le fil avant la question. Il compte autant que `given`, que le
 * navigateur peut refuser de garder. Jamais retenue : une réponse sans fiche,
 * ou qui propose un échange avec l'équipe (demande d'une entreprise, par
 * exemple). « guest » est dit par le site ; sans lui, aucune limite.
 */
export const settle = (reply, { account, messages, given }) => {
  if (account !== 'guest' || !hasCards(reply)) return reply;
  const received = messages.filter((message) => hasCards(message) && !message.locked).length;
  const spent = Math.max(received, given.length) >= FREE_ANSWERS;
  return spent && !reply.showCalendly ? { ...reply, locked: true } : reply;
};

/** Une réponse offerte vient-elle d'être reçue ? (à compter) */
export const isGiven = (reply, account) => account === 'guest' && hasCards(reply) && !reply.locked;

/**
 * Le message tel qu'il part vers l'agent : ce que la personne a écrit, la
 * ville choisie sur la page, et le rappel de sa recherche quand l'agent l'a
 * oubliée.
 */
export const composeForAgent = (content, { context = '', messages = [], updatedAt = 0, now = Date.now() } = {}) => {
  const before = written(messages).slice(-3).map((said) => `« ${said.slice(0, 200)} »`);
  const forgotten = before.length > 0 && now - updatedAt > AGENT_MEMORY_MS;
  return [
    content,
    context && `(sauf autre lieu cité : ${context})`,
    forgotten && `(ma recherche précédente : ${before.join(', puis ')})`
  ].filter(Boolean).join(' ');
};
