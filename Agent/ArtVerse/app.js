// ==================== Config ====================
const API_BASE = 'https://open.bigmodel.cn/api/paas/v4';

function getConfig() {
  return {
    apiKey: localStorage.getItem('artverse_api_key') || '',
    model: localStorage.getItem('artverse_model') || 'cogview-4',
  };
}

// ==================== State ====================
const state = {
  selectedSize: '1024x1024',
  selectedStyle: 'general',
  isGenerating: false,
  isOptimizing: false,
  history: JSON.parse(localStorage.getItem('artverse_history') || '[]'),
};

// ==================== DOM Elements ====================
const promptInput = document.getElementById('prompt-input');
const charCount = document.getElementById('char-count');
const optimizeBtn = document.getElementById('optimize-btn');
const generateBtn = document.getElementById('generate-btn');
const sizeOptions = document.getElementById('size-options');
const styleOptions = document.getElementById('style-options');
const imageDisplay = document.getElementById('image-display');
const loadingState = document.getElementById('loading-state');
const loadingHint = document.getElementById('loading-hint');
const resultState = document.getElementById('result-state');
const emptyState = document.getElementById('empty-state');
const generatedImage = document.getElementById('generated-image');
const promptDisplay = document.getElementById('prompt-display');
const downloadBtn = document.getElementById('download-btn');
const historyList = document.getElementById('history-list');
const emptyHistory = document.getElementById('empty-history');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const sidebarToggle = document.getElementById('sidebar-toggle');
const sidebar = document.getElementById('sidebar');
const settingsBtn = document.getElementById('settings-btn');
const settingsModal = document.getElementById('settings-modal');
const settingsOverlay = document.getElementById('settings-overlay');
const settingsClose = document.getElementById('settings-close');
const apiKeyInput = document.getElementById('api-key-input');
const modelSelect = document.getElementById('model-select');
const saveSettingsBtn = document.getElementById('save-settings-btn');
const lightbox = document.getElementById('lightbox');
const lightboxOverlay = document.getElementById('lightbox-overlay');
const lightboxClose = document.getElementById('lightbox-close');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxPrompt = document.getElementById('lightbox-prompt');
const lightboxDownload = document.getElementById('lightbox-download');
const sidebarOverlay = document.getElementById('sidebar-overlay');

// ==================== Init ====================
const savedConfig = getConfig();
apiKeyInput.value = savedConfig.apiKey;
modelSelect.value = savedConfig.model;

// Auto-save API key if provided via init
if (!savedConfig.apiKey) {
  const defaultKey = '899faeb0bab04b9e8af56d61d418e465.0JjiFxoLMat5diJF';
  localStorage.setItem('artverse_api_key', defaultKey);
}
renderHistory();

// ==================== Settings Modal ====================
settingsBtn.addEventListener('click', () => {
  const cfg = getConfig();
  apiKeyInput.value = cfg.apiKey;
  modelSelect.value = cfg.model;
  settingsModal.classList.remove('hidden');
});

settingsClose.addEventListener('click', () => settingsModal.classList.add('hidden'));
settingsOverlay.addEventListener('click', () => settingsModal.classList.add('hidden'));

saveSettingsBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  const model = modelSelect.value;
  if (!key) {
    showToast('请输入 API Key', 'warning');
    return;
  }
  localStorage.setItem('artverse_api_key', key);
  localStorage.setItem('artverse_model', model);
  settingsModal.classList.add('hidden');
  showToast('设置已保存', 'success');
});

// ==================== Event Listeners ====================

// Prompt input
promptInput.addEventListener('input', () => {
  const len = promptInput.value.length;
  charCount.textContent = `${len} / 500`;
  if (len > 500) {
    promptInput.value = promptInput.value.slice(0, 500);
    charCount.textContent = '500 / 500';
  }
});

// Size selection
sizeOptions.addEventListener('click', (e) => {
  const seg = e.target.closest('.segmented-item');
  if (!seg) return;
  sizeOptions.querySelectorAll('.segmented-item').forEach(c => c.classList.remove('active'));
  seg.classList.add('active');
  state.selectedSize = seg.dataset.size;
});

// Style selection
styleOptions.addEventListener('click', (e) => {
  const seg = e.target.closest('.segmented-item');
  if (!seg) return;
  styleOptions.querySelectorAll('.segmented-item').forEach(c => c.classList.remove('active'));
  seg.classList.add('active');
  state.selectedStyle = seg.dataset.style;
});

// Optimize prompt
optimizeBtn.addEventListener('click', async () => {
  const prompt = promptInput.value.trim();
  if (!prompt) {
    showToast('请先输入图片描述', 'warning');
    return;
  }
  if (state.isOptimizing) return;

  state.isOptimizing = true;
  setOptimizeLoading(true);

  // Show step-by-step feedback
  const steps = [
    { text: '分析主体描述...', delay: 600 },
    { text: '补充风格与光线...', delay: 800 },
    { text: '添加色彩与构图...', delay: 700 },
    { text: '生成优化提示词...', delay: 500 },
  ];
  let stepIdx = 0;
  const originalPlaceholder = promptInput.placeholder;
  const stepTimer = setInterval(() => {
    if (stepIdx < steps.length) {
      promptInput.placeholder = steps[stepIdx].text;
      stepIdx++;
    }
  }, 700);

  try {
    const { apiKey } = getConfig();
    let optimized;

    if (!apiKey) {
      optimized = enhancePromptLocal(prompt);
      // Simulate delay for local mode
      await new Promise(r => setTimeout(r, 1800));
      showToast('提示词已优化（本地模式，配置 API Key 获取 AI 优化）', 'info');
    } else {
      optimized = await optimizePromptAPI(prompt, apiKey);
      showToast('提示词已优化', 'success');
    }

    // Animate text fill
    promptInput.value = '';
    promptInput.dispatchEvent(new Event('input'));
    await animateTextFill(promptInput, optimized);

  } catch (err) {
    const msg = parseApiError(err);
    showToast(`优化失败: ${msg}`, 'error');
  } finally {
    clearInterval(stepTimer);
    promptInput.placeholder = originalPlaceholder;
    state.isOptimizing = false;
    setOptimizeLoading(false);
  }
});

// Generate image
generateBtn.addEventListener('click', async () => {
  const prompt = promptInput.value.trim();
  if (!prompt) {
    showToast('请输入图片描述', 'warning');
    return;
  }

  const { apiKey, model } = getConfig();
  if (!apiKey) {
    showToast('请先在设置中配置 API Key', 'warning');
    settingsModal.classList.remove('hidden');
    return;
  }

  if (state.isGenerating) return;

  state.isGenerating = true;
  emptyState.classList.add('hidden');
  imageDisplay.classList.remove('hidden');
  loadingState.classList.remove('hidden');
  resultState.classList.add('hidden');
  setGenerateLoading(true);

  const loadingMessages = [
    'AI 正在理解你的描述...',
    '正在构思画面构图...',
    '正在渲染图像细节...',
    '即将完成，请稍候...',
  ];
  let msgIdx = 0;
  loadingHint.textContent = loadingMessages[0];
  const msgTimer = setInterval(() => {
    msgIdx = (msgIdx + 1) % loadingMessages.length;
    loadingHint.textContent = loadingMessages[msgIdx];
  }, 4000);

  try {
    const imageUrl = await generateImageAPI(prompt, apiKey, model);

    generatedImage.src = imageUrl;
    promptDisplay.textContent = `「${prompt}」· ${state.selectedSize} · ${getStyleLabel(state.selectedStyle)}`;
    loadingState.classList.add('hidden');
    resultState.classList.remove('hidden');
    resultState.classList.add('fade-in');

    // Save to history
    const record = {
      id: Date.now(),
      prompt,
      size: state.selectedSize,
      style: state.selectedStyle,
      model,
      imageUrl,
      createdAt: new Date().toLocaleString('zh-CN'),
    };
    state.history.unshift(record);
    if (state.history.length > 50) state.history.pop();
    localStorage.setItem('artverse_history', JSON.stringify(state.history));
    renderHistory();

    showToast('图片生成完成', 'success');
  } catch (err) {
    const msg = parseApiError(err);
    showToast(`生成失败: ${msg}`, 'error');
    loadingState.classList.add('hidden');
    imageDisplay.classList.add('hidden');
    emptyState.classList.remove('hidden');
  } finally {
    clearInterval(msgTimer);
    state.isGenerating = false;
    setGenerateLoading(false);
  }
});

// Download
downloadBtn.addEventListener('click', () => {
  const url = generatedImage.src;
  if (!url) return;
  downloadImage(url);
});

// Lightbox
lightboxOverlay.addEventListener('click', closeLightbox);
lightboxClose.addEventListener('click', closeLightbox);
lightboxDownload.addEventListener('click', () => {
  if (lightboxImg.src) downloadImage(lightboxImg.src);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !lightbox.classList.contains('hidden')) closeLightbox();
});

// Clear history
clearHistoryBtn.addEventListener('click', () => {
  if (state.history.length === 0) return;
  state.history = [];
  localStorage.removeItem('artverse_history');
  renderHistory();
  showToast('历史已清空', 'info');
});

// Sidebar toggle (mobile)
sidebarToggle.addEventListener('click', () => {
  sidebar.classList.toggle('sidebar-open');
  sidebarOverlay.classList.toggle('sidebar-open');
});
sidebarOverlay.addEventListener('click', () => {
  sidebar.classList.remove('sidebar-open');
  sidebarOverlay.classList.remove('sidebar-open');
});

// ==================== API Calls ====================

/**
 * Call Zhipu AI image generation API (CogView)
 * POST /images/generations
 */
async function generateImageAPI(prompt, apiKey, model) {
  const sizeMap = {
    '1024x1024': '1024x1024',
    '1440x720': '1440x720',
    '720x1440': '720x1440',
  };

  const body = {
    model: model || 'cogview-4',
    prompt,
    size: sizeMap[state.selectedSize] || '1024x1024',
    n: 1,
  };

  // Only add style if not 'general' (default)
  if (state.selectedStyle !== 'general') {
    body.style = state.selectedStyle;
  }

  const resp = await fetch(`${API_BASE}/images/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const errBody = await resp.json().catch(() => ({}));
    throw { status: resp.status, ...errBody };
  }

  const data = await resp.json();
  if (!data.data || data.data.length === 0) {
    throw { error: { message: 'API 未返回图片数据' } };
  }

  return data.data[0].url;
}

/**
 * Call Zhipu AI GLM to optimize prompt
 * Uses chat completions endpoint with structured prompt engineering
 */
async function optimizePromptAPI(prompt, apiKey) {
  const systemPrompt = `你是一个专业的 AI 图片生成提示词工程师。你的任务是将用户简短的图片描述扩展为一段高质量的、结构化的图片生成提示词。

## 输出要求
1. 输出语言：英文（AI 图片生成模型对英文提示词效果最佳）
2. 只输出优化后的提示词，不要输出任何解释、标题或多余文字
3. 保留用户原始描述的核心内容和意图
4. 提示词长度控制在 80-200 个英文单词

## 提示词必须包含以下维度的描述

### 1. 主体 (Subject)
- 明确描述画面的核心对象/人物/场景
- 添加细节：表情、姿态、服饰、材质等
- 如果是动物/人物，描述动作和情绪

### 2. 风格 (Style)
- 指定艺术风格：写实摄影 / 油画 / 水彩 / 动漫 / 3D渲染 / 概念艺术 / 像素风 等
- 指定画质：8K resolution, ultra-detailed, masterpiece, best quality 等

### 3. 光线 (Lighting)
- 描述光照类型：自然光 / 逆光 / 侧光 / 霓虹灯光 / 黄金时刻 / 月光 等
- 描述光影氛围：柔和 / 戏剧性 / 梦幻 / 温暖 / 冷调 等

### 4. 色彩 (Color)
- 描述色调：暖色调 / 冷色调 / 低饱和 / 高对比 / 莫兰迪色 等
- 描述具体色彩搭配

### 5. 构图 (Composition)
- 描述镜头：特写 / 远景 / 俯瞰 / 仰视 / 广角 / 微距 等
- 描述景深：浅景深虚化背景 / 全景深清晰 等
- 描述画面布局：居中构图 / 三分法 / 对称构图 等

### 6. 环境与氛围 (Environment & Mood)
- 描述背景环境：室内/室外、具体场景
- 描述整体氛围：宁静 / 神秘 / 史诗 / 浪漫 / 赛博朋克 等

## 输出格式
将以上维度自然融合为一段流畅的英文描述，用逗号分隔不同元素，最后用句号结尾。不要使用编号或分段。

## 示例
用户输入：一只猫在看月亮
输出：A majestic fluffy white cat sitting on a rooftop at night, gazing up at a large luminous full moon, anime art style with soft cel-shading, cinematic lighting with moonlight casting silver highlights on the cat's fur, cool blue and purple color palette with warm golden accents, medium shot from a low angle with shallow depth of field, dreamy and serene atmosphere with twinkling stars scattered across the deep indigo sky, 8K resolution, ultra-detailed masterpiece quality.`;

  const resp = await fetch(`${API_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'glm-4-flash',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      temperature: 0.8,
      max_tokens: 600,
    }),
  });

  if (!resp.ok) {
    const errBody = await resp.json().catch(() => ({}));
    throw { status: resp.status, ...errBody };
  }

  const data = await resp.json();
  let result = data.choices[0].message.content.trim();
  // Strip surrounding quotes if present
  if ((result.startsWith('"') && result.endsWith('"')) || (result.startsWith("'") && result.endsWith("'"))) {
    result = result.slice(1, -1);
  }
  return result;
}

// ==================== Helpers ====================

function getStyleLabel(style) {
  const labels = {
    general: '通用风格',
    '3d': '3D 风格',
    anime: '动漫风格',
    oil_painting: '油画风格',
    watercolor: '水彩风格',
    sketch: '素描风格',
  };
  return labels[style] || style;
}

function enhancePromptLocal(prompt) {
  // Structured local enhancement when no API key is available
  const styles = [
    'professional photography style, masterpiece, best quality',
    'digital art concept style, ultra-detailed, 8K resolution',
    'cinematic film still, dramatic composition, high dynamic range',
  ];
  const lightings = [
    'soft natural lighting with warm golden hour glow',
    'dramatic rim lighting with volumetric light rays',
    'ethereal moonlight with cool blue ambient fill',
    'studio lighting with controlled highlights and shadows',
  ];
  const colors = [
    'vibrant color palette with rich saturation and harmonious tones',
    'muted pastel tones with subtle warm accents',
    'high contrast color grading with deep shadows and bright highlights',
  ];
  const compositions = [
    'centered composition with shallow depth of field, bokeh background',
    'wide-angle establishing shot with deep focus, expansive view',
    'close-up detail shot with macro perspective, intimate framing',
  ];

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  return `${prompt}, ${pick(styles)}, ${pick(lightings)}, ${pick(colors)}, ${pick(compositions)}`;
}

/**
 * Animate text filling into a textarea character by character
 */
async function animateTextFill(textarea, text, speed = 18) {
  for (let i = 0; i <= text.length; i++) {
    textarea.value = text.slice(0, i);
    textarea.dispatchEvent(new Event('input'));
    if (i < text.length) {
      await new Promise(r => setTimeout(r, speed));
    }
  }
}

function parseApiError(err) {
  if (typeof err === 'string') return err;
  if (err?.error?.message) {
    const msg = err.error.message;
    if (msg.includes('limit') || msg.includes('rate')) return '请求过于频繁，请稍后再试';
    if (msg.includes('auth') || msg.includes('token') || msg.includes('key')) return 'API Key 无效，请检查设置';
    if (msg.includes('insufficient')) return '账户余额不足，请充值';
    return msg;
  }
  if (err?.status === 401) return 'API Key 无效，请在设置中检查';
  if (err?.status === 429) return '请求过于频繁，请稍后再试';
  if (err?.status === 402) return '账户余额不足，请前往 open.bigmodel.cn 充值';
  if (err?.status >= 500) return '智谱 AI 服务暂时不可用，请稍后重试';
  if (err instanceof TypeError && err.message.includes('fetch')) return '网络连接失败，请检查网络';
  return '未知错误，请重试';
}

function setOptimizeLoading(loading) {
  optimizeBtn.disabled = loading;
  if (loading) {
    optimizeBtn.innerHTML = `
      <div class="spinner" style="width:14px;height:14px;border-width:2px;"></div>
      优化中...
    `;
  } else {
    optimizeBtn.innerHTML = `
      <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
        <path d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z"/>
      </svg>
      优化提示词
    `;
  }
}

function setGenerateLoading(loading) {
  generateBtn.disabled = loading;
  if (loading) {
    generateBtn.innerHTML = `
      <div class="spinner" style="width:18px;height:18px;border-width:2px;"></div>
      <span>生成中...</span>
    `;
  } else {
    generateBtn.innerHTML = `
      <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
        <path d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z"/>
      </svg>
      <span>生成图片</span>
    `;
  }
}

function renderHistory() {
  if (state.history.length === 0) {
    emptyHistory.classList.remove('hidden');
    historyList.querySelectorAll('.history-item').forEach(el => el.remove());
    return;
  }

  emptyHistory.classList.add('hidden');
  historyList.querySelectorAll('.history-item').forEach(el => el.remove());

  state.history.forEach((record) => {
    const el = document.createElement('div');
    el.className = 'history-item relative p-2.5 cursor-pointer group/item';
    el.innerHTML = `
      <button class="history-delete absolute top-2 right-2 z-10 p-1 rounded-md bg-black/50 hover:bg-apple-red/80 transition-colors" data-id="${record.id}" title="删除">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
          <path d="M6 18L18 6M6 6l12 12"/>
        </svg>
      </button>
      <img src="${record.imageUrl}" class="w-full h-28 object-cover rounded-lg mb-2" alt="" loading="lazy">
      <p class="text-[12px] text-apple-secondary line-clamp-2 mb-1">${escapeHtml(record.prompt)}</p>
      <div class="flex items-center justify-between">
        <span class="text-[11px] text-apple-tertiary">${record.size} · ${getStyleLabel(record.style)}</span>
        <span class="text-[11px] text-apple-tertiary">${record.createdAt}</span>
      </div>
    `;

    // Delete button
    el.querySelector('.history-delete').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteHistory(record.id);
    });

    // Click to view full image in lightbox
    el.addEventListener('click', () => {
      openLightbox(record);
    });

    historyList.appendChild(el);
  });
}

function deleteHistory(id) {
  state.history = state.history.filter(r => r.id !== id);
  localStorage.setItem('artverse_history', JSON.stringify(state.history));
  renderHistory();
  showToast('已删除', 'info');
}

function openLightbox(record) {
  lightboxImg.src = record.imageUrl;
  lightboxPrompt.textContent = `「${record.prompt}」· ${record.size} · ${getStyleLabel(record.style)}`;
  lightbox.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  lightbox.classList.add('hidden');
  document.body.style.overflow = '';
}

function downloadImage(url) {
  const filename = `ai-image-${Date.now()}.png`;
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.target = '_blank';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast(`已开始下载 ${filename}`, 'success');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');

  const colors = {
    success: 'bg-apple-green/15 text-apple-green',
    error: 'bg-apple-red/15 text-apple-red',
    warning: 'bg-apple-orange/15 text-apple-orange',
    info: 'bg-apple-blue/15 text-apple-blue',
  };

  const icons = {
    success: '<path d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>',
    error: '<path d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"/>',
    warning: '<path d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/>',
    info: '<path d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"/>',
  };

  toast.className = `toast flex items-center gap-2.5 px-4 py-3 text-[13px] ${colors[type]}`;
  toast.innerHTML = `
    <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
      ${icons[type]}
    </svg>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
