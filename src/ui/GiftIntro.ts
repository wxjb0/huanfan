import type { GiftConfig } from '../config/GiftConfig';

const STYLE_ID = 'gift-intro-style';

function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .gift-intro {
      position: fixed;
      inset: 0;
      z-index: 9000;
      display: grid;
      place-items: center;
      padding: 32px;
      background: radial-gradient(ellipse at center, rgba(3, 6, 15, .87), rgba(0, 2, 8, .35) 76%);
      opacity: 0;
      cursor: pointer;
      transition: opacity 900ms ease;
    }
    .gift-intro.is-visible { opacity: 1; }
    .gift-intro__content {
      width: min(760px, 100%);
      text-align: center;
      pointer-events: none;
    }
    .gift-intro__recipient,
    .gift-intro__line {
      margin: 0;
      opacity: 0;
      transform: translateY(12px);
      transition: opacity 1100ms ease, transform 1100ms ease;
    }
    .gift-intro__recipient.is-visible,
    .gift-intro__line.is-visible {
      opacity: 1;
      transform: translateY(0);
    }
    .gift-intro__recipient {
      margin-bottom: 20px;
      color: rgba(255, 224, 174, 0.88);
      font-size: 15px;
    }
    .gift-intro__line {
      color: rgba(255, 255, 255, 0.94);
      font-family: "Songti SC", "STSong", serif;
      font-size: 28px;
      font-weight: 400;
      line-height: 1.7;
      text-shadow: 0 0 24px rgba(255, 214, 150, 0.28);
    }
    .gift-intro__line--wish {
      margin-top: 14px;
      color: rgba(228, 235, 255, 0.82);
      font-size: 19px;
    }
    @media (max-width: 640px) {
      .gift-intro { padding: 24px; }
      .gift-intro__line { font-size: clamp(18px, 5.5vw, 22px); white-space: pre-line; text-wrap: balance; }
      .gift-intro__line--wish { font-size: 17px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .gift-intro,
      .gift-intro__recipient,
      .gift-intro__line { transition-duration: 120ms; }
    }
  `;
  document.head.appendChild(style);
}

export function showGiftIntro(config: GiftConfig, onComplete?: () => void): void {
  ensureStyles();
  document.title = config.pageTitle;

  const intro = document.createElement('section');
  intro.className = 'gift-intro';
  intro.setAttribute('aria-label', `送给${config.introRecipient}的生日祝福`);

  const content = document.createElement('div');
  content.className = 'gift-intro__content';
  const recipient = createLine('gift-intro__recipient', `致 ${config.introRecipient}`);
  const opening = createLine('gift-intro__line', config.openingLine);
  const wish = createLine('gift-intro__line gift-intro__line--wish', config.wishLine);
  content.append(recipient, opening, wish);
  intro.appendChild(content);
  document.body.appendChild(intro);

  let closed = false;
  const timers = [
    window.setTimeout(() => intro.classList.add('is-visible'), 50),
    window.setTimeout(() => recipient.classList.add('is-visible'), 450),
    window.setTimeout(() => opening.classList.add('is-visible'), 1050),
    window.setTimeout(() => wish.classList.add('is-visible'), 2500),
  ];

  const close = (): void => {
    if (closed) return;
    closed = true;
    timers.forEach(window.clearTimeout);
    intro.classList.remove('is-visible');
    window.removeEventListener('keydown', handleKeydown);
    window.setTimeout(() => {
      intro.remove();
      onComplete?.();
    }, 900);
  };
  const handleKeydown = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLButtonElement) return;
    if (['Enter', ' ', 'Escape'].includes(event.key)) close();
  };

  intro.addEventListener('click', close, { once: true });
  window.addEventListener('keydown', handleKeydown);
  timers.push(window.setTimeout(close, config.duration));
}

function createLine(className: string, text: string): HTMLParagraphElement {
  const line = document.createElement('p');
  line.className = className;
  line.textContent = text;
  return line;
}
