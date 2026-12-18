import { ToastOptions } from '../types';

export class ToastManager {
  private container: HTMLDivElement;
  private toasts: HTMLDivElement[];
  private maxToasts: number = 3;

  constructor() {
    this.container = document.createElement('div');
    this.container.className = 'toast-container';
    this.container.style.cssText = `
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 10000;
      display: flex;
      flex-direction: column;
      gap: 8px;
      pointer-events: none;
    `;
    document.body.appendChild(this.container);
    this.toasts = [];
  }

  show(options: ToastOptions): void {
    const toast = document.createElement('div');
    toast.className = `toast toast-${options.type}`;
    toast.style.cssText = `
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 20px;
      background: rgba(20, 20, 30, 0.95);
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      color: #ffffff;
      font-size: 14px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      pointer-events: auto;
      opacity: 0;
      transform: translateY(20px);
      transition: all 0.3s ease;
    `;

    const icon = document.createElement('span');
    icon.className = 'toast-icon';
    icon.style.cssText = `
      font-size: 16px;
      color: ${this.getIconColor(options.type)};
    `;
    icon.textContent = this.getIcon(options.type);

    const message = document.createElement('span');
    message.className = 'toast-message';
    message.textContent = options.message;

    toast.appendChild(icon);
    toast.appendChild(message);

    // 限制数量
    if (this.toasts.length >= this.maxToasts) {
      const oldest = this.toasts.shift();
      if (oldest) {
        oldest.style.opacity = '0';
        oldest.style.transform = 'translateY(20px)';
        setTimeout(() => oldest.remove(), 300);
      }
    }

    this.container.appendChild(toast);
    this.toasts.push(toast);

    // 动画
    requestAnimationFrame(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateY(0)';
    });

    // 自动消失
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(20px)';
      setTimeout(() => {
        toast.remove();
        this.toasts = this.toasts.filter(t => t !== toast);
      }, 300);
    }, options.duration || 2000);

    // 点击关闭
    toast.addEventListener('click', () => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(20px)';
      setTimeout(() => {
        toast.remove();
        this.toasts = this.toasts.filter(t => t !== toast);
      }, 300);
    });
  }

  private getIcon(type: string): string {
    const icons: Record<string, string> = {
      success: '✓',
      error: '✗',
      info: 'ℹ',
      warning: '⚠'
    };
    return icons[type] || 'ℹ';
  }

  private getIconColor(type: string): string {
    const colors: Record<string, string> = {
      success: '#4caf50',
      error: '#f44336',
      info: '#2196f3',
      warning: '#ff9800'
    };
    return colors[type] || '#2196f3';
  }

  dispose(): void {
    this.container.remove();
  }
}
