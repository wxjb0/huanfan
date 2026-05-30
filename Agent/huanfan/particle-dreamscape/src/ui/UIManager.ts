import { ToastManager } from './Toast';
import { StyleManager } from '../utils/StyleManager';
import { AppState } from '../types';

export class UIManager {
  private container: HTMLDivElement;
  private toast: ToastManager;
  private styleManager: StyleManager;

  // 状态
  private state: AppState;

  // UI 元素
  private infoPanel: HTMLDivElement | null = null;
  private controlPanel: HTMLDivElement | null = null;
  private settingsPanel: HTMLDivElement | null = null;
  private stylePanel: HTMLDivElement | null = null;
  private helpPanel: HTMLDivElement | null = null;

  // 回调
  private onStateChange: ((state: Partial<AppState>) => void) | null = null;

  constructor(styleManager: StyleManager) {
    this.container = document.getElementById('ui') as HTMLDivElement;
    this.toast = new ToastManager();
    this.styleManager = styleManager;

    // 初始化默认状态
    this.state = {
      particleCount: 30000,
      emitterType: 'sphere',
      bloomIntensity: 1.5,
      dofEnabled: false,
      dofFocus: 50,
      motionBlurEnabled: false,
      interactionMode: 'attract',
      interactionForce: 50,
      interactionRadius: 20,
      autoRotate: true,
      autoRotateSpeed: 0.5,
      showUI: true,
      showStats: false,
      fullscreen: false,
      currentStyle: 'original',
      mouseInteraction: false,
    };

    this.createUI();
  }

  private createUI(): void {
    this.createInfoPanel();
    this.createControlPanel();
    this.createTopButtons();
  }

  private createInfoPanel(): void {
    this.infoPanel = document.createElement('div');
    this.infoPanel.className = 'info-panel';
    this.infoPanel.style.cssText = `
      position: absolute;
      top: 20px;
      left: 20px;
      background: rgba(0, 0, 0, 0.7);
      padding: 16px;
      border-radius: 8px;
      font-size: 12px;
      line-height: 1.6;
      min-width: 180px;
    `;

    this.infoPanel.innerHTML = `
      <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px;">粒子 · 幻境 <span style="font-size: 12px; color: #aaa;">v1.0</span></div>
      <div><span style="color: #4caf50;">●</span> LIVE <span id="fps">60</span> fps</div>
      <div>粒子数: <span id="particleCount">30,000</span></div>
      <div>交互: <span id="interactionMode">吸引</span>模式</div>
      <div style="margin-top: 8px; color: #888;">作者: 奇点回响</div>
    `;

    this.container.appendChild(this.infoPanel);
  }

  private createControlPanel(): void {
    this.controlPanel = document.createElement('div');
    this.controlPanel.className = 'control-panel';
    this.controlPanel.style.cssText = `
      position: absolute;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 10px;
    `;

    const buttons = [
      { id: 'btnSphere', label: '粒子球', icon: '◉' },
      { id: 'btnCenter', label: '粒子中心', icon: '◎' },
      { id: 'btnStyle', label: '风格切换', icon: '🎨' },
      { id: 'btnHandTracking', label: '手势追踪', icon: '✋' },
      { id: 'btnDynamic', label: '动态控制', icon: '⏯' },
    ];

    buttons.forEach(btn => {
      const button = document.createElement('button');
      button.id = btn.id;
      button.className = 'control-btn';
      button.style.cssText = `
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 6px;
        color: #ffffff;
        padding: 10px 16px;
        font-size: 14px;
        cursor: pointer;
        transition: all 0.2s ease;
        font-family: inherit;
      `;
      button.innerHTML = `<span style="margin-right: 4px;">${btn.icon}</span> ${btn.label}`;

      button.addEventListener('mouseenter', () => {
        button.style.background = 'rgba(255, 255, 255, 0.2)';
        button.style.transform = 'translateY(-2px)';
      });

      button.addEventListener('mouseleave', () => {
        if (!button.classList.contains('active')) {
          button.style.background = 'rgba(255, 255, 255, 0.1)';
        }
        button.style.transform = 'translateY(0)';
      });

      button.addEventListener('click', () => this.handleButtonClick(btn.id));

      this.controlPanel!.appendChild(button);
    });

    this.container.appendChild(this.controlPanel);
  }

  private createTopButtons(): void {
    const topButtons = document.createElement('div');
    topButtons.style.cssText = `
      position: absolute;
      top: 20px;
      right: 20px;
      display: flex;
      gap: 10px;
    `;

    const buttons = [
      { id: 'btnMouseToggle', icon: '🚫', title: '鼠标交互: 关闭' },
      { id: 'btnSettings', icon: '⚙️', title: '设置' },
      { id: 'btnFullscreen', icon: '⛶', title: '全屏' },
      { id: 'btnHelp', icon: '❓', title: '帮助' },
    ];

    buttons.forEach(btn => {
      const button = document.createElement('button');
      button.id = btn.id;
      button.title = btn.title;
      button.style.cssText = `
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 6px;
        color: #ffffff;
        width: 40px;
        height: 40px;
        font-size: 18px;
        cursor: pointer;
        transition: all 0.2s ease;
        display: flex;
        align-items: center;
        justify-content: center;
      `;
      button.textContent = btn.icon;

      // 鼠标交互按钮默认关闭（灰色）
      if (btn.id === 'btnMouseToggle') {
        button.style.background = 'rgba(150, 150, 150, 0.3)';
        button.style.border = '1px solid rgba(150, 150, 150, 0.5)';
      }

      button.addEventListener('mouseenter', () => {
        button.style.background = 'rgba(255, 255, 255, 0.2)';
      });

      button.addEventListener('mouseleave', () => {
        if (!button.classList.contains('active')) {
          if (btn.id === 'btnMouseToggle') {
            // 根据当前状态恢复颜色
            if (this.state.mouseInteraction) {
              button.style.background = 'rgba(76, 175, 80, 0.3)';
            } else {
              button.style.background = 'rgba(150, 150, 150, 0.3)';
            }
          } else {
            button.style.background = 'rgba(255, 255, 255, 0.1)';
          }
        }
      });

      button.addEventListener('click', () => this.handleButtonClick(btn.id));

      topButtons.appendChild(button);
    });

    this.container.appendChild(topButtons);
  }

  private handleButtonClick(buttonId: string): void {
    switch (buttonId) {
      case 'btnSphere':
        this.toggleSphere();
        break;
      case 'btnCenter':
        this.centerCamera();
        break;
      case 'btnStyle':
        this.showStylePanel();
        break;
      case 'btnHandTracking':
        this.toggleHandTracking();
        break;
      case 'btnDynamic':
        this.toggleDynamic();
        break;
      case 'btnAudio':
        this.toggleAudio();
        break;
      case 'btnMouseToggle':
        this.toggleMouseInteraction();
        break;
      case 'btnSettings':
        this.showSettingsPanel();
        break;
      case 'btnFullscreen':
        this.toggleFullscreen();
        break;
      case 'btnHelp':
        this.showHelpPanel();
        break;
    }
  }

  private toggleSphere(): void {
    const btn = document.getElementById('btnSphere');
    btn?.classList.toggle('active');
    const isActive = btn?.classList.contains('active');

    if (isActive) {
      btn!.style.background = 'rgba(100, 200, 255, 0.3)';
      btn!.style.border = '1px solid rgba(100, 200, 255, 0.5)';
    } else {
      btn!.style.background = 'rgba(255, 255, 255, 0.1)';
      btn!.style.border = '1px solid rgba(255, 255, 255, 0.2)';
    }

    this.updateState({ emitterType: isActive ? 'sphere' : 'point' });
  }

  private centerCamera(): void {
    window.dispatchEvent(new CustomEvent('centerCamera'));
    this.toast.show({ type: 'info', message: '相机已对准球心' });
  }

  private showStylePanel(): void {
    if (this.stylePanel) {
      this.stylePanel.remove();
      this.stylePanel = null;
      return;
    }

    this.closeAllPanels();

    this.stylePanel = document.createElement('div');
    this.stylePanel.className = 'style-panel';
    this.stylePanel.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(20, 20, 30, 0.95);
      border-radius: 12px;
      padding: 24px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
      z-index: 100;
      min-width: 320px;
    `;

    const styles = [
      { id: 'original', name: '幻方', description: '原始的橙红恒星，经典恒星效果', icon: '🔶', color: 'linear-gradient(135deg, #ffaa44, #ff8833, #ff6622)' },
      { id: 'classic', name: '经典', description: '温暖的金色粒子，优雅的旋转', icon: '🌟', color: 'linear-gradient(135deg, #ffa500, #ffcc00)' },
      { id: 'aurora', name: '极光', description: '北极光般的流动色彩', icon: '🌌', color: 'linear-gradient(135deg, #00ff88, #0088ff, #8800ff)' },
      { id: 'stardust', name: '星尘', description: '银河系般的银白色粒子', icon: '✨', color: 'linear-gradient(135deg, #ffffff, #ccddff, #aabbff)' },
      { id: 'inferno', name: '火焰', description: '炽热的火焰粒子效果', icon: '🔥', color: 'linear-gradient(135deg, #ff3300, #ff6600, #ffcc00)' },
      { id: 'deepsea', name: '深海', description: '深海般的神秘蓝色效果', icon: '🌊', color: 'linear-gradient(135deg, #0066cc, #0099ff, #00ccff)' },
    ];

    this.stylePanel.innerHTML = `
      <div style="font-size: 18px; font-weight: 600; margin-bottom: 16px; text-align: center;">选择风格</div>
      <div style="display: flex; flex-direction: column; gap: 12px;">
        ${styles.map(style => `
          <button class="style-btn" data-style="${style.id}" style="
            width: 100%;
            height: 70px;
            border-radius: 8px;
            background: ${style.color};
            border: 2px solid transparent;
            cursor: pointer;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            padding: 0 16px;
            color: white;
            text-shadow: 0 1px 2px rgba(0,0,0,0.5);
          ">
            <span style="font-size: 28px; margin-right: 12px;">${style.icon}</span>
            <div style="text-align: left;">
              <div style="font-size: 14px; font-weight: 600;">${style.name}</div>
              <div style="font-size: 11px; opacity: 0.9;">${style.description}</div>
            </div>
          </button>
        `).join('')}
      </div>
      <button id="closeStylePanel" style="
        width: 100%;
        margin-top: 16px;
        padding: 10px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 6px;
        color: white;
        cursor: pointer;
        font-size: 14px;
      ">关闭</button>
    `;

    this.container.appendChild(this.stylePanel);

    // 绑定事件
    this.stylePanel.querySelectorAll('.style-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const styleId = btn.getAttribute('data-style');
        if (styleId) {
          // 直接设置，立即生效
          this.styleManager.setStyle(styleId);
          this.updateState({ currentStyle: styleId });
          this.toast.show({ type: 'success', message: `风格已切换到${this.styleManager.getStyleName(styleId)}` });
          this.closeStylePanel();
        }
      });
    });

    document.getElementById('closeStylePanel')?.addEventListener('click', () => {
      this.closeStylePanel();
    });
  }

  private closeStylePanel(): void {
    if (this.stylePanel) {
      this.stylePanel.remove();
      this.stylePanel = null;
    }
  }

  private toggleDynamic(): void {
    const btn = document.getElementById('btnDynamic');
    btn?.classList.toggle('active');
    const isActive = btn?.classList.contains('active');

    if (isActive) {
      btn!.style.background = 'rgba(100, 200, 255, 0.3)';
      btn!.style.border = '1px solid rgba(100, 200, 255, 0.5)';
      this.toast.show({ type: 'info', message: '动画已暂停' });
    } else {
      btn!.style.background = 'rgba(255, 255, 255, 0.1)';
      btn!.style.border = '1px solid rgba(255, 255, 255, 0.2)';
      this.toast.show({ type: 'info', message: '动画已播放' });
    }

    window.dispatchEvent(new CustomEvent('togglePause'));
  }

  private toggleAudio(): void {
    const btn = document.getElementById('btnAudio');
    btn?.classList.toggle('active');
    const isActive = btn?.classList.contains('active');

    if (isActive) {
      btn!.style.background = 'rgba(100, 200, 255, 0.3)';
      btn!.style.border = '1px solid rgba(100, 200, 255, 0.5)';
      this.toast.show({ type: 'success', message: '音频响应已开启' });
    } else {
      btn!.style.background = 'rgba(255, 255, 255, 0.1)';
      btn!.style.border = '1px solid rgba(255, 255, 255, 0.2)';
      this.toast.show({ type: 'info', message: '音频响应已关闭' });
    }
  }

  private toggleMouseInteraction(): void {
    const btn = document.getElementById('btnMouseToggle');
    const newState = !this.state.mouseInteraction;

    this.updateState({ mouseInteraction: newState });

    if (newState) {
      btn!.style.background = 'rgba(76, 175, 80, 0.3)';
      btn!.style.border = '1px solid rgba(76, 175, 80, 0.5)';
      btn!.title = '鼠标交互: 开启';
      btn!.textContent = '🖱️';
      this.toast.show({ type: 'success', message: '鼠标交互已开启' });
    } else {
      btn!.style.background = 'rgba(150, 150, 150, 0.3)';
      btn!.style.border = '1px solid rgba(150, 150, 150, 0.5)';
      btn!.title = '鼠标交互: 关闭';
      btn!.textContent = '🚫';
      this.toast.show({ type: 'info', message: '鼠标交互已关闭' });
    }

    window.dispatchEvent(new CustomEvent('toggleMouseInteraction', {
      detail: newState
    }));
  }

  private toggleHandTracking(): void {
    const btn = document.getElementById('btnHandTracking');
    btn?.classList.toggle('active');
    const isActive = btn?.classList.contains('active');

    if (isActive) {
      btn!.style.background = 'rgba(100, 200, 255, 0.3)';
      btn!.style.border = '1px solid rgba(100, 200, 255, 0.5)';
    } else {
      btn!.style.background = 'rgba(255, 255, 255, 0.1)';
      btn!.style.border = '1px solid rgba(255, 255, 255, 0.2)';
    }

    // 触发主应用的手势追踪切换
    window.dispatchEvent(new CustomEvent('toggleHandTracking'));
  }

  private showSettingsPanel(): void {
    if (this.settingsPanel) {
      this.settingsPanel.remove();
      this.settingsPanel = null;
      return;
    }

    this.closeAllPanels();

    this.settingsPanel = document.createElement('div');
    this.settingsPanel.className = 'settings-panel';
    this.settingsPanel.style.cssText = `
      position: absolute;
      top: 70px;
      right: 20px;
      background: rgba(20, 20, 30, 0.95);
      border-radius: 12px;
      padding: 20px;
      width: 280px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
      z-index: 100;
    `;

    this.settingsPanel.innerHTML = `
      <div style="font-size: 18px; font-weight: 600; margin-bottom: 16px;">设置</div>

      <div style="margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
          <span style="font-size: 14px;">粒子数量</span>
          <span id="particleCountValue" style="font-size: 14px; font-family: monospace;">30,000</span>
        </div>
        <input type="range" id="particleCountSlider" min="10000" max="50000" step="1000" value="30000"
          style="width: 100%; height: 4px; -webkit-appearance: none; background: rgba(255,255,255,0.2); border-radius: 2px; outline: none;">
      </div>

      <div style="margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
          <span style="font-size: 14px;">交互力度</span>
          <span id="interactionForceValue" style="font-size: 14px; font-family: monospace;">50</span>
        </div>
        <input type="range" id="interactionForceSlider" min="10" max="100" step="5" value="50"
          style="width: 100%; height: 4px; -webkit-appearance: none; background: rgba(255,255,255,0.2); border-radius: 2px; outline: none;">
      </div>

      <div style="margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
          <span style="font-size: 14px;">旋转速度</span>
          <span id="rotationSpeedValue" style="font-size: 14px; font-family: monospace;">0.5</span>
        </div>
        <input type="range" id="rotationSpeedSlider" min="0" max="2" step="0.1" value="0.5"
          style="width: 100%; height: 4px; -webkit-appearance: none; background: rgba(255,255,255,0.2); border-radius: 2px; outline: none;">
      </div>

      <hr style="border: none; border-top: 1px solid rgba(255,255,255,0.1); margin: 16px 0;">

      <div style="margin-bottom: 12px;">
        <label style="display: flex; align-items: center; gap: 8px; font-size: 14px; cursor: pointer;">
          <input type="checkbox" id="autoRotateCheckbox" checked style="accent-color: #2196f3;">
          自动旋转
        </label>
      </div>

      <button id="closeSettings" style="
        width: 100%;
        padding: 10px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 6px;
        color: white;
        cursor: pointer;
        font-size: 14px;
        margin-top: 8px;
      ">关闭</button>
    `;

    this.container.appendChild(this.settingsPanel);

    // 绑定滑块事件
    this.bindSliderEvents();

    document.getElementById('closeSettings')?.addEventListener('click', () => {
      this.closeSettingsPanel();
    });
  }

  private bindSliderEvents(): void {
    const particleCountSlider = document.getElementById('particleCountSlider') as HTMLInputElement;
    const particleCountValue = document.getElementById('particleCountValue');

    particleCountSlider?.addEventListener('input', (e) => {
      const value = parseInt((e.target as HTMLInputElement).value);
      particleCountValue!.textContent = value.toLocaleString();
      this.updateState({ particleCount: value });
    });

    const interactionForceSlider = document.getElementById('interactionForceSlider') as HTMLInputElement;
    const interactionForceValue = document.getElementById('interactionForceValue');

    interactionForceSlider?.addEventListener('input', (e) => {
      const value = parseInt((e.target as HTMLInputElement).value);
      interactionForceValue!.textContent = value.toString();
      this.updateState({ interactionForce: value });
    });

    const rotationSpeedSlider = document.getElementById('rotationSpeedSlider') as HTMLInputElement;
    const rotationSpeedValue = document.getElementById('rotationSpeedValue');

    rotationSpeedSlider?.addEventListener('input', (e) => {
      const value = parseFloat((e.target as HTMLInputElement).value);
      rotationSpeedValue!.textContent = value.toFixed(1);
      this.updateState({ autoRotateSpeed: value });
    });

    const autoRotateCheckbox = document.getElementById('autoRotateCheckbox') as HTMLInputElement;
    autoRotateCheckbox?.addEventListener('change', (e) => {
      const checked = (e.target as HTMLInputElement).checked;
      this.updateState({ autoRotate: checked });
    });
  }

  private closeSettingsPanel(): void {
    if (this.settingsPanel) {
      this.settingsPanel.remove();
      this.settingsPanel = null;
    }
  }

  private showHelpPanel(): void {
    if (this.helpPanel) {
      this.helpPanel.remove();
      this.helpPanel = null;
      return;
    }

    this.closeAllPanels();

    this.helpPanel = document.createElement('div');
    this.helpPanel.className = 'help-panel';
    this.helpPanel.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(20, 20, 30, 0.95);
      border-radius: 12px;
      padding: 24px;
      width: 320px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
      z-index: 100;
    `;

    this.helpPanel.innerHTML = `
      <div style="font-size: 18px; font-weight: 600; margin-bottom: 16px;">使用帮助</div>

      <div style="margin-bottom: 16px;">
        <div style="font-size: 14px; font-weight: 600; margin-bottom: 8px;">🖱️ 鼠标操作</div>
        <ul style="font-size: 13px; color: #ccc; padding-left: 20px; line-height: 1.8;">
          <li>左键拖拽: 旋转场景</li>
          <li>右键拖拽: 平移视角</li>
          <li>滚轮: 缩放</li>
          <li>左键点击: 与粒子交互</li>
        </ul>
      </div>

      <div style="margin-bottom: 16px;">
        <div style="font-size: 14px; font-weight: 600; margin-bottom: 8px;">📱 触摸操作</div>
        <ul style="font-size: 13px; color: #ccc; padding-left: 20px; line-height: 1.8;">
          <li>单指拖拽: 旋转场景</li>
          <li>双指捏合: 缩放</li>
          <li>触摸: 与粒子交互</li>
        </ul>
      </div>

      <div style="margin-bottom: 16px;">
        <div style="font-size: 14px; font-weight: 600; margin-bottom: 8px;">⌨️ 键盘快捷键</div>
        <ul style="font-size: 13px; color: #ccc; padding-left: 20px; line-height: 1.8;">
          <li>Space: 暂停/播放</li>
          <li>R: 重置相机</li>
          <li>F: 全屏切换</li>
          <li>1-6: 切换风格</li>
        </ul>
      </div>

      <hr style="border: none; border-top: 1px solid rgba(255,255,255,0.1); margin: 16px 0;">

      <div style="font-size: 12px; color: #888; text-align: center;">
        粒子幻境 v1.0<br>
        创作者: 奇点回响
      </div>

      <button id="closeHelp" style="
        width: 100%;
        padding: 10px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 6px;
        color: white;
        cursor: pointer;
        font-size: 14px;
        margin-top: 16px;
      ">关闭</button>
    `;

    this.container.appendChild(this.helpPanel);

    document.getElementById('closeHelp')?.addEventListener('click', () => {
      this.closeHelpPanel();
    });
  }

  private closeHelpPanel(): void {
    if (this.helpPanel) {
      this.helpPanel.remove();
      this.helpPanel = null;
    }
  }

  private closeAllPanels(): void {
    this.closeStylePanel();
    this.closeSettingsPanel();
    this.closeHelpPanel();
  }

  private toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      this.toast.show({ type: 'info', message: '已进入全屏模式' });
    } else {
      document.exitFullscreen();
      this.toast.show({ type: 'info', message: '已退出全屏模式' });
    }
  }

  private updateState(partial: Partial<AppState>): void {
    this.state = { ...this.state, ...partial };
    if (this.onStateChange) {
      this.onStateChange(partial);
    }
  }

  updateFPS(fps: number): void {
    const fpsElement = document.getElementById('fps');
    if (fpsElement) {
      fpsElement.textContent = fps.toString();
    }
  }

  setOnStateChange(callback: (state: Partial<AppState>) => void): void {
    this.onStateChange = callback;
  }

  getState(): AppState {
    return { ...this.state };
  }

  showToast(options: { type: 'success' | 'error' | 'info' | 'warning'; message: string }): void {
    this.toast.show(options);
  }

  dispose(): void {
    this.closeAllPanels();
    this.toast.dispose();
  }
}
