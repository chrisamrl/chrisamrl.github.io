import type { glazes } from "./ceramics";

type Ripple = { x: number; y: number; start: number };
const bowlRows = { Cobalt: 0, Celadon: 1, Amber: 2, Graphite: 3 };
const tau = 2 * Math.PI;

export function drawBowl(ctx: CanvasRenderingContext2D, bowl: HTMLImageElement, finish: keyof typeof glazes) {
  ctx.setTransform(2, 0, 0, 2, 410, 380);
  ctx.clearRect(-205, -190, 410, 370);
  ctx.save();
  ctx.translate(16, 146);
  ctx.scale(1, .19);
  const shadow = ctx.createRadialGradient(0, 0, 24, 0, 0, 143);
  shadow.addColorStop(0, "#12152d99");
  shadow.addColorStop(1, "#12152d00");
  ctx.fillStyle = shadow;
  ctx.fillRect(-145, -145, 290, 290);
  ctx.restore();
  ctx.drawImage(bowl, 0, bowlRows[finish] * 440, 700, 440, -175, -60, 350, 220);
}

export function shadeTea(ctx: CanvasRenderingContext2D) {
  const shade = ctx.createRadialGradient(8, 8, 88, 0, 0, 138);
  shade.addColorStop(0, "#08180000");
  shade.addColorStop(.96, "#0b1d0388");
  shade.addColorStop(1, "#d4dc8f99");
  ctx.globalAlpha = 1;
  ctx.fillStyle = shade;
  ctx.fillRect(-138, -138, 276, 276);
}

function drawTea(
  ctx: CanvasRenderingContext2D, foam: HTMLImageElement, whisk: HTMLImageElement,
  x: number, depth: number, tilt: number, froth: number, lift: number,
  ripples: Ripple[], now: number
) {
  // Project the tea onto the plane of the bowl and hide it behind the front lip.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 147, 47, 0, 0, tau);
  ctx.clip();
  ctx.translate(0, 28);
  ctx.scale(1, .32);
  ctx.beginPath();
  ctx.arc(0, 0, 138, 0, tau);
  ctx.clip();
  ctx.fillStyle = "#334b0b";
  ctx.fill();
  ctx.save();
  ctx.translate(-x * .08, -depth * .08);
  ctx.rotate(froth * .36);
  ctx.globalAlpha = .08 + froth * .92;
  ctx.drawImage(foam, -150, -150, 300, 300);
  ctx.restore();

  for (const wave of ripples) {
    const age = Math.max(0, (now - wave.start) / 380);
    const ripple = ctx.createRadialGradient(wave.x, wave.y, 0, wave.x, wave.y, 51 + age * 108);
    ripple.addColorStop(.58, "#19360900");
    ripple.addColorStop(.72, "#183702");
    ripple.addColorStop(.8, "#f1ffcb");
    ripple.addColorStop(1, "#e4ff9500");
    ctx.fillStyle = ripple;
    ctx.globalAlpha = (1 - age) * .28;
    ctx.fillRect(-138, -138, 276, 276);
  }
  shadeTea(ctx);
  ctx.translate(x, depth);
  ctx.globalAlpha = Math.max(0, 1 - lift * 6);
  const shadow = ctx.createRadialGradient(5, 0, 25, 5, 0, 72);
  shadow.addColorStop(0, "#132200ce");
  shadow.addColorStop(1, "#13220000");
  ctx.fillStyle = shadow;
  ctx.fillRect(-70, -72, 150, 144);
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, tau);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#e8ef9880";
  ctx.stroke();
  ctx.restore();

  if (lift === 1) return;
  ctx.save();
  // Clip the tines against both the waterline and the near wall of the bowl.
  ctx.beginPath();
  ctx.ellipse(0, 0, 147, 47, 0, 0, Math.PI);
  ctx.lineTo(-147, -200);
  ctx.lineTo(147, -200);
  ctx.clip();
  ctx.translate(x, 28 + depth * .32);
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 12, 0, 0, Math.PI);
  ctx.lineTo(-100, -260);
  ctx.lineTo(100, -260);
  ctx.clip();
  ctx.translate(0, -lift * 270);
  ctx.rotate(tilt);
  ctx.drawImage(whisk, -52, -192, 104, 244);
  ctx.restore();

  // Bubbles collect along the submerged front of the whisk.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 147, 47, 0, 0, tau);
  ctx.clip();
  ctx.translate(x, 28 + depth * .32);
  ctx.globalAlpha = Math.max(0, 1 - 8 * lift);
  ctx.fillStyle = "#e4eea4aa";
  ctx.beginPath();
  for (let i = 0; i < froth * 100; i++) {
    const a = i * 2.4;
    const px = 42 * Math.cos(a) + 2 * Math.sin(i * 5);
    const py = 12 * Math.abs(Math.sin(a)) + 2 * Math.cos(i);
    ctx.moveTo(px, py);
    ctx.arc(px, py, .35 + .75 * Math.sin(i) ** 2, 0, tau);
  }
  ctx.fill();
  ctx.restore();
}

export function whiskMatcha(
  surface: HTMLCanvasElement, finish: keyof typeof glazes, { bowl, foam, whisk }: TeaImages,
  reduced: boolean, onProgress: (percent: number) => void
) {
  const ctx = surface.getContext("2d")!;
  const controller = new AbortController();
  const { signal } = controller;
  let frame = 0;
  let pointer: number | null = null;
  let gripX = 0;
  let gripY = 0;
  let targetX = 0;
  let targetY = 0;
  let x = 0;
  let y = 0;
  let froth = 0;
  const readyAt = performance.now() + (reduced ? 0 : 800);
  let finishedAt = 0;
  let lastDraw = 0;
  let ripples: Ripple[] = [];

  function draw(now: number) {
    frame = 0;
    const follow = reduced ? 1 : 1 - Math.exp(-Math.min(32, now - lastDraw) / 28);
    lastDraw = now;
    x += (targetX - x) * follow;
    y += (targetY - y) * follow;
    const tilt = .09 + x * .001 - (targetX - x) * .0012;
    ripples = ripples.filter(wave => now - wave.start < 380);
    const lowering = Math.max(0, (readyAt - now) / 800) ** 2;
    const lift = finishedAt ? (reduced ? 1 : Math.min(1, (now - finishedAt) / 800) ** 2) : lowering;
    drawBowl(ctx, bowl, finish);
    drawTea(ctx, foam, whisk, x, y, tilt, froth, lift, ripples, now);
    if (finishedAt && lift === 1) {
      onProgress(100);
    } else if (lowering || ripples.length || finishedAt || Math.hypot(targetX - x, targetY - y) > .1) {
      frame = requestAnimationFrame(draw);
    }
  }

  function move(nextX: number, nextY: number) {
    if (finishedAt) return;
    const scale = Math.max(1, Math.hypot(nextX, nextY) / 77);
    const distance = Math.hypot(nextX / scale - targetX, nextY / scale - targetY);
    if (distance < .01) return;
    targetX = nextX / scale;
    targetY = nextY / scale;
    const now = performance.now();
    froth = Math.min(1, froth + distance / 2400);
    onProgress(Math.min(99, Math.floor(froth * 100)));
    if (froth === 1) finishedAt = now;
    if (!reduced && (!ripples.length || now - ripples[ripples.length - 1].start > 65)) {
      ripples.push({ x, y, start: now });
    }
    if (!frame) frame = requestAnimationFrame(draw);
  }

  draw(performance.now());
  surface.addEventListener("pointerdown", event => {
    if (finishedAt || pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    surface.setPointerCapture(pointer);
    gripX = event.clientX;
    gripY = event.clientY;
  }, { signal });
  surface.addEventListener("pointermove", event => {
    if (event.pointerId !== pointer) return;
    const scale = surface.getBoundingClientRect().width / 410;
    // Use deltas so reversing direction responds immediately at the rim.
    move(targetX + (event.clientX - gripX) / scale, targetY + (event.clientY - gripY) / scale);
    gripX = event.clientX;
    gripY = event.clientY;
  }, { signal });
  surface.addEventListener("lostpointercapture", event => {
    if (event.pointerId === pointer) pointer = null;
  }, { signal });
  function stroke() {
    move(targetX >= 0 ? -56 : 56, 0);
  }
  surface.addEventListener("click", event => {
    if (event.detail === 0) stroke();
  }, { signal });
  surface.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (finishedAt) {
      if (event.repeat && event.key === " ") event.preventDefault();
      return;
    }
    switch (event.key) {
      case "ArrowLeft": move(targetX - 40, targetY); break;
      case "ArrowRight": move(targetX + 40, targetY); break;
      case "ArrowUp": move(targetX, targetY - 40); break;
      case "ArrowDown": move(targetX, targetY + 40); break;
      case " ":
      case "Enter": stroke(); break;
      default: return;
    }
    event.preventDefault();
  }, { signal });

  return () => {
    controller.abort();
    if (pointer !== null && surface.hasPointerCapture(pointer)) surface.releasePointerCapture(pointer);
    cancelAnimationFrame(frame);
  };
}

export async function loadTeaImages() {
  const [spoon, powder, bowl, foam, whisk, glass, ice, liquid] = await Promise.all([
    "teaspoon", "matcha-powder", "chawan", "tea-foam", "chasen", "tumbler", "ice", "oat-pour",
  ].map(async name => {
    const image = new Image();
    image.src = `/${name}.webp`;
    await image.decode();
    return image;
  }));
  return { spoon, powder, bowl, foam, whisk, glass, ice, liquid };
}

export type TeaImages = Awaited<ReturnType<typeof loadTeaImages>>;
