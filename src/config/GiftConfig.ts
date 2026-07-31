export interface GiftConfig {
  recipient: string;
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
  hintDuration: number;
  title: string;
}

export interface GiftModeConfig {
  enabled: boolean;
  controlsQueryParam: string;
}

export const giftConfig: GiftConfig = {
  recipient: '特别的你',
  sender: '送你星光的人',
  date: '',
  pageTitle: '送给特别的你 - 光年之外',
  openingLine: '今晚，想把光年之外的一束星光送给你',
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
    maxTriggers: 4,
    messages: [
      '愿新一岁的你，继续被世界温柔以待',
      '愿所有奔赴，都能遇见属于你的光',
      '愿你抬头有星，低头有路，身边有爱',
      '谢谢你来到这个世界，也来到我的星空',
    ],
  },
  finale: {
    enabled: true,
    triggerAfter: 3,
    delayAfterWish: 1500,
    gatherDuration: 4.2,
    scatterDuration: 2.4,
    sampleStep: 5,
    maxParticles: 1800,
    veilOpacity: 0.26,
    quietRotateSpeed: 0.06,
    interactionHint: '轻触星空，再接住一颗祝福',
    hintDuration: 3600,
    title: '生日快乐',
  },
  giftMode: {
    enabled: true,
    controlsQueryParam: 'controls',
  },
};
