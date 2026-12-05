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
      width: fit-content;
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
      color: rgba(237, 240, 248, 0.74);
      font-size: 15px;
      line-height: 1.8;
      text-shadow: 0 0 20px rgba(180, 211, 255, 0.28);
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
      width: 14px;
      height: 14px;
      margin: 0 auto 4px;
      background: #ffe2ad;
      clip-path: polygon(50% 0, 61% 40%, 100% 50%, 61% 60%, 50% 100%, 39% 60%, 0 50%, 39% 40%);
      animation: gift-star-appear 1.1s ease-out both;
    }
    @keyframes gift-star-appear {
      from { opacity: 0; transform: scale(.55); }
      to { opacity: 1; transform: scale(1); }
    }
    .gift-interaction-hint:focus-visible { outline: 1px solid #ffe2ad; outline-offset: 4px; }
    .gift-interaction-hint:disabled { pointer-events: none; }
    .gift-finale-copy {
      top: calc(50% + 120px);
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
      color: rgba(255, 235, 202, 0.94);
      font-size: 19px;
      line-height: 1.7;
      text-shadow: 0 0 24px rgba(255, 203, 126, 0.38);
    }
    .gift-finale-signoff {
      margin-top: 9px;
      color: rgba(225, 232, 246, 0.66);
      font-size: 14px;
      line-height: 1.7;
      text-shadow: 0 0 18px rgba(174, 205, 255, 0.24);
    }
    @media (max-width: 640px) {
      .gift-interaction-hint { bottom: 126px; font-size: 14px; }
      .gift-finale-copy { top: calc(50% + 74px); }
      .gift-finale-title { font-size: 17px; }
      .gift-finale-signoff { font-size: 13px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .gift-interaction-hint::before { animation: none; }
      .gift-interaction-hint,
      .gift-finale-title,
      .gift-finale-signoff { transition-duration: 120ms; }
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
  hint.type = 'button';
  if (count === 0) hint.textContent = message;
  else {
    hint.style.left = count % 2 ? '25%' : '76%';
    hint.style.bottom = count % 2 ? '64%' : '55%';
  }
  hint.setAttribute('aria-label', count === 0 ? message : '接住下一颗祝福');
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

export function showFinaleCaption(title: string, signOff: string): void {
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

  getLayer().appendChild(copy);
  finaleTimers.push(window.setTimeout(() => titleElement.classList.add('is-visible'), 950));
  if (signOffElement) {
    finaleTimers.push(window.setTimeout(() => signOffElement?.classList.add('is-visible'), 2000));
  }
}

export function hideFinaleCaption(): void {
  finaleTimers.forEach(timer => window.clearTimeout(timer));
  finaleTimers = [];
  const copy = document.querySelector<HTMLElement>('.gift-finale-copy');
  if (!copy) return;
  copy.querySelectorAll('.is-visible').forEach(element => element.classList.remove('is-visible'));
  window.setTimeout(() => {
    copy.remove();
    removeEmptyLayer();
  }, 900);
}
