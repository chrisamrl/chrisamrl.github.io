export const glazes = {
  Cobalt: { base: "#294aad", dry: "#b1b3bd" },
  Celadon: { base: "#81ae9e", dry: "#c4c8b6" },
  Amber: { base: "#bc6325", dry: "#d5b699" },
  Graphite: { base: "#46464e", dry: "#96918a" },
};

export type Glaze = typeof glazes[keyof typeof glazes];
export type Material = "clay" | "bisque" | "coated" | "fired";
const clay = "#b68a70";
const bisque = "#debfa4";
export const scales = { clay: 1.08, bisque: 1.04, coated: 1.04, fired: 1 };
export type Stroke = { path: Path2D; color: string; width: number };
export const forms = {
  Bowl: { height: 123, profile: [158, 155, 151, 145, 135, 124, 110, 92, 64] },
  Vase: { height: 247, profile: [70, 56, 62, 91, 118, 124, 116, 97, 68] },
  Bottle: { height: 294, profile: [32, 30, 32, 60, 81, 85, 85, 80, 60] },
};
export type Piece = { form: keyof typeof forms; height: number; radii: number[]; strokes: Stroke[] };

function radiusAt(profile: number[], t: number) {
  const p = t * (profile.length - 1);
  const i = Math.min(Math.floor(p), profile.length - 2);
  const s = p - i;
  const a = profile[i];
  const b = profile[i + 1];
  const m = (b - (profile[i - 1] ?? a)) / 2;
  const n = ((profile[i + 2] ?? b) - a) / 2;
  return a + (b - a) * s * s * (3 - 2 * s) + s * (1 - s) * (m * (1 - s) - n * s);
}

export function newPiece(form: keyof typeof forms = "Vase"): Piece {
  const { height, profile } = forms[form];
  return {
    form,
    height,
    radii: Array.from({ length: 33 }, (_, i) => radiusAt(profile, i / 32)),
    strokes: [],
  };
}

export function sculpt(piece: Piece, y: number, amount: number) {
  const { height, radii } = piece;
  const center = Math.max(0, Math.min(height, y + height / 2));
  const next = radii.map((radius, i) => {
    const depth = i * height / (radii.length - 1);
    const weight = Math.exp(-(((depth - center) / 35) ** 2));
    const limit = Math.min(158, (160 - height / 2 + depth) * 4, (174 + height / 2 - depth) * 4);
    return Math.max(21, Math.min(limit, radius + amount * weight));
  });
  return { ...piece, radii: next };
}

function rgb(hex: string) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}

// Fixed grain keeps pits and mineral flecks in place between firings.
const grain = new Float32Array(65536);
let seed = 73;
for (let i = 0; i < grain.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  grain[i] = seed / 4294967296 - .5;
}

function decorations(ctx: CanvasRenderingContext2D, strokes: Stroke[]) {
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.setTransform(2, 0, 0, 2, 410, 354);
  for (const { path, width, color } of strokes) {
    ctx.globalCompositeOperation = color ? "source-over" : "destination-out";
    ctx.strokeStyle = color || "black";
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  return ctx.getImageData(0, 0, 820, 740).data;
}

function drawInterior(image: ImageData, piece: Piece, top: number, base: number[], glossy: boolean) {
  const { radii, height } = piece;
  const lip = radii[0];
  const wall = Math.min(7, 3.5 + lip * .025);
  const opening = lip - wall;
  const openness = Math.min(1, opening / height);
  const rimY = 2 * top;

  // At this viewing angle a ray travels four units back for each unit down.
  // Sample the sculpted profile once, then find where each ray meets the clay.
  const profile = Array.from({ length: Math.ceil(opening + Math.max(...radii)) + 5 }, (_, i) =>
    radiusAt(radii, i / (4 * height)) - wall
  );
  for (let px = -Math.ceil(2 * lip); px < 2 * lip; px++) {
    const x = (px + .5) / 2;
    const half = .5 * Math.sqrt(Math.max(0, lip * lip - x * x));
    for (let py = Math.floor(rimY - half); py <= rimY + half; py++) {
      const z = (py + .5 - rimY) * 2;
      const radius = Math.sqrt(x * x + z * z);
      if (radius > lip + 1) continue;
      const index = py * image.width + 410 + px;
      const grit = grain[index & 65535];
      const fleck = grain[((py >> 2) * 211 + ((410 + px) >> 2)) & 65535];
      const pebble = grain[((py >> 1) * 417 + ((410 + px) >> 1)) & 65535];
      let light, shine;
      if (radius >= opening) {
        // Roll the normal from the inside to the outside of the rounded lip.
        const side = Math.min(1, 2 * (radius - opening) / wall - 1);
        const up = Math.sqrt(1 - side * side);
        const facing = (.66 * z - .57 * x) / radius;
        light = .58 + .62 * Math.max(0, up * .85 + side * facing);
        shine = (glossy ? .72 : .12) * Math.max(0, up * .82 + side * facing * .7) ** 14;
      } else {
        let near = 0;
        let far = profile.length - 2;
        while (far - near > 1) {
          const mid = (near + far) >> 1;
          const back = z - mid;
          if (x * x + back * back < profile[mid] ** 2) near = mid;
          else far = mid;
        }
        const r = profile[near];
        const depth = near / 4;
        const u = x / r;
        const v = (z - near) / r;
        const slope = profile[Math.min(near + 4, profile.length - 1)] - r;
        const normal = 1 / Math.sqrt(1 + slope * slope);
        const facing = (.57 * u - .66 * v - .48 * slope) * normal;
        const distance = depth / opening;
        const ambient = Math.exp(-distance * (4.8 - openness * 3.4));
        const rings = Math.sin(near * .32 + .6 * Math.sin(near * .075) + u * .8);
        light = .16 + .2 * openness + ambient * (.29 + .66 * Math.max(0, facing))
          + rings * .018 + fleck * .03;
        if (fleck > .467 && pebble + grit * .3 > .15) light *= .6;
        const reflection = 2 * (v * .968 + slope * .25) * u * normal * normal;
        shine = glossy ? ambient * .23 * Math.max(0, 1 - Math.abs(reflection + .52 + rings * .018) * 6) : 0;
      }
      for (let c = 0; c < 3; c++) {
        const shaded = base[c] * light + grit * (glossy ? 7 : 20) + pebble * 8;
        image.data[index * 4 + c] = shaded + (255 - shaded) * shine;
      }
      const coverage = Math.min(1, .5 + half - Math.abs(py + .5 - rimY));
      image.data[index * 4 + 3] = Math.max(image.data[index * 4 + 3], 255 * coverage);
    }
  }
}

function drawShadow(ctx: CanvasRenderingContext2D, { radii, height }: Piece, bottom: number) {
  const foot = radii[radii.length - 1];
  // Project each ring onto the table away from the upper-left light.
  let left = -foot;
  let right = foot;
  for (let i = 0; i < radii.length; i++) {
    const offset = height * (1 - i / (radii.length - 1)) * .29;
    left = Math.min(left, offset - radii[i]);
    right = Math.max(right, offset + radii[i]);
  }
  const width = (right - left) / 2;
  const center = (left + right) / 2;
  const reach = Math.min(width + height * .13, 189 - center);
  ctx.save();
  ctx.translate(0, bottom);
  ctx.scale(1, .25);
  const cast = ctx.createRadialGradient(0, 0, foot * .52, center, -height * .06, reach);
  cast.addColorStop(0, "#16182d73");
  cast.addColorStop(.62, "#15182e25");
  cast.addColorStop(1, "#15182e00");
  ctx.fillStyle = cast;
  ctx.fillRect(-205, -220, 410, 440);

  const contact = ctx.createRadialGradient(0, 0, foot * .88, 0, 0, foot * 1.24);
  contact.addColorStop(0, "#140e0bc4");
  contact.addColorStop(.42, "#170f0c68");
  contact.addColorStop(1, "#170f0c00");
  ctx.fillStyle = contact;
  ctx.fillRect(-foot * 1.25, -foot * 1.25, foot * 2.5, foot * 2.5);
  ctx.restore();

  // Leave a soft edge even when the foot of a tall bottle fills the canvas.
  ctx.save();
  ctx.resetTransform();
  ctx.globalCompositeOperation = "destination-out";
  const fade = ctx.createLinearGradient(0, ctx.canvas.height - 26, 0, ctx.canvas.height);
  fade.addColorStop(0, "transparent");
  fade.addColorStop(1, "black");
  ctx.fillStyle = fade;
  ctx.fillRect(0, ctx.canvas.height - 26, ctx.canvas.width, 26);
  ctx.restore();
}

export function drawVessel(canvas: HTMLCanvasElement, piece: Piece, glaze: Glaze, material: Material) {
  const ctx = canvas.getContext("2d")!;
  const { height, radii, strokes } = piece;
  const bottom = 177 + height / 2;
  const top = bottom - height;
  const scale = scales[material];
  const glossy = material === "fired";

  const surface = canvas.cloneNode() as HTMLCanvasElement;
  const layer = surface.getContext("2d", { willReadFrequently: true })!;
  const pigment = strokes.length && (glossy || material === "coated") ? decorations(layer, strokes) : null;
  const image = layer.createImageData(820, 740);
  const base = rgb({ clay, bisque, coated: glaze.dry, fired: glaze.base }[material]);
  const foot = rgb(material === "clay" ? clay : bisque);

  // Project the front of each wheel-thrown ring. Its slope determines both
  // diffuse light and the window reflection, including over the painted slip.
  const previous = new Int16Array(820);
  let previousEdge = 0;
  const rows = Math.ceil(height * 2);
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const r = radiusAt(radii, t);
    const slope = radiusAt(radii, Math.min(1, t + 1 / height)) - r;
    const y = top + height * t;
    const bare = height * (1 - t) < 6;
    const color = bare ? foot : base;
    const ring = Math.sin(row * .64 + Math.sin(row * .15)) + .45 * Math.sin(row * 1.92);
    const normal = 1 / Math.hypot(1, slope);
    const edge = Math.floor(2 * r);
    for (let px = -edge; px <= edge; px++) {
      const u = px / (2 * r);
      const v = Math.sqrt(1 - u * u);
      const end = Math.round(2 * (y + .25 * r * v));
      const column = 410 + px;
      const start = Math.abs(px) > previousEdge || !row ? Math.round(2 * y) : previous[column];
      previous[column] = Math.max(start, end);
      const nx = u * normal;
      const nz = v * normal;
      const up = slope * normal;
      const diffuse = Math.max(0, .66 * nz - .57 * nx + .48 * up);
      const view = Math.max(0, .968 * nz + .25 * up);
      const rx = 2 * view * nx;
      const ry = 2 * view * up - .25;
      for (let py = start; py < end; py++) {
        const index = py * 820 + column;
        const p = index * 4;
        const grit = grain[index & 65535];
        const fleck = grain[((py >> 2) * 211 + (column >> 2)) & 65535];
        const pebble = grain[((py >> 1) * 417 + (column >> 1)) & 65535];
        const rough = ring * .016 + fleck * .022 + pebble * .022;
        const speck = fleck > .467 && pebble + grit * .3 > .15 ? .47 : 0;
        const light = .42 + .84 * diffuse + rough - speck;
        let shine = 0;
        if (glossy && !bare) {
          const windowX = rx + rough;
          const windowY = ry + rough * 2;
          const pane = Math.min(.19 - Math.abs(windowX + .47), .64 - Math.abs(windowY - .08));
          const reflection = Math.min(1, Math.max(0, pane * 32)) * Math.min(1, view * 4);
          shine = reflection * (Math.abs(windowX + .47) < .015 ? .13 : .52)
            + .13 * (1 - view) ** 4 + .09 * Math.max(0, 1 - Math.abs(rx - .84) * 9);
        }
        const ink = pigment && !bare ? pigment[p + 3] / 255 : 0;
        for (let c = 0; c < 3; c++) {
          const albedo = ink && pigment ? color[c] * (1 - ink) + pigment[p + c] * ink : color[c];
          const shaded = albedo * light + grit * (glossy ? 8 : 24) + pebble * 10;
          image.data[p + c] = shaded + (255 - shaded) * shine;
        }
        image.data[p + 3] = 255;
      }
    }
    previousEdge = edge;
  }
  drawInterior(image, piece, top, base, glossy);
  layer.putImageData(image, 0, 0);
  ctx.setTransform(2, 0, 0, 2, 410, 0);
  ctx.clearRect(-205, 0, 410, 370);
  ctx.translate(0, 177 * (1 - scale));
  ctx.scale(scale, scale);
  drawShadow(ctx, piece, bottom);
  ctx.drawImage(surface, -205, 0, 410, 370);
}

// Only the wet edge moves. Render each finish once, then reveal it over the old one.
export function applyGlaze(canvas: HTMLCanvasElement, piece: Piece, glaze: Glaze, done: () => void) {
  const ctx = canvas.getContext("2d")!;
  const before = canvas.cloneNode() as HTMLCanvasElement;
  before.getContext("2d")!.drawImage(canvas, 0, 0);
  const after = canvas.cloneNode() as HTMLCanvasElement;
  drawVessel(after, piece, glaze, "coated");
  const start = performance.now();
  let frame: number;

  function pour(now: number) {
    const t = Math.min(1, Math.max(0, now - start) / 1250);
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 410, 370);
    ctx.drawImage(before, 0, 0, 410, 370);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= 410; x += 2) {
      const drip = (1 + Math.sin(.087 * x + Math.sin(x / 19))) / 2;
      const y = 420 * t - 45 + Math.sin(t * Math.PI) *
        (Math.sin(x / 24) * 13 + 42 * drip ** 7);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(410, 0);
    ctx.clip();
    ctx.clearRect(0, 0, 410, 370);
    ctx.drawImage(after, 0, 0, 410, 370);
    ctx.globalCompositeOperation = "source-atop";
    ctx.strokeStyle = "#ffffff90";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    if (t < 1) frame = requestAnimationFrame(pour);
    else done();
  }

  frame = requestAnimationFrame(pour);
  return () => cancelAnimationFrame(frame);
}

// A time-lapse firing cycle, not a kiln schedule. Shrinkage happens near peak heat.
export function fireVessel(
  canvas: HTMLCanvasElement, piece: Piece, glaze: Glaze, bisqueFire: boolean,
  report: (temperature: number, cooling: boolean) => void, done: () => void
) {
  const ctx = canvas.getContext("2d")!;
  const cold = canvas.cloneNode() as HTMLCanvasElement;
  const hot = canvas.cloneNode() as HTMLCanvasElement;
  drawVessel(cold, piece, glaze, bisqueFire ? "clay" : "coated");
  drawVessel(hot, piece, glaze, bisqueFire ? "bisque" : "fired");
  const peak = bisqueFire ? 980 : 1220;
  const start = performance.now();
  let frame: number;

  function heat(now: number) {
    const t = Math.min(1, Math.max(0, now - start) / 5200);
    const heatLevel = Math.sin(Math.PI * t);
    const glow = Math.max(0, (heatLevel - .42) / .58);
    const cooled = t > .5;
    const shrink = Math.min(1, Math.max(0, (t - .38) / .24));
    report(Math.round(20 + (peak - 20) * heatLevel), cooled);

    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 410, 370);
    ctx.save();
    ctx.translate(205, 177);
    const scale = cooled ? 1 + .04 * (1 - shrink) : 1 - .04 * shrink;
    ctx.scale(scale, scale);
    ctx.drawImage(cooled ? hot : cold, -205, -177, 410, 370);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = Math.min(.82, heatLevel * 3);
    const ember = ctx.createLinearGradient(80, 0, 330, 0);
    ember.addColorStop(0, `rgb(${63 + glow * 192}, ${20 + 181 * glow ** 3}, 36)`);
    ember.addColorStop(.55, `rgb(${26 + glow * 220}, ${8 + 86 * glow ** 3}, 8)`);
    ember.addColorStop(1, `rgb(${53 + glow * 202}, ${18 + 168 * glow ** 3}, 24)`);
    ctx.fillStyle = ember;
    ctx.fillRect(0, 0, 410, 370);
    ctx.globalCompositeOperation = "destination-over";
    ctx.globalAlpha = Math.min(1, heatLevel * 3);
    const chamber = ctx.createRadialGradient(205, 180, 25, 205, 180, 270);
    chamber.addColorStop(0, `rgb(${58 + glow * 197}, ${20 + glow * 85}, 8)`);
    chamber.addColorStop(1, "#160e0c");
    ctx.fillStyle = chamber;
    ctx.fillRect(0, 0, 410, 370);
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowBlur = 24 * glow;
    ctx.shadowColor = "#ff6600";
    ctx.strokeStyle = `rgb(${55 + glow * 200}, ${35 + glow ** 2 * 165}, ${28 + glow * 58})`;
    ctx.lineWidth = 4;
    for (const x of [17, 393]) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const dx = x < 205 ? 1 : -1;
        ctx.moveTo(x, 39 + i * 52);
        ctx.bezierCurveTo(x + dx * 19, 39 + i * 52, x + dx * 19, 71 + i * 52, x, 71 + i * 52);
      }
      ctx.stroke();
    }
    ctx.restore();
    if (t < 1) frame = requestAnimationFrame(heat);
    else done();
  }

  frame = requestAnimationFrame(heat);
  return () => cancelAnimationFrame(frame);
}
