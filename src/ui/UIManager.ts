import { GiftConfig } from '../config/GiftConfig';

export interface UIManagerCallbacks {
  onOpen: () => void | Promise<void>;
  onReplay: () => void;
  onSoundChange: (muted: boolean) => void;
}

export class UIManager {
  private container: HTMLDivElement;
  private config: GiftConfig;
  private callbacks: UIManagerCallbacks | null = null;
  private styleElement: HTMLStyleElement;
  private opening: HTMLDivElement;
  private message: HTMLDivElement;
  private interactionHint: HTMLDivElement;
  private finale: HTMLDivElement;
  private soundButton: HTMLButtonElement;
  private messageTimer: number | null = null;
  private muted: boolean;

  constructor(config: GiftConfig, muted: boolean) {
    this.container = document.getElementById('ui') as HTMLDivElement;
    this.config = config;
    this.muted = muted;

    this.styleElement = document.createElement('style');
    this.styleElement.textContent = this.createStyles();
    document.head.appendChild(this.styleElement);

    this.opening = this.createOpening();
    this.message = this.createMessage();
    this.interactionHint = this.createInteractionHint();
    this.finale = this.createFinale();
    this.soundButton = this.createSoundButton();
    this.updateSoundButton();
  }

  setCallbacks(callbacks: UIManagerCallbacks): void {
    this.callbacks = callbacks;
  }

  hideOpening(): void {
    this.opening.classList.add('is-hidden');
  }

  showMessage(
    text: string,
    anchor: { x: number; y: number } = { x: 0.5, y: 0.62 },
    duration: number = 5200
  ): void {
    this.clearMessage();
    this.message.textContent = text;
    this.message.style.left = `${anchor.x * 100}%`;
    this.message.style.top = `${anchor.y * 100}%`;
    void this.message.offsetWidth;
    this.message.classList.add('is-visible');
    this.messageTimer = window.setTimeout(() => this.clearMessage(), duration);
  }

  clearMessage(): void {
    if (this.messageTimer !== null) {
      window.clearTimeout(this.messageTimer);
      this.messageTimer = null;
    }
    this.message.classList.remove('is-visible');
  }

  showInteractionHint(text: string): void {
    this.interactionHint.textContent = text;
    this.interactionHint.classList.add('is-visible');
  }

  hideInteractionHint(): void {
    this.interactionHint.classList.remove('is-visible');
  }

  showFinale(): void {
    this.finale.classList.add('is-visible');
  }

  hideFinale(): void {
    this.finale.classList.remove('is-visible');
  }

  resetExperience(): void {
    this.clearMessage();
    this.hideInteractionHint();
    this.hideFinale();
    this.opening.classList.remove('is-hidden');
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateSoundButton();
  }

  dispose(): void {
    this.clearMessage();
    this.opening.remove();
    this.message.remove();
    this.interactionHint.remove();
    this.finale.remove();
    this.soundButton.remove();
    this.styleElement.remove();
  }

  private createOpening(): HTMLDivElement {
    const opening = document.createElement('div');
    opening.className = 'meteor-opening';
    opening.innerHTML = `
      <div class="meteor-opening-content">
        <div class="meteor-kicker">A PRIVATE METEOR SHOWER</div>
        <h1>${this.config.openingLine}</h1>
        <div class="meteor-recipient">FOR ${this.config.recipientName}</div>
        <button class="meteor-star-button" type="button" aria-label="打开这场流星雨" title="打开这场流星雨">
          <span aria-hidden="true">✦</span>
        </button>
        <div class="meteor-opening-hint">${this.config.openingHint}</div>
      </div>
    `;
    opening.querySelector('.meteor-star-button')?.addEventListener('click', () => {
      void this.callbacks?.onOpen();
    });
    this.container.appendChild(opening);
    return opening;
  }

  private createMessage(): HTMLDivElement {
    const message = document.createElement('div');
    message.className = 'meteor-message';
    message.setAttribute('aria-live', 'polite');
    this.container.appendChild(message);
    return message;
  }

  private createInteractionHint(): HTMLDivElement {
    const hint = document.createElement('div');
    hint.className = 'meteor-interaction-hint';
    this.container.appendChild(hint);
    return hint;
  }

  private createFinale(): HTMLDivElement {
    const finale = document.createElement('div');
    finale.className = 'meteor-finale';
    finale.innerHTML = `
      <div class="meteor-finale-content">
        <div class="meteor-finale-title">${this.config.birthdayTitle}</div>
        <div class="meteor-letter">${this.config.finale.letter}</div>
        <div class="meteor-signoff">${this.config.finale.signOff}</div>
        <button class="meteor-replay-button" type="button">
          <span aria-hidden="true">↻</span>
          <span>${this.config.finale.replayLabel}</span>
        </button>
      </div>
    `;
    finale.querySelector('.meteor-replay-button')?.addEventListener('click', () => {
      this.callbacks?.onReplay();
    });
    this.container.appendChild(finale);
    return finale;
  }

  private createSoundButton(): HTMLButtonElement {
    const button = document.createElement('button');
    button.className = 'meteor-sound-button';
    button.type = 'button';
    button.addEventListener('click', () => {
      this.muted = !this.muted;
      this.updateSoundButton();
      this.callbacks?.onSoundChange(this.muted);
    });
    this.container.appendChild(button);
    return button;
  }

  private updateSoundButton(): void {
    this.soundButton.textContent = this.muted ? '×' : '♪';
    this.soundButton.title = this.muted ? '开启声音' : '关闭声音';
    this.soundButton.setAttribute('aria-label', this.soundButton.title);
    this.soundButton.classList.toggle('is-muted', this.muted);
  }

  private createStyles(): string {
    return `
      .meteor-opening,
      .meteor-message,
      .meteor-interaction-hint,
      .meteor-finale,
      .meteor-sound-button {
        font-family: "Noto Serif SC", "Songti SC", "Microsoft YaHei", serif;
      }

      .meteor-opening {
        position: absolute;
        inset: 0;
        z-index: 20;
        display: grid;
        place-items: center;
        padding: 28px;
        background: rgba(3, 5, 13, 0.42);
        color: #f5ead5;
        text-align: center;
        pointer-events: auto;
        transition: opacity 1.6s ease, visibility 1.6s ease;
      }

      .meteor-opening.is-hidden {
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
      }

      .meteor-opening-content {
        width: min(760px, 100%);
        transform: translateY(-2vh);
      }

      .meteor-kicker,
      .meteor-recipient {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 11px;
        color: rgba(216, 226, 236, 0.58);
        letter-spacing: 0;
      }

      .meteor-opening h1 {
        margin: 18px 0 15px;
        font-size: 52px;
        font-weight: 500;
        line-height: 1.36;
        letter-spacing: 0;
        color: #f4e8cf;
        text-shadow: 0 0 34px rgba(174, 197, 216, 0.16);
      }

      .meteor-star-button {
        position: relative;
        width: 74px;
        height: 74px;
        margin: 34px auto 16px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: #f2d6a2;
        cursor: pointer;
        pointer-events: auto;
        font-size: 34px;
        line-height: 1;
        filter: drop-shadow(0 0 14px rgba(242, 214, 162, 0.54));
        animation: meteorStarBreath 2.8s ease-in-out infinite;
      }

      .meteor-star-button::before {
        content: '';
        position: absolute;
        inset: 7px;
        border: 1px solid rgba(242, 214, 162, 0.2);
        border-radius: 50%;
        transform: scale(0.78);
        transition: transform 0.5s ease, border-color 0.5s ease;
      }

      .meteor-star-button:hover::before,
      .meteor-star-button:focus-visible::before {
        transform: scale(1);
        border-color: rgba(242, 214, 162, 0.46);
      }

      .meteor-star-button:focus-visible,
      .meteor-replay-button:focus-visible,
      .meteor-sound-button:focus-visible {
        outline: 1px solid rgba(242, 214, 162, 0.76);
        outline-offset: 5px;
      }

      .meteor-opening-hint {
        font-size: 13px;
        line-height: 1.7;
        color: rgba(226, 230, 232, 0.52);
      }

      .meteor-message {
        position: absolute;
        z-index: 10;
        width: min(430px, calc(100vw - 48px));
        transform: translate(-50%, -50%) translateY(14px);
        color: rgba(246, 238, 223, 0.94);
        font-size: 19px;
        font-weight: 400;
        line-height: 1.85;
        text-align: center;
        text-shadow: 0 2px 22px rgba(0, 0, 0, 0.7), 0 0 18px rgba(174, 197, 216, 0.12);
        opacity: 0;
        transition: opacity 1.2s ease, transform 1.2s ease;
        pointer-events: none;
      }

      .meteor-message.is-visible {
        opacity: 1;
        transform: translate(-50%, -50%) translateY(0);
      }

      .meteor-interaction-hint {
        position: absolute;
        left: 50%;
        bottom: 10%;
        z-index: 11;
        width: min(520px, calc(100vw - 48px));
        transform: translate(-50%, 12px);
        color: rgba(218, 227, 235, 0.62);
        font-size: 14px;
        line-height: 1.7;
        text-align: center;
        text-shadow: 0 2px 18px rgba(0, 0, 0, 0.78);
        opacity: 0;
        transition: opacity 1.2s ease, transform 1.2s ease;
        pointer-events: none;
      }

      .meteor-interaction-hint.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }

      .meteor-finale {
        position: absolute;
        inset: 0;
        z-index: 14;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding: 0 24px 5vh;
        background: linear-gradient(to bottom, transparent 42%, rgba(3, 5, 13, 0.36) 70%, rgba(3, 5, 13, 0.72));
        opacity: 0;
        visibility: hidden;
        transition: opacity 2s ease, visibility 2s ease;
        pointer-events: none;
      }

      .meteor-finale.is-visible {
        opacity: 1;
        visibility: visible;
      }

      .meteor-finale-content {
        width: min(760px, 100%);
        color: #f3ead8;
        text-align: center;
        text-shadow: 0 2px 20px rgba(0, 0, 0, 0.76);
      }

      .meteor-finale-title {
        margin-bottom: 12px;
        color: #f2d6a2;
        font-size: 22px;
        font-weight: 500;
      }

      .meteor-letter {
        font-size: 15px;
        line-height: 1.9;
        color: rgba(243, 234, 216, 0.86);
      }

      .meteor-signoff {
        margin-top: 13px;
        font-size: 12px;
        line-height: 1.7;
        color: rgba(198, 211, 223, 0.58);
      }

      .meteor-replay-button {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 38px;
        margin-top: 19px;
        padding: 0 15px;
        border: 1px solid rgba(242, 214, 162, 0.2);
        border-radius: 6px;
        background: rgba(8, 12, 22, 0.34);
        color: rgba(243, 234, 216, 0.7);
        font: inherit;
        font-size: 12px;
        cursor: pointer;
        pointer-events: auto;
        backdrop-filter: blur(10px);
        transition: color 0.3s ease, border-color 0.3s ease, background 0.3s ease;
      }

      .meteor-replay-button:hover {
        color: #f3ead8;
        border-color: rgba(242, 214, 162, 0.42);
        background: rgba(242, 214, 162, 0.08);
      }

      .meteor-sound-button {
        position: absolute;
        top: 20px;
        right: 20px;
        z-index: 30;
        width: 40px;
        height: 40px;
        padding: 0;
        border: 1px solid rgba(221, 229, 235, 0.12);
        border-radius: 50%;
        background: rgba(6, 9, 17, 0.2);
        color: rgba(233, 237, 238, 0.7);
        font: 18px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        cursor: pointer;
        pointer-events: auto;
        backdrop-filter: blur(10px);
        transition: color 0.3s ease, border-color 0.3s ease, background 0.3s ease;
      }

      .meteor-sound-button:hover {
        color: #f2d6a2;
        border-color: rgba(242, 214, 162, 0.34);
        background: rgba(242, 214, 162, 0.06);
      }

      .meteor-sound-button.is-muted {
        color: rgba(221, 229, 235, 0.4);
      }

      @keyframes meteorStarBreath {
        0%, 100% { transform: scale(0.94); opacity: 0.72; }
        50% { transform: scale(1.06); opacity: 1; }
      }

      @media (max-width: 720px) {
        .meteor-opening {
          padding: 22px;
        }

        .meteor-opening h1 {
          margin-top: 16px;
          margin-right: auto;
          margin-left: auto;
          max-width: 330px;
          padding: 0 8px;
          font-size: 30px;
          line-height: 1.45;
          overflow-wrap: anywhere;
          word-break: break-all;
        }

        .meteor-star-button {
          margin-top: 28px;
        }

        .meteor-message {
          left: 50% !important;
          top: auto !important;
          bottom: 21%;
          transform: translate(-50%, 14px);
          font-size: 17px;
          line-height: 1.8;
        }

        .meteor-message.is-visible {
          transform: translate(-50%, 0);
        }

        .meteor-finale {
          padding: 0 20px 4vh;
        }

        .meteor-finale-title {
          font-size: 19px;
        }

        .meteor-letter {
          font-size: 13px;
          line-height: 1.75;
        }

        .meteor-signoff {
          margin-top: 9px;
          font-size: 11px;
        }

        .meteor-replay-button {
          margin-top: 13px;
        }

        .meteor-sound-button {
          top: 14px;
          right: 14px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .meteor-star-button {
          animation: none;
        }

        .meteor-opening,
        .meteor-message,
        .meteor-interaction-hint,
        .meteor-finale {
          transition-duration: 0.3s;
        }
      }
    `;
  }
}
