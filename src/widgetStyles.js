// Styles du widget. Une seule feuille, injectée par le composant : le widget
// vit dans une iframe et ne dépend d'aucune feuille de style du site.
// Mêmes couleurs que les pages de recherche du site : bleu nuit #323242,
// corail #EE6553 (réservé à l'envoi), textes secondaires #5E5E8F, fonds clairs.

const styles = `
@font-face {
  font-family: 'Noto Sans';
  src: url('/fonts/notosans-regular-webfont.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'Noto Sans';
  src: url('/fonts/notosans-semibold-webfont.woff2') format('woff2');
  font-weight: 600;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'Noto Sans';
  src: url('/fonts/notosans-bold-webfont.woff2') format('woff2');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}
.hw-root {
  --hw-ink: #323242;
  --hw-muted: #5E5E8F;
  --hw-line: #E8E4DE;
  --hw-soft: #F3F1EE;
  --hw-brand: #EE6553;
  --hw-brand-dark: #E2543F;
  font-family: 'Noto Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  color: var(--hw-ink);
  -webkit-text-size-adjust: 100%;
}
.hw-root *, .hw-root *::before, .hw-root *::after { box-sizing: border-box; }
.hw-root button { font-family: inherit; }

/* ───── Panneau ───── */
.hw-panel {
  position: fixed;
  display: flex;
  flex-direction: column;
  background: #FFFFFF;
  overflow: hidden;
  z-index: 9999;
}
.hw-panel--fill { top: 0; right: 0; bottom: 0; left: 0; width: 100%; height: 100%; }
.hw-panel--float {
  width: min(420px, 90vw);
  height: min(640px, 85vh);
  border-radius: 20px;
  box-shadow: 0 24px 64px rgba(50, 50, 66, 0.22), 0 2px 8px rgba(50, 50, 66, 0.08);
  animation: hw-rise 0.22s ease-out;
}
.hw-panel--phone { top: 0; right: 0; left: 0; width: 100%; }

/* ───── En-tête ───── */
.hw-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 8px 11px 16px;
  border-bottom: 1px solid var(--hw-line);
  background: #FFFFFF;
}
.hw-titles { flex: 1 1 auto; min-width: 0; }
.hw-title { margin: 0; font-size: 19px; font-weight: 700; line-height: 1.25; }
.hw-subtitle { margin: 0; font-size: 14px; line-height: 1.35; color: var(--hw-muted); text-wrap: balance; }
.hw-icon-btn {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--hw-ink);
  cursor: pointer;
  transition: background-color 0.15s;
}
.hw-icon-btn:hover { background: var(--hw-soft); }
.hw-icon-btn + .hw-icon-btn { margin-left: -10px; }

/* ───── Bulles de l'en-tête (Bulles.jsx) ───── */
.hb { flex: 0 0 auto; display: block; width: 40px; height: 40px; overflow: visible; }
.hb * { transform-box: view-box; }
.hb-arrivee { transform-origin: 32px 57px; }
.hb-arriere { transform-origin: -8px 6px; }
.hb-entre .hb-arrivee { animation: hb-arrivee 0.85s ease 0.12s 1 both; }
.hb-entre .hb-p1 { animation: hb-saut 0.5s ease 1.05s 1 both; }
.hb-entre .hb-p2 { animation: hb-saut 0.5s ease 1.17s 1 both; }
.hb-entre .hb-p3 { animation: hb-saut 0.5s ease 1.29s 1 both; }
.hb-entre .hb-arriere { animation: hb-repond 0.8s ease 1.75s 1 both; }
.hb-cherche .hb-p1, .hb-cherche .hb-p2, .hb-cherche .hb-p3 { animation: hb-saut 1.1s ease-in-out infinite; }
.hb-cherche .hb-p2 { animation-delay: 0.15s; }
.hb-cherche .hb-p3 { animation-delay: 0.3s; }

/* ───── Fil de la conversation ───── */
.hw-thread {
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 16px;
  background: #FFFFFF;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: #D5D2CC transparent;
}
.hw-thread::-webkit-scrollbar { width: 6px; }
.hw-thread::-webkit-scrollbar-thumb { background: #D5D2CC; border-radius: 10px; }
.hw-thread::-webkit-scrollbar-track { background: transparent; }

.hw-row { display: flex; margin-bottom: 12px; scroll-margin-top: 12px; }
.hw-row--user { justify-content: flex-end; }
.hw-row--bot { flex-direction: column; align-items: flex-start; }
.hw-bubble {
  max-width: 88%;
  padding: 12px 16px;
  border-radius: 20px;
  font-size: 16px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.hw-bubble p { margin: 0; white-space: pre-line; text-wrap: pretty; }
.hw-bubble p + p { margin-top: 6px; }
.hw-bubble--bot { background: var(--hw-soft); border-bottom-left-radius: 6px; }
.hw-bubble--user {
  max-width: 80%;
  background: var(--hw-ink);
  color: #FFFFFF;
  border-bottom-right-radius: 6px;
}

/* Repères de la page : ce qui est cherché, et où */
.hw-context { flex-wrap: wrap; gap: 8px; padding: 0; list-style: none; }
.hw-context:not(:first-child) { justify-content: flex-end; }
.hw-context li {
  padding: 6px 12px;
  border-radius: 9999px;
  background: var(--hw-soft);
  color: var(--hw-muted);
  font-size: 13px;
  font-weight: 700;
  line-height: 1.35;
}

/* Lien proposé dans une réponse */
.hw-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  min-height: 40px;
  padding: 8px 16px;
  border: 1.5px solid var(--hw-ink);
  border-radius: 9999px;
  background: #FFFFFF;
  color: var(--hw-ink);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color 0.15s, color 0.15s;
}
.hw-link:hover { background: var(--hw-ink); color: #FFFFFF; }

/* ───── Exemples de la page ───── */
.hw-suggestions { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-top: 12px; }
.hw-suggestion {
  width: 100%;
  min-height: 48px;
  padding: 11px 14px;
  border: 1px solid #E5E1DB;
  border-radius: 16px;
  background: #FFFFFF;
  color: var(--hw-ink);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  text-align: left;
  text-wrap: pretty;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;
}
.hw-suggestion:hover { border-color: var(--hw-ink); background: var(--hw-soft); }

/* ───── Choix de départ ───── */
.hw-choices { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-top: 10px; }
.hw-choice {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 64px;
  padding: 10px 12px;
  border: 1px solid var(--hw-line);
  border-radius: 14px;
  background: #FFFFFF;
  color: var(--hw-ink);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;
}
.hw-choice:hover { border-color: var(--hw-ink); background: var(--hw-soft); }
.hw-choice-icon {
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--hw-soft);
}
.hw-choice:hover .hw-choice-icon { background: #FFFFFF; }
.hw-choice-text { flex: 1 1 auto; min-width: 0; }
.hw-choice-label { display: block; font-size: 15px; font-weight: 600; line-height: 1.3; }
.hw-choice-desc { display: block; margin-top: 1px; font-size: 13px; line-height: 1.35; color: var(--hw-muted); text-wrap: balance; }
.hw-choice-chevron { flex: 0 0 auto; color: #9A9AA8; }

/* ───── Résultats ───── */
.hw-results { display: flex; flex-direction: column; gap: 10px; width: 100%; margin-top: 10px; }
.hw-card {
  display: flex;
  align-items: stretch;
  gap: 12px;
  width: 100%;
  padding: 8px;
  border: 1px solid var(--hw-line);
  border-radius: 16px;
  background: #FFFFFF;
  color: var(--hw-ink);
  text-decoration: none;
  transition: box-shadow 0.18s, border-color 0.18s, background-color 0.18s;
}
a.hw-card:hover {
  border-color: #CFCBC4;
  box-shadow: 0 6px 20px rgba(50, 50, 66, 0.10);
}
.hw-card-media {
  position: relative;
  flex: 0 0 104px;
  width: 104px;
  height: 104px;
  border-radius: 10px;
  overflow: hidden;
  background: var(--hw-soft);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9A9AA8;
}
.hw-card-media img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.hw-card-play {
  position: absolute;
  right: 6px;
  bottom: 6px;
  width: 26px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(50, 50, 66, 0.78);
  color: #FFFFFF;
}
.hw-card-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 2px 4px 2px 0;
}
.hw-card-type {
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--hw-muted);
}
.hw-card-title {
  margin: 1px 0 0;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.hw-card-meta { margin: 3px 0 0; font-size: 13px; line-height: 1.4; color: var(--hw-muted); }
.hw-card-price { margin: 3px 0 0; font-size: 13.5px; font-weight: 600; line-height: 1.4; }
.hw-card-arrow { flex: 0 0 auto; align-self: center; margin-right: 4px; color: #9A9AA8; }
a.hw-card:hover .hw-card-arrow { color: var(--hw-ink); }

/* ───── Créer un compte ───── */
.hw-invite { margin: 4px 0 12px; padding: 16px; border-radius: 20px; background: var(--hw-soft); }
.hw-invite:focus { outline: none; }
.hw-row--bot > .hw-invite { width: 100%; }
/* Ce qui a été trouvé : une image par fiche, sans les noms. */
.hw-found { display: flex; gap: 6px; margin-bottom: 14px; }
.hw-found > span {
  position: relative;
  flex: 1 1 0;
  max-width: 120px;
  border-radius: 12px;
  overflow: hidden;
  background: #FFFFFF;
  color: #9A9AA8;
}
.hw-found > span::before { content: ''; display: block; padding-top: 100%; }
.hw-found img { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; }
.hw-found svg { position: absolute; top: calc(50% - 11px); left: calc(50% - 11px); }
.hw-invite-title { margin: 0; font-size: 16px; font-weight: 700; line-height: 1.3; }
.hw-invite-text { margin: 4px 0 12px; font-size: 14px; line-height: 1.45; color: var(--hw-muted); text-wrap: pretty; }
.hw-invite-actions { display: flex; flex-wrap: wrap; gap: 4px 6px; }
.hw-invite-actions > button { flex: 1 1 auto; }
.hw-primary {
  min-height: 44px;
  padding: 10px 20px;
  border: none;
  border-radius: 9999px;
  background: var(--hw-ink);
  color: #FFFFFF;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s;
}
.hw-primary:hover { background: #45457D; }
.hw-text-btn {
  min-height: 44px;
  padding: 10px 12px;
  border: none;
  border-radius: 9999px;
  background: transparent;
  color: var(--hw-ink);
  font-size: 15px;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.hw-text-btn:hover { text-decoration-thickness: 2px; }

/* Bouton secondaire (prise de rendez-vous) */
.hw-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 10px;
  min-height: 44px;
  padding: 8px 18px;
  border: 1.5px solid var(--hw-ink);
  border-radius: 9999px;
  background: #FFFFFF;
  color: var(--hw-ink);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color 0.15s, color 0.15s;
}
.hw-secondary:hover { background: var(--hw-ink); color: #FFFFFF; }

/* ───── Attente ───── */
.hw-typing { display: flex; align-items: center; gap: 10px; }
.hw-dots { display: inline-flex; gap: 5px; }
.hw-dots span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #9A9AA8;
  animation: hw-bounce 1s infinite;
}
.hw-dots span:nth-child(2) { animation-delay: 0.15s; }
.hw-dots span:nth-child(3) { animation-delay: 0.3s; }
.hw-typing-text { font-size: 14px; color: var(--hw-muted); }

/* ───── Saisie ───── */
.hw-composer {
  flex: 0 0 auto;
  padding: 12px 16px 10px;
  border-top: 1px solid var(--hw-line);
  background: #FFFFFF;
}
.hw-composer-row { display: flex; align-items: center; gap: 8px; }
.hw-mic {
  flex: 0 0 auto;
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid var(--hw-line);
  border-radius: 50%;
  background: #FFFFFF;
  color: var(--hw-ink);
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;
}
.hw-mic:hover:not(:disabled) { border-color: var(--hw-ink); }
.hw-mic:disabled { opacity: 0.5; cursor: not-allowed; }
.hw-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 48px;
  padding: 0 16px;
  border: 1.5px solid var(--hw-line);
  border-radius: 9999px;
  background: #FFFFFF;
  color: var(--hw-ink);
  font-family: inherit;
  font-size: 16px;
  outline: none;
  transition: border-color 0.15s;
  -webkit-appearance: none;
  appearance: none;
}
.hw-input::placeholder { color: #71718F; opacity: 1; }
.hw-input:focus { border-color: var(--hw-ink); }
.hw-input:disabled { background: var(--hw-soft); }
.hw-send {
  flex: 0 0 auto;
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: var(--hw-brand);
  color: #FFFFFF;
  cursor: pointer;
  transition: background-color 0.15s;
}
.hw-send:hover:not(:disabled) { background: var(--hw-brand-dark); }
.hw-send:disabled { background: var(--hw-line); color: #9A9AA8; cursor: not-allowed; }
.hw-notice {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.4;
  text-align: center;
  text-wrap: balance;
  color: var(--hw-muted);
}

/* Petits téléphones : le champ garde la place de son exemple. */
@media (max-width: 374px) {
  .hw-composer { padding-left: 12px; padding-right: 12px; }
  .hw-composer-row { gap: 6px; }
  .hw-input { padding: 0 12px; }
}

/* Enregistrement de la voix */
.hw-recording {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 4px;
  border: 1.5px solid var(--hw-ink);
  border-radius: 9999px;
  background: #FFFFFF;
}
.hw-rec-stop {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: var(--hw-ink);
  color: #FFFFFF;
  cursor: pointer;
}
.hw-rec-send {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: var(--hw-brand);
  color: #FFFFFF;
  cursor: pointer;
}
.hw-rec-send:hover { background: var(--hw-brand-dark); }
.hw-bars { flex: 1 1 auto; min-width: 0; height: 24px; display: flex; align-items: center; justify-content: center; gap: 3px; overflow: hidden; }
.hw-bars span { flex: 0 0 3px; width: 3px; border-radius: 2px; background: var(--hw-ink); transition: height 0.1s; }
.hw-transcribing {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 0 16px;
  border: 1.5px solid var(--hw-line);
  border-radius: 9999px;
  font-size: 14px;
  color: var(--hw-muted);
}

/* ───── Bouton flottant et voile (page de démonstration seulement) ───── */
.hw-fab {
  position: fixed;
  right: 20px;
  width: 60px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: var(--hw-brand);
  color: #FFFFFF;
  box-shadow: 0 10px 25px rgba(50, 50, 66, 0.25);
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s;
  z-index: 9999;
}
.hw-backdrop { position: fixed; inset: 0; background: rgba(50, 50, 66, 0.35); z-index: 9998; }

/* ───── Clavier ───── */
.hw-root button:focus-visible,
.hw-root a:focus-visible {
  outline: 2px solid var(--hw-ink);
  outline-offset: 2px;
}

@keyframes hw-rise {
  from { opacity: 0; transform: translate3d(0, 16px, 0); }
  to { opacity: 1; transform: translate3d(0, 0, 0); }
}
@keyframes hw-bounce {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -4px, 0); }
}
@keyframes hb-arrivee {
  0% { animation-timing-function: cubic-bezier(.2,.8,.3,1); opacity: 0; transform: translateY(10px) scale(.3); }
  42% { animation-timing-function: cubic-bezier(.45,0,.55,1); opacity: 1; transform: translateY(-3px) scale(1.12,1.06); }
  64% { animation-timing-function: cubic-bezier(.45,0,.55,1); transform: translateY(0) scale(.95,.98); }
  82% { transform: scale(1.02); }
  100% { opacity: 1; transform: none; }
}
@keyframes hb-saut {
  0%, 100% { transform: none; }
  35% { transform: translateY(-2.8px); }
  60% { transform: translateY(.4px); }
}
@keyframes hb-repond {
  0% { animation-timing-function: cubic-bezier(.4,0,.7,1); transform: none; }
  25% { animation-timing-function: cubic-bezier(.2,.8,.3,1); transform: translate(-2px,2px) scale(.84); }
  60% { animation-timing-function: cubic-bezier(.45,0,.55,1); transform: translate(1.5px,-2.5px) rotate(4deg) scale(1.1); }
  82% { transform: translateY(-.5px) scale(.98); }
  100% { transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .hw-panel--float, .hw-dots span, .hb * { animation: none !important; }
  .hw-card, .hw-choice, .hw-suggestion, .hw-link, .hw-secondary { transition: none; }
}
`;

export default styles;
