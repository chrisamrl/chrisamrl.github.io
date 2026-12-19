import type { glazes } from "./ceramics";
import { drawBowl, shadeTea, type TeaImages } from "./matcha";
import { clamp, pour, tau } from "./pour";

const waterStart = 4.15;
const waterDuration = 3.1;
const grainCount = 3200;
const tipStart = 1.04;
const tipDuration = 1.52;

type Grain = { release: number; x: number; y: number; vx: number; vy: number };

function ease(t: number) {
  const n = clamp(t);
  return n * n * (3 - 2 * n);
}

function mound(ctx: CanvasRenderingContext2D, powder: HTMLImageElement, amount: number, wet = 0) {
  const width = 180 * amount * (1 + .26 * wet);
  const height = 64 * amount * (1 - .65 * wet);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 147, 47, 0, 0, tau);
  ctx.clip();
  ctx.globalAlpha = 1 - wet;
  ctx.drawImage(powder, -width / 2, 31 - height * .6, width, height);
  ctx.restore();
}

function spoonPose(time: number) {
  const enter = ease((time + .12) / 1.42);
  const lower = ease((time - .64) / 1.02);
  const tip = ease((time - tipStart) / tipDuration);
  const lift = ease((time - tipStart - tipDuration) / .85);
  const away = ease((time - 2.67) / 1.17);
  const angle = .11 * enter - .08 * lower + .81 * tip - .76 * lift + .1 * away;
  const x = 59 + 226 * (1 - enter + away) - 19 * tip + 12 * lift;
  const y = -85 - 18 * (1 - enter) - 20 * Math.sin(Math.PI * enter)
    + 11 * lower - 13 * tip - 33 * lift + 12 * away;
  return { x, y, angle };
}

// Sample the actual lip as the spoon tips. Equal-mass grains keep the transfer
// independent of frame rate, including when the browser skips a frame.
function powderStream() {
  const grains: Grain[] = [];
  const interval = tipDuration / 180;
  for (let frame = 1; frame <= 180; frame++) {
    const time = tipStart + interval * frame;
    const { x, y, angle } = spoonPose(time);
    const released = Math.round(grainCount * ease((angle - .22) / .61));
    const lipX = x - 55 * Math.cos(angle);
    const lipY = y + 55 * Math.sin(angle);
    const batch = released - grains.length;
    while (grains.length < released) {
      const i = grains.length;
      const spread = Math.sin(i * 13) * Math.sin(i * .97);
      grains.push({
        release: time - interval * (released - i - 1) / batch,
        x: lipX + spread * 4, y: lipY - 4 * spread,
        vx: 74 * spread - 8, vy: 49 + 22 * Math.sin(i * 17.31),
      });
    }
  }
  return grains;
}

function scoop(
  ctx: CanvasRenderingContext2D, { spoon, powder }: TeaImages,
  grains: Grain[], time: number
) {
  let released = 0;
  let landed = 0;
  for (const grain of grains) {
    const age = time - grain.release;
    if (age < 0) break;
    released++;
    const px = grain.x + grain.vx * age;
    const py = grain.y + grain.vy * age + 930 * age * age;
    const scale = Math.sqrt(landed / grainCount);
    const surface = scale ? 31 - 26 * scale * Math.exp(-((px / (34 * scale)) ** 2)) : 31;
    if (py >= surface) {
      landed++;
      continue;
    }
    const size = .26 + (released % 7) * .16;
    ctx.fillStyle = released % 3 ? "#789821ab" : "#a7bf46bf";
    ctx.fillRect(px, py, size, size * (1 + age * 4));
  }
  // The projected area of each pile tracks its share of the same teaspoon.
  mound(ctx, powder, Math.sqrt(landed / grainCount));
  const remaining = 1 - released / grainCount;
  const { x, y, angle } = spoonPose(time);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-angle);
  ctx.scale(1, 1 - .18 * Math.sin(angle));
  ctx.drawImage(spoon, -72, -72, 369, 108);
  const width = 160 * remaining ** .42;
  const height = 62 * remaining ** .58;
  const slide = 7 * ease(angle / .22);
  ctx.beginPath();
  ctx.ellipse(0, 0, 56, 13, 0, 0, Math.PI);
  ctx.lineTo(-56, -40);
  ctx.lineTo(56, -40);
  ctx.clip();
  ctx.drawImage(powder, -48 - slide - .2 * width, 3 - height * .6, width, height);
  ctx.restore();
}

function water(ctx: CanvasRenderingContext2D, { foam, powder }: TeaImages, time: number) {
  const fill = clamp(time / waterDuration);
  const wet = ease(fill / .65);
  const level = 34 - 6 * fill;
  const impact = 8 + (level - 8) * ease(fill / .42);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 147, 47, 0, 0, tau);
  ctx.clip();
  ctx.save();
  ctx.translate(0, level);
  ctx.scale(1, .32);
  const radius = 138 * Math.sqrt(fill * (1.45 - .45 * fill));
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  ctx.clip();
  // The clear advancing edge picks up pigment more slowly than the impact point.
  const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, radius + 1);
  bloom.addColorStop(0, "#375515");
  bloom.addColorStop(.64, "#587625ca");
  bloom.addColorStop(.92, "#aab97963");
  bloom.addColorStop(1, "#f5ffe700");
  ctx.globalAlpha = ease(fill / .36);
  ctx.fillStyle = bloom;
  ctx.fill();
  ctx.globalAlpha = ease((fill - .12) / .84);
  ctx.fillStyle = "#334b0b";
  ctx.fill();
  ctx.rotate((fill - 1) * 1.15);
  ctx.globalAlpha = ease(fill / .34) * (.08 + .26 * (1 - fill));
  ctx.drawImage(foam, -150, -150, 300, 300);
  ctx.globalAlpha = ease(fill / .35) * (1 - fill) * .66;
  for (let i = 0; i < 36; i++) {
    const r = radius * (.3 + (i * .618) % .68);
    const size = (1 - fill) * (9 + i % 5 * 7);
    ctx.drawImage(powder, Math.cos(i * 2.4) * r - size / 2, Math.sin(i * 2.4) * r - size / 2, size, size);
  }
  shadeTea(ctx);
  ctx.restore();
  if (wet < 1) {
    mound(ctx, powder, 1, wet);
    ctx.translate(0, impact);
    ctx.scale(1, .38);
    const stain = ctx.createRadialGradient(0, 0, 0, 0, 0, 8 + 68 * wet);
    stain.addColorStop(0, "#294408");
    stain.addColorStop(.55, "#34520bbb");
    stain.addColorStop(1, "#48640f00");
    ctx.fillStyle = stain;
    ctx.globalAlpha = ease(fill / .14) * (1 - wet);
    ctx.fillRect(-80, -80, 160, 160);
  }
  ctx.restore();
  ctx.save();
  ctx.translate(0, -190);
  pour(ctx, "water", time, waterDuration, 190 + impact);
  ctx.restore();
}

export function prepareTea(
  canvas: HTMLCanvasElement, finish: keyof typeof glazes, images: TeaImages,
  reduced: boolean, advance: (step: "water" | "whisk") => void
) {
  if (reduced) return advance("whisk");
  const ctx = canvas.getContext("2d")!;
  const grains = powderStream();
  const start = performance.now();
  let frame: number;
  let pouring = false;
  function draw(now: number) {
    const time = Math.max(0, now - start) / 1000;
    drawBowl(ctx, images.bowl, finish);
    if (time < waterStart - .3) {
      scoop(ctx, images, grains, time);
    } else {
      if (!pouring) advance("water");
      pouring = true;
      water(ctx, images, time - waterStart);
    }
    if (time < waterStart + waterDuration + .55) frame = requestAnimationFrame(draw);
    else advance("whisk");
  }
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}
