import test from 'node:test';
import assert from 'node:assert/strict';
import { Pinch, HeartPose } from '../src/interaction/HandGestures.ts';

function hand(gap, scale = 0.16) {
  const points = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  points[0].y += scale;
  points[8].y -= scale;
  points[4] = { ...points[8], x: 0.5 + gap * scale };
  return points;
}

function sequence(samples, scale) {
  const pinch = new Pinch();
  return samples.map(([time, gap]) => pinch.update({
    hands: gap === null ? [] : [hand(gap, scale)], aspect: 1,
  }, time));
}

test('不同手掌大小都需要先张开、稳定捏合，再松开一次', () => {
  for (const scale of [0.08, 0.22]) {
    const frames = sequence([
      [0, .1], [100, .1], [200, .9], [300, .9],
      [400, .2], [500, .1], [600, .4], [700, .7], [800, .8], [900, .9],
    ], scale);
    assert.deepEqual(frames.map(f => f.holding), [false, false, false, false, false, true, true, true, false, false]);
    assert.deepEqual(frames.filter(f => f.released), [frames[8]]);
  }
});

test('丢手、长时间中断或位置突变时取消捕获', () => {
  for (const gap of [null, .1]) {
    const frames = sequence([[0, .9], [100, .9], [200, .1], [300, .1],
      [400, gap], [gap === null ? 500 : 900, .9], [1000, .9]]);
    assert.equal(frames[3].holding, true);
    assert(!frames.some(f => f?.released));
  }
  const pinch = new Pinch();
  [1, 1, .1, .1].forEach((g, i) => pinch.update({ hands: [hand(g)], aspect: 1 }, i * 100));
  const other = hand(.1);
  other[8].x = .05;
  assert(pinch.update({ hands: [other], aspect: 1 }, 400).waiting);
});

test('短暂捏合与阈值附近的抖动不触发祝福', () => {
  const frames = sequence([[0, 1], [100, 1], [200, .1], [240, .4], [320, .2], [350, .8], [450, .8]]);
  assert(!frames.some(f => f.holding || f.released));
});

test('双手比心需要持续，单手、合掌及中断均不算', () => {
  const pose = new HeartPose();
  const hands = [-1, 1].map(sign => {
    const points = hand(0);
    points[0].x += sign * .2;
    points[9].x += sign * .16;
    points[6].x += sign * .1;
    points[4].y = .48;
    return points;
  });
  const check = (now, pair = hands) => pose.update({ hands: pair, aspect: 1 }, now);
  assert(!check(0));
  assert(!check(300));
  assert(!check(500, [hands[0]]));
  assert(!check(600));
  assert(!check(900));
  assert(!check(1200, [hands[0], hands[0]]));
  assert(!check(1500));
  assert(!check(1800));
  assert(check(2100));
  assert(!check(2600));
});
