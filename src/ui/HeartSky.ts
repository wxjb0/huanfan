// 比心彩蛋只在名字上方展开，保留信件和重播入口。
export function playHeart(): () => void {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const caption = document.createElement('p');
  caption.className = 'gift-heart-caption';
  caption.setAttribute('role', 'status');
  caption.textContent = '原来，星星也会回应你的心意。';
  canvas.className = 'gift-heart-sky';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas, caption);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dust = Array.from({ length: 380 }, (_, i) => {
    const angle = Math.PI * 2 * i / 380;
    const spread = 0.92 + Math.random() * 0.16;
    return {
      x: Math.sin(angle) ** 3 * spread,
      y: -(13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle)
        - Math.cos(4 * angle) + 2) / 16 * spread,
      delay: Math.random() * 0.7, radius: 0.45 + Math.random() * 0.9,
    };
  });
  let id = 0;
  const stop = () => {
    cancelAnimationFrame(id);
    canvas.remove();
    caption.remove();
  };
  const start = performance.now();
  const paint = (now: number): void => {
    const t = (now - start) / 1000;
    if (t > 6) return stop();
    const ratio = Math.min(2, devicePixelRatio);
    const w = innerWidth, h = innerHeight;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const size = Math.min(w * 0.17, h * 0.085, 78);
    const opacity = Math.min(1, 6 - t);
    caption.style.opacity = String(Math.min(opacity, reduced ? 1 : Math.max(0, t - 1)));
    dust.forEach(({ x, y, delay, radius }, i) => {
      const p = reduced ? 1 : Math.min(1, Math.max(0, t - delay));
      const flight = (1 - p) ** 3;
      ctx.globalAlpha = opacity * p * 0.82;
      ctx.fillStyle = i % 3 ? '#ffdc9e' : '#e1efff';
      ctx.beginPath();
      ctx.arc(w / 2 + x * (size + flight * w * 0.16),
        h * (0.16 + flight * 0.3) + y * size, radius, 0, Math.PI * 2);
      ctx.fill();
    });
    if (!reduced) {
      for (let i = 0; i < 9; i++) {
        const p = t - 0.44 * i;
        if (p < 0 || p > 1) continue;
        const x = w * ((i * 0.37) % 1 + 0.25 - 0.36 * p);
        const y = h * (0.43 * p + i % 3 * 0.08);
        ctx.globalAlpha = Math.sin(Math.PI * p) * 0.65 * opacity;
        const tail = ctx.createLinearGradient(x, y, x + 54, y - 34);
        tail.addColorStop(0, '#ffe5b8');
        tail.addColorStop(1, '#ffe5b800');
        ctx.strokeStyle = tail;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 54, y - 34);
        ctx.stroke();
      }
    }
    id = requestAnimationFrame(paint);
  };
  id = requestAnimationFrame(paint);
  return stop;
}
