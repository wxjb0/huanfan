import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector2 } from 'three';
import { appendPoint, smoothPath, tailOpacity } from '../src/ui/StarPath.ts';

const point = (x, y) => ({ position: new Vector2(x, y), speed: .5 });

test('点击和重复采样保留一个有限的回流起点', () => {
  const p = point(.34, -.6);
  assert.deepEqual(smoothPath([], 390, 844), []);
  for (const input of [[p], [p, p], [p, p, p]]) {
    assert.deepEqual(smoothPath(input, 390, 844), [p.position]);
  }
});

test('曲线缓和直角，沿像素弧长采样，保留首尾点', () => {
  for (const [w, h] of [[1728, 912], [390, 844], [700, 320]]) {
    const input = [point(-.7, 0), point(0, 0), point(0, .7)];
    const result = smoothPath(input, w, h);
    assert.deepEqual(result[0], input[0].position);
    assert.deepEqual(result.at(-1), input.at(-1).position);
    const pixels = result.map(p => new Vector2(p.x * w / 2, p.y * h / 2));
    assert(Math.min(...pixels.map(p => p.length())) > 3);
    assert(pixels.slice(1).every((p, i) => p.distanceTo(pixels[i]) < 5));
    assert.deepEqual(input[1].position, new Vector2(0, 0));
  }
});

test('长时间画圈采样有上限，保留起点和近期转弯，回流位置都在视口内', () => {
  const raw = Array.from({ length: 4000 }, (_, i) => point(Math.sin(i * .04), Math.cos(i * .03)));
  const path = [];
  for (const p of raw) appendPoint(path, p);
  assert(path.length <= 256);
  assert.equal(path[0], raw[0]);
  assert.deepEqual(path.slice(-64), raw.slice(-64));
  const result = smoothPath(path, 1600, 900);
  assert(result.length <= 641);
  assert(result.every(p => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1));
  assert.deepEqual(result[0], raw[0].position);
  assert.deepEqual(result.at(-1), raw.at(-1).position);
});

test('远端先消散，松手后 1.2 秒及祝福出现时没有残线', () => {
  for (const length of [220, 480]) {
    assert.equal(tailOpacity(0, length, 0), 1);
    assert.equal(tailOpacity(length, length, 0), 0);
    assert(tailOpacity(10, length, 400) > tailOpacity(100, length, 400));
    assert(tailOpacity(100, length, 200) > tailOpacity(100, length, 600));
    assert.equal(tailOpacity(0, length, 1200), 0);
    assert.equal(tailOpacity(0, length, 1650), 0);
  }
});
