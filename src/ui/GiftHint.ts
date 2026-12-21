import { starMoments } from '../config/StarMoments';

const STYLE_ID = 'gift-hint-style';
let finaleTimers: number[] = [];

function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .gift-text-layer {
      position: fixed;
      inset: 0;
      z-index: 8600;
      overflow: hidden;
      pointer-events: none;
    }
    .gift-interaction-hint,
    .gift-finale-copy {
      position: absolute;
      left: 50%;
      width: min(560px, calc(100vw - 48px));
      margin: 0;
      font-family: "Songti SC", "STSong", serif;
      font-weight: 400;
      text-align: center;
      transform: translateX(-50%);
      overflow-wrap: anywhere;
    }
    .gift-interaction-hint {
      width: max-content;
      max-width: calc(100% - 48px);
      min-width: 48px;
      min-height: 48px;
      padding: 8px 16px;
      border: 0;
      background: transparent;
      pointer-events: auto;
      cursor: pointer;
      touch-action: none;
      user-select: none;
      bottom: max(104px, calc(env(safe-area-inset-bottom) + 92px));
      color: #f2eadd;
      font-size: 15px;
      line-height: 1.8;
      text-shadow: 0 1px 4px #050812, 0 0 10px #050812;
      opacity: 0;
      transform: translate(-50%, 10px);
      transition: opacity 900ms ease, transform 1100ms ease;
    }
    .gift-interaction-hint.is-visible {
      opacity: 1;
      transform: translate(-50%, 0);
    }
    .gift-interaction-hint::before {
      content: '';
      display: block;
      width: 21px;
      height: 21px;
      margin: 0 auto 6px;
      background: var(--star);
      clip-path: polygon(50% 0, 61% 40%, 100% 50%, 61% 60%, 50% 100%, 39% 60%, 0 50%, 39% 40%);
      animation: gift-star-appear 1.1s ease-out both;
    }
    .gift-interaction-hint::after {
      content: '';
      position: absolute;
      top: 18.5px;
      left: 50%;
      translate: -50% -50%;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid color-mix(in srgb, var(--star) 56%, transparent);
      box-shadow: inset 0 0 15px color-mix(in srgb, var(--star) 30%, transparent);
      animation: gift-star-beacon 2.6s ease-in-out infinite;
    }
    .gift-interaction-hint.is-next {
      color: var(--star);
      bottom: var(--rest);
      font-size: 14px;
      letter-spacing: .08em;
      padding-inline: 7px;
      text-shadow: 0 0 4px #000, 0 1px 8px #000, 0 2px 18px #000;
    }
    .hand-mode .gift-interaction-hint,
    .hand-mode .gift-interaction-hint.is-next { font-size: 0; }
    .gift-interaction-hint.is-drawing {
      opacity: 0;
      transition: opacity .16s;
      cursor: crosshair;
    }
    @keyframes gift-star-beacon {
      0%, 100% { opacity: .45; transform: scale(.86); }
      50% { opacity: 1; transform: scale(1.12); }
    }
    @keyframes gift-star-appear {
      from { opacity: 0; transform: scale(.55); }
      to { opacity: 1; transform: scale(1); }
    }
    .gift-interaction-hint:focus-visible { outline: 1px solid #ffe2ad; outline-offset: 4px; }
    .gift-interaction-hint:disabled { pointer-events: none; }
    .gift-finale-copy {
      top: calc(50% + 16vh);
    }
    .gift-finale-title,
    .gift-finale-signoff {
      margin: 0;
      opacity: 0;
      transform: translateY(10px);
      transition: opacity 1000ms ease, transform 1200ms ease;
    }
    .gift-finale-title.is-visible,
    .gift-finale-signoff.is-visible {
      opacity: 1;
      transform: translateY(0);
    }
    .gift-finale-title {
      color: #ffebca;
      font-size: clamp(20px, 2.2vh, 25px);
      letter-spacing: .16em;
      padding-left: .16em;
      line-height: 1.7;
      text-shadow: 0 0 24px rgba(255, 203, 126, 0.38);
    }
    .gift-finale-signoff {
      margin-top: 9px;
      color: #cfd5e1;
      font-size: clamp(15px, 1.7vh, 18px);
      line-height: 1.7;
      text-shadow: 0 0 18px rgba(174, 205, 255, 0.24);
    }
    .gift-finale-actions {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: clamp(4px, 3vw, 24px);
      margin-top: 14px;
      visibility: hidden;
      opacity: 0;
      transition: opacity 650ms ease;
    }
    .gift-finale-actions button {
      min-height: 44px;
      padding: 0 6px;
      border: 0;
      background: transparent;
      color: #e0d8c9;
      font: inherit;
      font-size: 14px;
      text-shadow: 0 1px 5px #080910;
      cursor: pointer;
      touch-action: manipulation;
    }
    .gift-finale-actions .gift-letter-open {
      color: #ffe2ad;
      font-size: clamp(13px, 3.8vw, 16px);
    }
    .gift-finale-actions.is-visible {
      visibility: visible;
      opacity: 1;
      pointer-events: auto;
    }
    .gift-finale-actions button:hover,
    .gift-finale-actions button:focus-visible {
      color: #fff1d5;
      text-decoration: underline;
      text-underline-offset: 4px;
    }
    .gift-finale-actions button:focus-visible {
      outline: 1px solid #ffe2ad;
      outline-offset: 2px;
    }
    @media (max-width: 640px) {
      .gift-interaction-hint { bottom: 126px; font-size: 14px; }
      .gift-interaction-hint.is-next { bottom: max(var(--rest), 64%); }
      .gift-finale-copy { top: calc(50% + min(16vh, 13vw + 24px)); }
      .gift-finale-title { font-size: 19px; }
      .gift-finale-signoff { font-size: 14px; }
    }
    @media (max-height: 440px) {
      .gift-interaction-hint.is-next { bottom: 48%; }
      .gift-interaction-hint:not(.is-next) { bottom: 42px; }
    }
    @media (max-height: 400px) {
      .gift-finale-copy { top: calc(50% + 15vh); }
      .gift-finale-title { font-size: 16px; }
      .gift-finale-signoff { margin-top: 4px; }
      .gift-finale-actions { margin-top: 0; }
    }
    @media (max-height: 300px) {
      .gift-finale-signoff { display: inline; margin-left: 10px; }
      .gift-finale-title { display: inline; }
    }
    @media (prefers-reduced-motion: reduce) {
      .gift-interaction-hint::before, .gift-interaction-hint::after { animation: none; }
      .gift-interaction-hint,
      .gift-finale-title,
      .gift-finale-signoff,
      .gift-finale-actions { transition-duration: 120ms; }
    }
  `;
  document.head.appendChild(style);
}

function getLayer(): HTMLElement {
  ensureStyles();
  let layer = document.querySelector<HTMLElement>('.gift-text-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'gift-text-layer';
    layer.setAttribute('aria-live', 'polite');
    document.body.appendChild(layer);
  }
  return layer;
}

function removeEmptyLayer(): void {
  const layer = document.querySelector<HTMLElement>('.gift-text-layer');
  if (layer?.childElementCount === 0) layer.remove();
}

export function showGiftHint(message: string, count: number, onActivate: () => void): HTMLButtonElement {
  document.querySelector('.gift-interaction-hint')?.remove();
  const hint = document.createElement('button');
  hint.className = 'gift-interaction-hint';
  hint.style.setProperty('--star', starMoments[count % starMoments.length].trail);
  hint.type = 'button';
  if (count === 0) hint.textContent = message;
  else {
    hint.classList.add('is-next');
    hint.textContent = count === 1 ? '接住第二颗' : '最后一颗星';
    hint.style.left = count % 2 ? '25%' : '76%';
    hint.style.setProperty('--rest', count % 2 ? '64%' : '55%');
  }
  hint.setAttribute('aria-label', count === 0 ? message : hint.textContent + '，轻点或拖动接住');
  hint.addEventListener('click', event => {
    if (event.detail === 0) onActivate();
  });
  getLayer().appendChild(hint);
  window.setTimeout(() => hint.classList.add('is-visible'), 40);
  return hint;
}

export function hideGiftHint(): void {
  const hint = document.querySelector<HTMLButtonElement>('.gift-interaction-hint');
  if (!hint) return;
  hint.disabled = true;
  hint.classList.remove('is-visible');
  window.setTimeout(() => {
    hint.remove();
    removeEmptyLayer();
  }, 900);
}

function createLetter(recipient: string, lines: string[], signOff: string): HTMLDialogElement {
  const letter = document.createElement('dialog');
  letter.className = 'gift-letter';
  letter.setAttribute('aria-labelledby', 'gift-salutation');
  const heading = document.createElement('h2');
  heading.id = 'gift-salutation';
  heading.tabIndex = -1;
  heading.textContent = `${recipient}，生日快乐。`;
  letter.append(heading);
  for (const line of lines) {
    const paragraph = document.createElement('p');
    paragraph.textContent = line;
    letter.append(paragraph);
  }
  const signature = document.createElement('footer');
  signature.textContent = signOff;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '收起信笺';
  close.addEventListener('click', () => letter.close());
  letter.append(signature, close);
  letter.addEventListener('keydown', event => event.stopPropagation());
  return letter;
}

export function showFinaleCaption(title: string, signOff: string, recipient: string, lines: string[]): void {
  hideFinaleCaption();
  const copy = document.createElement('div');
  copy.className = 'gift-finale-copy';

  const titleElement = document.createElement('p');
  titleElement.className = 'gift-finale-title';
  titleElement.textContent = title;
  copy.appendChild(titleElement);

  let signOffElement: HTMLParagraphElement | null = null;
  if (signOff) {
    signOffElement = document.createElement('p');
    signOffElement.className = 'gift-finale-signoff';
    signOffElement.textContent = signOff;
    copy.appendChild(signOffElement);
  }

  const actions = document.createElement('div');
  actions.className = 'gift-finale-actions';
  actions.addEventListener('keydown', event => event.stopPropagation());
  if (lines.length) {
    const letter = createLetter(recipient, lines, signOff);
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'gift-letter-open';
    open.textContent = '还有些话想对你说';
    open.setAttribute('aria-haspopup', 'dialog');
    open.addEventListener('click', () => {
      letter.showModal();
      letter.querySelector('h2')?.focus({ preventScroll: true });
      letter.scrollTop = 0;
    });
    letter.addEventListener('close', () => open.focus({ preventScroll: true }));
    actions.append(open);
    copy.append(letter);
  }

  const replay = document.createElement('button');
  replay.type = 'button';
  replay.className = 'gift-finale-replay';
  replay.textContent = '回到开头';
  replay.addEventListener('click', () => window.location.reload(), { once: true });
  actions.append(replay);
  copy.append(actions);

  getLayer().appendChild(copy);
  finaleTimers.push(window.setTimeout(() => titleElement.classList.add('is-visible'), 950));
  if (signOffElement) {
    finaleTimers.push(window.setTimeout(() => signOffElement?.classList.add('is-visible'), 2000));
  }
  finaleTimers.push(window.setTimeout(() => actions.classList.add('is-visible'), signOff ? 3200 : 2200));
}

export function hideFinaleCaption(): void {
  finaleTimers.forEach(timer => window.clearTimeout(timer));
  finaleTimers = [];
  const copy = document.querySelector<HTMLElement>('.gift-finale-copy');
  if (!copy) return;
  copy.querySelector('dialog')?.close();
  copy.querySelectorAll('.is-visible').forEach(element => element.classList.remove('is-visible'));
  window.setTimeout(() => {
    copy.remove();
    removeEmptyLayer();
  }, 900);
}
