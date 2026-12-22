// Garde-fou : `node test/conversation.mjs` (code 1 au premier écart).
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/conversation.js', import.meta.url), 'utf8');
const C = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

const errors = [];
let count = 0;
const same = (name, got, wanted) => {
  count += 1;
  if (JSON.stringify(got) !== JSON.stringify(wanted)) errors.push(`${name} : attendu ${JSON.stringify(wanted)}, obtenu ${JSON.stringify(got)}`);
};
const user = (content, choice = false) => ({ type: 'user', content, choice });
const bot = (content, results = []) => ({ type: 'bot', content, results, showCalendly: false });

// 1. Seul Hormur peut confier une conversation.
['https://hormur.com', 'https://www.hormur.com', 'https://dev.hormur.com', 'http://localhost:3012', 'http://127.0.0.1:3000']
  .forEach((o) => same(`site reconnu ${o}`, C.isHormurSite(o), true));
['http://hormur.com', 'https://hormur.com.exemple.fr', 'https://faux-hormur.com', 'https://exemple.fr', 'null', '']
  .forEach((o) => same(`site refusé ${o}`, C.isHormurSite(o), false));

// 2. Conversation relue.
const kept = { messages: [user('jazz dans mon jardin'), bot('Voici', [{ title: 'Duo', url: 'https://hormur.com/projet/1', price: 3 }])], userProfile: 'hote', sessionId: 's1', updatedAt: 5 };
const read = C.readConversation(kept);
same('conversation : messages', read.messages.length, 2);
same('conversation : session', read.sessionId, 's1');
same('conversation : date', read.updatedAt, 5);
same('conversation : fiche', read.messages[1].results[0].url, 'https://hormur.com/projet/1');
same('conversation : relue deux fois, identique', C.readConversation(read), read);
same('conversation : absente', C.readConversation(null), null);
same('conversation : sans message', C.readConversation({ messages: [] }), null);
same('conversation : accueil seul', C.readConversation({ messages: [bot('Bonjour')] }), null);
same('conversation : lien piégé retiré', C.readConversation({ messages: [user('a'), bot('b', [{ title: 'x', url: 'javascript:alert(1)', image_url: 'data:x' }])] }).messages[1].results[0].url, '');
same('conversation : intrus retirés', C.readConversation({ messages: [user('a'), null, { type: 'autre', content: 'x' }, { type: 'bot' }, 3] }).messages.length, 1);
same('conversation : profil inconnu', C.readConversation({ messages: [user('a')], userProfile: 'admin' }).userProfile, null);
same('conversation : 40 messages au plus', C.readConversation({ messages: Array.from({ length: 90 }, (_, i) => user('m' + i)) }).messages.map((m) => m.content).slice(-1), ['m89']);

// 3. Demande de la page.
same('demande : absente', C.readRequest(undefined), null);
same('demande : sans numéro', C.readRequest({ query: 'x' }), null);
same('demande : complète', C.readRequest({ id: 1, query: ' jazz ', profile: 'hote', chips: ['Réserver', 'Lyon', ''], context: 'autour de Lyon', suggestions: ['a', 2] }),
  { id: '1', resume: false, query: 'jazz', profile: 'hote', chips: ['Réserver', 'Lyon'], context: 'autour de Lyon', suggestions: ['a'] });
same('demande : retour', C.readRequest({ id: 'r', resume: true }).resume, true);

// 4. Titre : la phrase la plus parlante, jamais un choix de départ.
same('titre : rien', C.titleOf([user('Je cherche un artiste', true), bot('Où ?')]), '');
same('titre : la description plutôt que la précision', C.titleOf([user('concert jazz dans mon jardin pour 30 personnes'), bot('a'), user('et à Lyon ?')]), 'concert jazz dans mon jardin pour 30 personnes');
same('titre : la recherche récente', C.titleOf([user('concert jazz dans mon jardin pour 30 personnes'), user('un conteur pour ma librairie'), user('en juin'), user('à Lille')]), 'un conteur pour ma librairie');

// 5. Repères affichés une seule fois de suite.
same('repères : premiers', C.contextRow([user('a')], ['Lieux', 'Lyon']), { type: 'context', chips: ['Lieux', 'Lyon'] });
same('repères : déjà là', C.contextRow([{ type: 'context', chips: ['Lieux', 'Lyon'] }, user('a')], ['Lieux', 'Lyon']), null);
same('repères : aucun', C.contextRow([user('a')], []), null);

// 6. Ce qui part vers l'agent.
const HOUR = 3600 * 1000;
const past = [user('Je cherche un artiste', true), bot('Où ?'), user('jazz à Dijon'), bot('Voici')];
same('agent : message seul', C.composeForAgent('jazz à Lyon'), 'jazz à Lyon');
same('agent : ville de la page', C.composeForAgent('jazz au jardin', { context: 'autour de Lyon' }), 'jazz au jardin (sauf autre lieu cité : autour de Lyon)');
same('agent : il se souvient', C.composeForAgent('et en juin ?', { messages: past, updatedAt: 1000, now: 1000 + 2 * HOUR }), 'et en juin ?');
same('agent : il a oublié', C.composeForAgent('et en juin ?', { messages: past, updatedAt: 1000, now: 1000 + 30 * HOUR }), 'et en juin ? (ma recherche précédente : « jazz à Dijon »)');
same('agent : première demande, rien à rappeler', C.composeForAgent('jazz', { messages: [bot('Bonjour')], now: 1e12 }), 'jazz');

// 7. Recherche fermée avant sa réponse : elle repart, une seule fois dans le fil.
same('interrompue : la demande et le fil sans elle', C.interruptedBy([bot('Bonjour'), user('jazz à Dijon')]), { content: 'jazz à Dijon', context: '', messages: [bot('Bonjour')] });
same('interrompue : avec sa ville', C.interruptedBy([{ ...user('jazz'), context: 'autour de Lyon' }]), { content: 'jazz', context: 'autour de Lyon', messages: [] });
same('interrompue : non, elle a sa réponse', C.interruptedBy(past), null);
same('interrompue : un choix de départ n’en est pas une', C.interruptedBy([user('Je cherche un artiste', true)]), null);
same('interrompue : rien', C.interruptedBy([]), null);

// 8. Sans compte : une recherche offerte, la suivante à découvrir avec un compte.
const DAY = 24 * HOUR;
const card = { type: 'artiste', title: 'Duo', url: 'https://hormur.com/projet/1' };
const answer = bot('Voici', [card]);
const guest = (messages = [], given = []) => ({ account: 'guest', messages, given });
const lockedAfter = (reply, how) => C.settle(reply, how).locked === true;
same('limite : une seule réponse offerte', C.FREE_ANSWERS, 1);
same('limite : première réponse offerte', lockedAfter(answer, guest([bot('Bonjour'), user('a')])), false);
same('limite : la deuxième attend un compte', lockedAfter(answer, guest([user('a'), answer])), true);
same('limite : elle garde ses fiches et son texte', C.settle(answer, guest([user('a'), answer])), { ...answer, locked: true });
same('limite : comptée même après « Nouvelle recherche »', lockedAfter(answer, guest([], [1])), true);
same('limite : une question de l’agent ne compte pas', lockedAfter(answer, guest([user('a'), bot('Dans quelle ville ?')])), false);
same('limite : une réponse sans fiche n’est jamais retenue', lockedAfter(bot('Oui, c’est gratuit'), guest([user('a'), answer], [1])), false);
same('limite : un échange proposé avec l’équipe passe', lockedAfter({ ...answer, showCalendly: true }, guest([user('a'), answer], [1])), false);
same('limite : une panne n’est jamais retenue', lockedAfter({ ...bot('Réessayez'), showCalendly: true }, guest([user('a'), answer], [1])), false);
same('limite : une réponse retenue ne compte pas deux fois', lockedAfter(answer, guest([user('a'), { ...answer, locked: true }])), false);
same('limite : avec un compte, aucune', lockedAfter(answer, { account: 'member', messages: [answer, answer], given: [1, 2] }), false);
same('limite : si le site ne dit rien, aucune', lockedAfter(answer, { account: null, messages: [answer, answer], given: [1, 2] }), false);
same('limite : la réponse d’origine n’est pas modifiée', (C.settle(answer, guest([answer])), answer.locked), undefined);
same('offerte : à compter', C.isGiven(answer, 'guest'), true);
same('offerte : pas celle qui est retenue', C.isGiven({ ...answer, locked: true }, 'guest'), false);
same('offerte : pas une réponse sans fiche', C.isGiven(bot('Oui'), 'guest'), false);
same('offerte : pas avec un compte', C.isGiven(answer, 'member'), false);
same('dates : gardées 30 jours', C.readGiven([100 * DAY], 129 * DAY), [100 * DAY]);
same('dates : oubliées ensuite', C.readGiven([100 * DAY], 130 * DAY), []);
same('dates : horloge reculée, oubliée', C.readGiven([200 * DAY], 100 * DAY), []);
same('dates : illisibles', [C.readGiven(null), C.readGiven('x'), C.readGiven([null, 'a', {}], 5)], [[], [], []]);
same('dates : pas plus que nécessaire', C.readGiven([1, 2, 3], 10).length, C.FREE_ANSWERS);
same('conversation : la réponse retenue le reste', C.readConversation({ messages: [user('a'), { ...answer, locked: true }] }).messages[1].locked, true);
same('conversation : les autres ne le sont pas', C.readConversation({ messages: [user('a'), answer, { ...answer, locked: 'oui' }] }).messages.map((m) => m.locked), [undefined, false, false]);

if (errors.length) {
  console.error(`Conversation : ${errors.length} écart(s) sur ${count}\n- ` + errors.join('\n- '));
  process.exit(1);
}
console.log(`Conversation : ${count} contrôles réussis.`);
