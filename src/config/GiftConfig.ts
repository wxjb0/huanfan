export type MeteorIntensity = 'gentle' | 'bright' | 'radiant';

export interface MeteorMoment {
  delay: number;
  message: string;
  intensity: MeteorIntensity;
}

export interface FinaleConfig {
  letter: string;
  signOff: string;
  replayLabel: string;
}

export interface AudioConfig {
  enabledByDefault: boolean;
  ambientVolume: number;
  meteorVolume: number;
}

export interface GiftConfig {
  recipientName: string;
  senderName: string;
  birthdayTitle: string;
  openingLine: string;
  openingHint: string;
  waitingLine: string;
  responseLine: string;
  meteors: MeteorMoment[];
  clickMeteorPool: string[];
  finale: FinaleConfig;
  audio: AudioConfig;
}

// 生日礼物的核心不是粒子参数，而是这份按时间展开的星空情书。
// 收到真实名字、回忆和署名后，优先只改这里即可重新生成一场流星雨。
export const giftConfig: GiftConfig = {
  recipientName: '亲爱的你',
  senderName: '一个很在意你的人',
  birthdayTitle: '生日快乐',
  openingLine: '今晚有一场只为你落下的流星雨',
  openingHint: '轻触星点，打开这封写在夜空里的信',
  waitingLine: '先别急着许愿，让第一颗星替我抵达。',
  responseLine: '轻触夜空，我会为你再落下一颗。',
  meteors: [
    {
      delay: 4,
      message: '第一颗流星，替我把今天的祝福送到你身边。',
      intensity: 'gentle',
    },
    {
      delay: 10,
      message: '愿你被喜欢的事填满，也被温柔的人认真对待。',
      intensity: 'bright',
    },
    {
      delay: 17,
      message: '你走过的每一段路，都值得被星光记住。',
      intensity: 'gentle',
    },
    {
      delay: 24,
      message: '新的一岁，愿你自由、坚定，也一直保有期待。',
      intensity: 'bright',
    },
    {
      delay: 32,
      message: '如果愿望真的会发光，那你本身就是最亮的那一颗。',
      intensity: 'radiant',
    },
    {
      delay: 41,
      message: '这一场流星雨只为你而来，生日快乐。',
      intensity: 'radiant',
    },
  ],
  clickMeteorPool: [
    '这一颗，是你亲手为自己召来的光。',
    '愿你想去的地方，都有星星替你照路。',
    '谢谢你出现在我的星空里。',
    '把这一刻收好，明年也要闪闪发光。',
  ],
  finale: {
    letter: '亲爱的你，愿你往后的每一个生日，都有人记得你的珍贵。愿你抬头时看见星光，低头时拥有勇气，也愿所有温柔的愿望，都在属于你的时间里慢慢实现。',
    signOff: '—— 一个很在意你的人，写在今晚的星空下',
    replayLabel: '再看一次这场流星雨',
  },
  audio: {
    enabledByDefault: true,
    ambientVolume: 0.08,
    meteorVolume: 0.12,
  },
};
