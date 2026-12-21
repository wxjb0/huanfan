export interface GiftConfig {
  recipient: string;
  introRecipient: string;
  sender: string;
  date: string;
  pageTitle: string;
  openingLine: string;
  wishLine: string;
  duration: number;
  meteor: MeteorConfig;
  interactiveMeteor: InteractiveMeteorConfig;
  finale: FinaleConfig;
  giftMode: GiftModeConfig;
}

export interface MeteorVisualConfig {
  duration: number;
  trailDensity: number;
  trailLifetime: number;
}

export interface MeteorConfig extends MeteorVisualConfig {
  enabled: boolean;
  delay: number;
}

export interface InteractiveMeteorConfig extends MeteorVisualConfig {
  enabled: boolean;
  cooldown: number;
  messageDelay: number;
  messageDuration: number;
  maxTriggers: number;
  messages: string[];
}

export interface FinaleConfig {
  enabled: boolean;
  triggerAfter: number;
  delayAfterWish: number;
  gatherDuration: number;
  scatterDuration: number;
  sampleStep: number;
  maxParticles: number;
  veilOpacity: number;
  quietRotateSpeed: number;
  interactionHint: string;
  title: string;
  letter: string[];
}

export interface GiftModeConfig {
  enabled: boolean;
  controlsQueryParam: string;
}

export const giftConfig: GiftConfig = {
  recipient: '太阳雨',
  introRecipient: '特别的你',
  sender: '送你星光的人',
  date: '',
  pageTitle: '送给特别的你 - 光年之外',
  openingLine: '今晚，想把光年之外的星光\n送给你',
  wishLine: '愿你新的一岁，永远有光奔你而来',
  duration: 6500,
  meteor: {
    enabled: true,
    delay: 800,
    duration: 2.9,
    trailDensity: 82,
    trailLifetime: 1.05,
  },
  interactiveMeteor: {
    enabled: true,
    cooldown: 6000,
    duration: 2.25,
    trailDensity: 64,
    trailLifetime: 0.88,
    messageDelay: 1650,
    messageDuration: 4400,
    maxTriggers: 3,
    messages: [
      '愿新一岁的你，继续被世界温柔以待',
      '愿所有奔赴，都能遇见属于你的光',
      '谢谢你来到这个世界，也来到我的星空',
    ],
  },
  finale: {
    enabled: true,
    triggerAfter: 3,
    delayAfterWish: 1500,
    gatherDuration: 4.2,
    scatterDuration: 2.4,
    sampleStep: 3,
    maxParticles: 3200,
    veilOpacity: 0.91,
    quietRotateSpeed: 0.06,
    interactionHint: '轻点接星，从亮星划出星迹',
    title: '生日快乐',
    letter: [
      '写到这里，我又念了一遍我们才懂的那个称呼。外面明明是夜晚，我却想到了晴天里落下的雨。',
      '刚才那三颗星，我只替你选好了出发的地方。它们会落在哪里，直到你伸手的那一刻，我才知道。',
      '新的一岁，愿你有许多可以慢慢度过的下午，也有想起来就忍不住笑出声的小事。',
      '下次碰到太阳雨，我想和你一起看。',
    ],
  },
  giftMode: {
    enabled: true,
    controlsQueryParam: 'controls',
  },
};
