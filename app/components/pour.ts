export const clamp = (value: number) => Math.max(0, Math.min(1, value));
export const tau = Math.PI * 2;

const streams = {
  water: { width: 4.5, colors: ["#69808499", "#dce4de9c", "#ffffffea", "#8295914a", "#ffffffcb"] },
  milk: { width: 8, colors: ["#c9bba4", "#f2e6ce", "#fff9eb", "#e8d9bf", "#cbbca2"] },
  matcha: { width: 5, colors: ["#416020", "#698e2a", "#a0b547", "#537622", "#345416"] },
};

// Time is relative to impact. The trailing end keeps falling after the pour stops.
export function pour(
  ctx: CanvasRenderingContext2D, kind: keyof typeof streams, time: number, duration: number, level: number
) {
  const { width, colors } = streams[kind];
  const flight = Math.sqrt(level / 5500);
  if (time < -flight || time > duration + .24) return;
  const start = clamp((time - duration + flight) / flight);
  const end = clamp(1 + time / flight);
  const x = kind === "matcha" ? -2 + 16 * Math.sin(7.5 * time / duration) : 3 * Math.sin(2.8 * time);
  const offset = kind === "water" ? 64 : kind === "milk" ? -18 : 12;
  ctx.save();
  const edges = [-1, -.81, -.55, -.4, .72, 1];
  for (let band = 0; band < colors.length; band++) {
    ctx.fillStyle = colors[band];
    ctx.beginPath();
    for (const side of [0, 1]) {
      for (let j = 0; j <= 24; j++) {
        const t = start + (end - start) * (side ? 1 - j / 24 : j / 24);
        const emitted = time + flight * (1 - t);
        const strength = clamp(emitted * 4) * clamp((duration - emitted) * 3);
        const flow = width * Math.sqrt(strength / (.72 + t)) * (1 + .03 * Math.sin(32 * emitted));
        const center = x + offset * (1 - t) + .28 * Math.sin(21 * emitted);
        const edge = edges[band + side];
        ctx.lineTo(center + edge * flow, level * (.3 * t + .7 * t * t));
      }
    }
    ctx.fill();
  }
  ctx.fillStyle = colors[1];
  for (let i = 0; i < 3; i++) {
    const t = (time - duration + flight - i * .045) / flight;
    if (t <= 0 || t >= 1) continue;
    ctx.beginPath();
    ctx.ellipse(x + offset * (1 - t), level * (.3 * t + .7 * t * t), 2.6 - i * .6, 4 - i, 0, 0, tau);
    ctx.fill();
  }
  if (time >= 0) {
    const strength = Math.min(clamp(time * 4), clamp((duration + .24 - time) * 2));
    ctx.translate(x, level);
    ctx.scale(1, kind === "water" ? .32 : .23);
    for (let i = 0; i < 3; i++) {
      const age = (time * 1.8 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(0, 0, width + age * 37, 0, tau);
      ctx.lineWidth = 2.6 * (1 - age);
      ctx.globalAlpha = (1 - age) * strength * .42;
      ctx.strokeStyle = "#fffde1";
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const age = (time * 1.6 + i * .618) % 1;
      const angle = i * 2.4;
      const r = width + age * (10 + i);
      ctx.globalAlpha = strength * (1 - age);
      ctx.beginPath();
      ctx.arc(r * Math.cos(angle), r * Math.sin(angle), .8 + (i % 5) * .79, 0, tau);
      ctx.fill();
    }
  }
  ctx.restore();
}
