# 太阳雨 · 光年之外

「太阳雨」是一份在浏览器里打开的生日礼物。银河中有三颗带着祝福的流星。每接住一颗，星空就留下一点暖光。最后，三点光沿着你留下的星迹汇聚，写出「太阳雨」，再浮现「生日快乐」和署名。

项目基于《光年之外》的粒子星空，使用 Three.js、TypeScript 和 Vite。

## 玩法

1. 看完开场和第一颗自动划过的流星，等星空里的亮星出现。
2. 轻点夜空或亮星接住一颗祝福。也可以从亮星上拖出星尾，慢划会留下较宽的星尘，快划会拉出细尾，停住时光粒向指尖聚拢。松手时留下一颗暖星，从空白处拖动仍可旋转银河。
3. 等当前祝福读完，再接下一颗。三颗星集齐后，页面会停留在生日终章。等署名下方出现「回到开头」，点击即可从开场重看。

桌面端还可以按 **Enter** 或**空格**接星。

## 本地运行

使用 Node.js 20.19+（20.x）或 22.12+。在已整理的本地 `huanfan` 仓库根目录切换到生日礼物分支，安装依赖并启动开发服务。

```bash
git switch birthday
npm ci
npm run dev -- --port 5179
```

打开 [本地礼物页](http://localhost:5179/) 开始体验。调试粒子效果时，可以打开 [带控制面板的预览](http://localhost:5179/?controls=1)。如果端口被占用，以 Vite 在终端显示的地址为准。

需要检查生产版本时，先构建，再启动预览服务。构建产物位于 `dist/`。

```bash
npm run build
npm run preview
```

## 定制自己的生日礼物

在 [GiftConfig.ts](src/config/GiftConfig.ts) 中编辑 `giftConfig`。

| 想修改的内容 | 配置项 |
| --- | --- |
| 开场称呼、浏览器标签标题 | `introRecipient`、`pageTitle` |
| 开场文案 | `openingLine`、`wishLine` |
| 三颗流星各自的祝福 | `interactiveMeteor.messages`，按出现顺序填写 |
| 粒子汇聚出的称呼 | `recipient` |
| 终章标题、署名和日期 | `finale.title`、`sender`、`date` |

想把称呼留作最后的惊喜时，可以把 `introRecipient` 设成「特别的你」，把专属称呼写进 `recipient`。填写后，从开场完整走一遍，检查浏览器标签标题、三句祝福和终章是否符合预期。

项目结构、交互时序和验收记录见 [AI 接手文档](AI_CONTEXT.md)。
