import type { TeaImages } from "./matcha";
import { clamp, pour, tau } from "./pour";

type Phase = "ice" | "milk" | "matcha" | "done";

const milkStart = 1.35;
const milkDuration = 2.65;
const teaStart = milkStart + milkDuration + .65;
const teaDuration = 4.35;
// The final quarter of the flow texture lets the swirls settle after the stream stops.
const settleDuration = teaDuration / 3;
const endTime = teaStart + teaDuration + settleDuration;

function dropIce(ctx: CanvasRenderingContext2D, ice: HTMLImageElement, time: number, level: number) {
  for (const side of [-1, 1]) {
    const age = time - (side === -1 ? 0 : .4);
    if (age <= 0) continue;
    const fall = clamp(age / .44);
    const landed = Math.max(0, age - .44);
    const bounce = 26 * Math.abs(Math.sin(landed * 22)) * Math.exp(-landed * 11);
    const bob = Math.sin(time * 4 + side) * Math.sin(Math.PI * clamp((time - milkStart) / (endTime - milkStart)));
    const rest = 270 + side * 6;
    const rise = clamp((rest - level + 16) / 42);
    const x = side * (33 + fall * 10) + bob * 3;
    const y = Math.min(-50 + (rest + 50) * fall ** 2 - bounce, level + 21 + side * 6 + bob * 4);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side * (.73 - .52 * fall + .24 * rise) + .12 * bob + bounce * .01);
    ctx.globalAlpha = 1 - .39 * rise;
    ctx.drawImage(ice, -55, -55, 110, 110);
    ctx.restore();
  }
}

function liquidSurface(
  ctx: CanvasRenderingContext2D, { liquid, foam }: TeaImages,
  level: number, milk: number, mix: number
) {
  if (!milk) return;
  const pool = Math.sqrt(clamp(milk * 12));
  ctx.save();
  ctx.translate(0, 307);
  ctx.scale(pool, pool);
  ctx.translate(0, -307);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 307, 98, 18, 0, 0, Math.PI);
  ctx.lineTo(-98, level);
  ctx.lineTo(98, level);
  ctx.clip();
  // Blend neighboring frames of the precomputed flow, rather than solving
  // fluid pressure on every phone. Frame zero is undisturbed oat milk.
  const index = mix * 63;
  const tile = Math.floor(index);
  function layer(i: number) {
    ctx.drawImage(liquid, (i % 8) * 240, Math.floor(i / 8) * 288, 240, 288, -98, level, 196, 326 - level);
  }
  layer(tile);
  if (index > tile) {
    ctx.globalAlpha = index - tile;
    layer(tile + 1);
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, level, 98, 18, 0, 0, tau);
  ctx.clip();
  const milkLight = ctx.createLinearGradient(-98, 0, 98, 0);
  milkLight.addColorStop(0, "#d6c8ae");
  milkLight.addColorStop(.3, "#fff6e1");
  milkLight.addColorStop(1, "#d8cbb4");
  ctx.fillStyle = milkLight;
  ctx.fill();
  if (mix) {
    const spread = Math.sqrt(clamp(mix * 4.6));
    ctx.translate(0, level);
    ctx.scale(spread, spread * .2);
    ctx.rotate(mix * .28);
    ctx.beginPath();
    ctx.arc(0, 0, 102, 0, tau);
    ctx.clip();
    ctx.drawImage(foam, -105, -105, 210, 210);
    ctx.fillStyle = "#1f490e55";
    ctx.fillRect(-105, -105, 210, 210);
  }
  ctx.restore();
  ctx.restore();
}

export function pourLatte(
  surface: HTMLCanvasElement, images: TeaImages, reduced: boolean, advance: (phase: Phase) => void
) {
  const ctx = surface.getContext("2d")!;
  const start = performance.now();
  let frame: number;
  let phase: Phase = "ice";

  function draw(now: number) {
    const time = reduced ? endTime : Math.max(0, now - start) / 1000;
    const milk = clamp((time - milkStart) / milkDuration);
    const tea = time - teaStart;
    const mix = clamp(tea / (teaDuration + settleDuration));
    const level = 307 - 151 * milk - 62 * clamp(tea / teaDuration);
    ctx.setTransform(2, 0, 0, 2, 410, 0);
    ctx.clearRect(-205, 0, 410, 370);
    ctx.save();
    ctx.translate(14, 327);
    ctx.scale(1, .21);
    const shadow = ctx.createRadialGradient(0, 0, 40, 0, 0, 169);
    shadow.addColorStop(0, "#0a17257d");
    shadow.addColorStop(1, "#0a172500");
    ctx.fillStyle = shadow;
    ctx.fillRect(-170, -170, 340, 340);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0, 50, 103, 18, 0, Math.PI, tau);
    ctx.strokeStyle = "#788387ac";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#ffffffdf";
    ctx.stroke();

    liquidSurface(ctx, images, level, milk, mix);
    dropIce(ctx, images.ice, time, level);
    pour(ctx, "milk", time - milkStart, milkDuration, level);
    pour(ctx, "matcha", tea, teaDuration, level);
    ctx.drawImage(images.glass, -115, 20, 230, 340);
    const next = time < milkStart - .3 ? "ice" : time < teaStart - .25 ? "milk" : time < endTime ? "matcha" : "done";
    if (next !== phase) advance(next);
    phase = next;
    if (phase !== "done") frame = requestAnimationFrame(draw);
  }
  draw(start);
  return () => cancelAnimationFrame(frame);
}
