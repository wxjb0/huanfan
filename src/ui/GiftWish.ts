import * as THREE from 'three';

const STYLE_ID = 'gift-wish-style';

function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .gift-wish-layer {
      position: fixed;
      inset: 0;
      z-index: 8500;
      overflow: hidden;
      pointer-events: none;
    }
    .gift-wish {
      position: absolute;
      left: var(--wish-x);
      top: var(--wish-y);
      width: min(520px, calc(100vw - 48px));
      margin: 0;
      color: rgba(246, 241, 231, 0.94);
      font-family: "Songti SC", "STSong", serif;
      font-size: 20px;
      font-weight: 400;
      line-height: 1.8;
      text-align: center;
      text-shadow: 0 1px 4px #080910, 0 0 12px #080910;
      padding: 24px 8px;
      background: radial-gradient(ellipse closest-side, rgba(2, 3, 9, .82) 40%, transparent 100%);
      opacity: 0;
      transform: translate(-50%, calc(-50% + 12px));
      transition: opacity 900ms ease, transform 1100ms ease;
      overflow-wrap: anywhere;
    }
    .gift-wish.is-visible {
      opacity: 1;
      transform: translate(-50%, -50%);
    }
    @media (max-width: 640px) {
      .gift-wish {
        top: 72%;
        left: 50%;
        width: calc(100vw - 48px);
        font-size: 17px;
        padding: 20px 8px;
        background: radial-gradient(ellipse closest-side, rgba(2, 3, 9, .88) 30%, transparent 100%);
        text-shadow: 0 1px 4px #080910;
        text-wrap: balance;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .gift-wish { transition-duration: 120ms; }
    }
  `;
  document.head.appendChild(style);
}

export function showGiftWish(
  message: string,
  screenX: number,
  screenY: number,
  duration: number
): void {
  ensureStyles();

  let layer = document.querySelector<HTMLElement>('.gift-wish-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'gift-wish-layer';
    layer.setAttribute('aria-live', 'polite');
    document.body.appendChild(layer);
  }

  const wish = document.createElement('p');
  wish.className = 'gift-wish';
  wish.textContent = message;
  const availableWidth = Math.min(520, window.innerWidth - 48);
  const horizontalPadding = availableWidth / 2 + 24;
  const verticalPadding = Math.min(110, window.innerHeight * 0.16);
  wish.style.setProperty('--wish-x', `${THREE.MathUtils.clamp(
    screenX,
    horizontalPadding,
    window.innerWidth - horizontalPadding
  )}px`);
  wish.style.setProperty('--wish-y', `${THREE.MathUtils.clamp(
    screenY,
    verticalPadding,
    window.innerHeight - verticalPadding
  )}px`);
  layer.appendChild(wish);

  window.setTimeout(() => wish.classList.add('is-visible'), 40);
  window.setTimeout(() => wish.classList.remove('is-visible'), Math.max(900, duration - 900));
  window.setTimeout(() => {
    wish.remove();
    if (layer?.childElementCount === 0) layer.remove();
  }, duration);
}
