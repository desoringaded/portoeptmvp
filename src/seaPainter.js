const TAU = Math.PI * 2;
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const mod = (v, m) => ((v % m) + m) % m;

// Stable wave geometry prevents the surface from sparkling randomly between frames.
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const random = seeded(38291);
const strokes = Array.from({ length: 360 }, () => ({
  x: random(),
  z: random(),
  length: random(),
  phase: random() * TAU,
  opacity: random(),
}));
const drops = Array.from({ length: 145 }, () => ({
  x: random(),
  y: random(),
  depth: random(),
  speed: random(),
}));
const stars = Array.from({ length: 80 }, () => ({
  x: random(),
  y: random(),
  size: random(),
}));
const birds = Array.from({ length: 6 }, () => ({
  x: random(),
  y: random(),
  offset: random() * TAU,
}));

function gradient(ctx, h1, h2, stops) {
  const g = ctx.createLinearGradient(0, h1, 0, h2);
  for (const [step, color] of stops) g.addColorStop(step, color);
  return g;
}

function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function landscape(ctx, art, w, h, camera, horizon) {
  ctx.fillStyle = gradient(ctx, 0, h, [
    [0, "#887a68"],
    [0.6, "#e1ac77"],
    [0.61, "#517273"],
    [1, "#172e34"],
  ]);
  ctx.fillRect(0, 0, w, h);
  if (!art) return;
  const landFraction = 0.746;
  const srcH = Math.round(art.naturalHeight * landFraction);
  // Widen enough to pan independently of the ship; crop to preserve proportions on phones.
  const drawW = Math.max(w * 1.24, (horizon * art.naturalWidth) / srcH);
  const offset = (w - drawW) * (0.1 + (camera / 100) * 0.8);
  ctx.drawImage(
    art,
    0,
    0,
    art.naturalWidth,
    srcH,
    offset,
    -1,
    drawW,
    horizon + 2,
  );
  return { offset, drawW, srcH };
}

function ocean(ctx, art, land, w, h, horizon, t, cam, rainy) {
  const depth = h - horizon;
  ctx.fillStyle = gradient(ctx, horizon, h, [
    [0, "#436467"],
    [0.24, "#35575a"],
    [0.8, "#193a41"],
    [1, "#142e38"],
  ]);
  ctx.fillRect(0, horizon, w, depth);
  if (art && land) {
    // Refract the painted water in thin horizontal bands. Its original horizon matches the coast.
    const sourceDepth = art.naturalHeight - land.srcH - 2;
    const band = Math.max(2, Math.ceil(depth / 92));
    for (let y = 0; y < depth; y += band) {
      const k = y / depth;
      const wave =
        Math.sin(k * 43 - t * (rainy ? 1.8 : 1.1)) +
        0.7 * Math.sin(k * 71 + t * 0.58);
      const displacement = wave * (0.6 + k * k * 7);
      ctx.drawImage(
        art,
        0,
        land.srcH + sourceDepth * k,
        art.naturalWidth,
        Math.max(1, (sourceDepth * band) / depth),
        land.offset + displacement - 10,
        horizon + y,
        land.drawW + 20,
        band + 1,
      );
    }
  }
  ctx.fillStyle = gradient(ctx, horizon, h, [
    [0, "rgba(20,54,58,0.03)"],
    [0.4, "rgba(33,76,77,0.40)"],
    [1, "rgba(4,26,36,0.79)"],
  ]);
  ctx.fillRect(0, horizon, w, depth);
  // These strokes swell toward the camera and follow a different parallax rate than the shore.
  for (const s of strokes) {
    const k = s.z * s.z;
    const drift = t * (0.002 + k * 0.004) - cam * (0.00065 + k * 0.0038);
    const x = (mod(s.x + drift, 1.16) - 0.08) * w;
    const y =
      horizon +
      (0.015 + k * 0.98) * depth +
      Math.sin(t * 0.85 + s.phase + k * 15) * (1 + k * 2);
    const length = (0.004 + s.length * 0.035 + k * 0.036) * w;
    const crest = Math.sin(t * (rainy ? 1.45 : 0.92) + s.phase);
    const opacity = (0.13 + s.opacity * 0.31) * (0.72 + crest * 0.25);
    const thick = (0.5 + k * 1.6) * (rainy ? 1.3 : 1);
    const color =
      s.length > 0.65
        ? "207,191,144"
        : s.opacity > 0.4
          ? "134,183,170"
          : "5,37,45";
    polygon(ctx, "rgba(" + color + "," + opacity + ")", [
      [x, y],
      [x + length * 0.28, y - thick * 0.55],
      [x + length * 0.58, y - thick],
      [x + length, y - thick * 0.2],
      [x + length * 0.64, y + thick * 0.6],
      [x + length * 0.35, y + thick * 0.15],
    ]);
  }
}

function gulls(ctx, w, h, camera, t, daylight) {
  ctx.strokeStyle = "rgba(26,34,33," + (0.16 + daylight * 0.48) + ")";
  ctx.lineCap = "round";
  for (const bird of birds) {
    const x =
      (mod(0.28 + bird.x * 0.19 + t * 0.003 - camera * 0.0016, 1.16) - 0.08) *
      w;
    const y =
      h * (0.19 + bird.y * 0.055) + Math.sin(t * 0.48 + bird.offset) * 2.5;
    const size = Math.max(1.8, w * (0.002 + bird.y * 0.0013));
    const flap = (Math.sin(t * 2.5 + bird.offset) * 0.38 + 0.52) * size;
    ctx.lineWidth = Math.max(0.8, size * 0.28);
    ctx.beginPath();
    ctx.moveTo(x - size * 2, y - flap);
    ctx.quadraticCurveTo(x - size, y - flap * 1.3, x, y);
    ctx.quadraticCurveTo(x + size, y - flap * 1.3, x + size * 2, y - flap);
    ctx.stroke();
  }
}

function buoy(ctx, x, surface, size, t, sign, night) {
  ctx.save();
  ctx.translate(x, surface + Math.sin(t * 1.5 + sign) * size * 0.025);
  ctx.rotate(Math.sin(t * 0.94 + sign * 2) * 0.035);
  ctx.scale(size / 80, size / 80);
  ctx.fillStyle = "rgba(7,26,30,0.42)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 3, 0, 0, TAU);
  ctx.fill();
  polygon(ctx, "#341f1c", [
    [-19, -4],
    [-12, -21],
    [-8, -26],
    [10, -26],
    [15, -19],
    [21, -3],
    [15, 1],
    [-14, 1],
  ]);
  polygon(ctx, "#b46a41", [
    [-15, -6],
    [-9, -22],
    [0, -25],
    [2, -5],
    [-5, -2],
  ]);
  polygon(ctx, "#764336", [
    [0, -25],
    [7, -24],
    [15, -6],
    [1, -5],
  ]);
  polygon(ctx, "#e0b574", [
    [-11, -17],
    [11, -17],
    [13, -14],
    [-12, -13],
  ]);
  polygon(ctx, "#2a2621", [
    [-12, -9],
    [15, -10],
    [16, -7],
    [-14, -6],
  ]);
  polygon(ctx, "#4a362a", [
    [-3, -24],
    [-3, -70],
    [1, -73],
    [2, -23],
  ]);
  polygon(ctx, "#c99c61", [
    [-3, -24],
    [-4, -68],
    [-2, -71],
    [-1, -24],
  ]);
  const flutter = Math.sin(t * 2.1 + sign) * 2.4;
  polygon(ctx, "#8f3d2d", [
    [0, -69],
    [14, -67 + flutter],
    [27, -69 + flutter],
    [23, -64],
    [28, -58 + flutter],
    [12, -60 + flutter],
    [0, -59],
  ]);
  polygon(ctx, "#db9c5a", [
    [0, -69],
    [14, -67 + flutter],
    [26, -69 + flutter],
    [14, -65 + flutter],
    [0, -67],
  ]);
  polygon(ctx, "#edd69d", [
    [7, -63],
    [10, -65],
    [13, -63],
    [10, -61],
  ]);
  ctx.fillStyle = "#ead19a";
  ctx.fillRect(-2.4, -48, 4, 4);
  if (night > 0.2) {
    const glow = ctx.createRadialGradient(0, -46, 0, 0, -46, 17);
    glow.addColorStop(0, "rgba(255,211,118,0.9)");
    glow.addColorStop(1, "rgba(255,169,78,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-17, -63, 34, 34);
  }
  ctx.restore();
}

function shipWidth(w, h) {
  return Math.min(w * 0.4, Math.max(w * 0.205, h * 0.3), h * 0.65);
}

function vessel(ctx, img, w, h, boatX, line, t, state) {
  if (!img) return;
  const width = shipWidth(w, h);
  const height = (width * img.naturalHeight) / img.naturalWidth;
  const dir = state.direction < 0 ? -1 : 1;
  const cycle = state.weather === "rain" ? 1.3 : 0.93;
  const swell = Math.sin(t * cycle) * h * 0.003;
  const roll =
    Math.sin(t * cycle + 1) * (state.weather === "rain" ? 0.027 : 0.014);
  const y = line + swell;
  ctx.save();
  ctx.translate(boatX, y);
  ctx.scale(dir, 1);
  // Faint broken tint of hull and sail in the surface, with independent wave distortion.
  ctx.save();
  ctx.globalAlpha = 0.15;
  const bands = 11;
  for (let i = 0; i < bands; i++) {
    const k = i / bands;
    const srcY = Math.floor((1 - (i + 1) / bands) * img.naturalHeight);
    const delta = Math.sin(t * 1.2 + i * 1.6) * (i + 0.5) * width * 0.003;
    ctx.drawImage(
      img,
      0,
      srcY,
      img.naturalWidth,
      Math.ceil(img.naturalHeight / bands),
      -width / 2 + delta,
      k * height * 0.36,
      width,
      ((height * 0.36) / bands) * 0.7,
    );
  }
  ctx.restore();
  const wakeStrength = state.moving ? 1 : 0.37;
  for (let i = 0; i < 14; i++) {
    const k = mod(t * (state.moving ? 0.24 : 0.09) + i * 0.074, 1);
    const x = -width * (0.36 + k * 0.59);
    const y2 = 1 + k * width * 0.047 + Math.sin(i * 8.4) * (1.1 + k * 3);
    const len = width * (0.018 + Math.sin(k * Math.PI) * 0.115);
    polygon(ctx, "rgba(193,208,181," + (1 - k) * wakeStrength * 0.72 + ")", [
      [x - len, y2],
      [x, y2 - 1],
      [x + len * 0.28, y2 - 2],
      [x + len * 0.64, y2],
      [x, y2 + 1],
    ]);
  }
  ctx.rotate(roll);
  ctx.drawImage(img, -width / 2, -height * 0.973, width, height);
  if (state.fishing) {
    const startX = width * 0.265,
      startY = -height * 0.235;
    const tipX = width * 0.62,
      tipY = -height * 0.43;
    const floatX = width * 0.82;
    const floatY = 2 + Math.sin(t * 2.5) * 2;
    ctx.lineWidth = Math.max(1, width * 0.0055);
    ctx.strokeStyle = "#352924";
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(width * 0.47, -height * 0.49, tipX, tipY);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(236,211,162,0.8)";
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(width * 0.74, -height * 0.35, floatX, floatY);
    ctx.stroke();
    ctx.strokeStyle = "rgba(224,224,183,.5)";
    ctx.beginPath();
    ctx.ellipse(
      floatX,
      floatY + 1,
      5 + (1 + Math.sin(t * 2)) * 2,
      1.5,
      0,
      0,
      TAU,
    );
    ctx.stroke();
    ctx.fillStyle = "#ed9862";
    ctx.fillRect(floatX - 1.2, floatY - 3, 2.5, 4);
  }
  ctx.restore();
}

function air(ctx, w, h, t, weather, night, dusk) {
  if (dusk > 0) {
    ctx.fillStyle = gradient(ctx, 0, h, [
      [0, "rgba(154,80,87," + dusk * 0.2 + ")"],
      [0.6, "rgba(241,137,67," + dusk * 0.26 + ")"],
      [1, "rgba(70,46,60," + dusk * 0.21 + ")"],
    ]);
    ctx.fillRect(0, 0, w, h);
  }
  if (night > 0.01) {
    ctx.fillStyle = gradient(ctx, 0, h, [
      [0, "rgba(7,19,49," + night * 0.83 + ")"],
      [0.58, "rgba(18,39,63," + night * 0.73 + ")"],
      [1, "rgba(3,17,40," + night * 0.7 + ")"],
    ]);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(241,224,180," + night * 0.67 + ")";
    if (weather === "clear")
      for (const star of stars) {
        ctx.fillRect(
          star.x * w,
          star.y * h * 0.17,
          0.8 + star.size,
          0.8 + star.size,
        );
      }
  }
  if (weather === "fog") {
    ctx.fillStyle = gradient(ctx, 0, h, [
      [0, "rgba(139,154,146,.20)"],
      [0.48, "rgba(186,193,171,.40)"],
      [0.67, "rgba(177,196,183,.29)"],
      [1, "rgba(140,169,164,.07)"],
    ]);
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const cx = (mod(i * 0.26 + t * 0.012, 1.4) - 0.2) * w,
        cy = (0.52 + i * 0.047) * h;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(w * 0.32, h * 0.047);
      const fog = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      fog.addColorStop(0, "rgba(210,207,182,.20)");
      fog.addColorStop(1, "rgba(212,209,183,0)");
      ctx.fillStyle = fog;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
  } else if (weather === "rain") {
    ctx.fillStyle = "rgba(26,49,65,.34)";
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (const d of drops) {
      const y = mod(d.y + t * (0.4 + d.speed * 0.38), 1.12) * h - 0.08 * h;
      const x = mod(d.x - (y / h) * 0.15 - t * 0.033, 1.04) * w;
      ctx.strokeStyle = "rgba(206,222,220," + (0.14 + d.depth * 0.2) + ")";
      const len = (0.009 + d.depth * 0.014) * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.35, y + len);
      ctx.stroke();
    }
  }
  const shade = ctx.createRadialGradient(
    w * 0.5,
    h * 0.52,
    h * 0.36,
    w * 0.5,
    h * 0.52,
    Math.max(w * 0.66, h * 0.8),
  );
  shade.addColorStop(0, "rgba(7,15,16,0)");
  shade.addColorStop(1, "rgba(7,15,16,.33)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
}

export function paintSea(
  ctx,
  { width: w, height: h, elapsed: t, camera, state, art, landscape: name },
) {
  const angularDay = ((state.minutes - 360) / 1440) * TAU;
  const sun = Math.sin(angularDay);
  const night = clamp((-sun + 0.06) / 0.61);
  const dusk = clamp(1 - Math.abs(sun - 0.08) / 0.45);
  const horizon = h * 0.575;
  const painted = art[name];
  const land = landscape(ctx, painted, w, h, camera, horizon);
  gulls(ctx, w, h, camera, t, 1 - night);
  ocean(ctx, painted, land, w, h, horizon, t, camera, state.weather === "rain");
  const boatScreen = (p) => w * (0.5 + (p / 100 - 0.5) * 0.26);
  const worldX = (p) => boatScreen(camera) + (p - camera) * w * 0.016;
  for (const mark of state.zone === 2 ? [8] : [8, 92]) {
    const x = worldX(mark);
    if (x > -w * 0.1 && x < w * 1.1)
      buoy(ctx, x, h * 0.69, clamp(h * 0.13, 34, 115), t, mark, night);
  }
  vessel(ctx, art.vessel, w, h, worldX(state.position), h * 0.775, t, state);
  air(ctx, w, h, t, state.weather, night, dusk);
  if (night > 0.02 && art.vessel) {
    const width = shipWidth(w, h);
    const lanternX =
      worldX(state.position) - (state.direction < 0 ? -1 : 1) * width * 0.31;
    const lanternY = h * 0.775 - width * 0.18 + Math.sin(t) * h * 0.003;
    const radius = Math.max(4, width * 0.072);
    const glow = ctx.createRadialGradient(
      lanternX,
      lanternY,
      0,
      lanternX,
      lanternY,
      radius,
    );
    glow.addColorStop(0, "rgba(255,226,145," + night + ")");
    glow.addColorStop(0.14, "rgba(255,186,77," + night * 0.8 + ")");
    glow.addColorStop(0.42, "rgba(250,138,49," + night * 0.2 + ")");
    glow.addColorStop(1, "rgba(248,129,46,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(lanternX - radius, lanternY - radius, radius * 2, radius * 2);
    for (let i = 0; i < 6; i++) {
      const length = radius * (0.17 + (i % 3) * 0.09);
      const x = lanternX + Math.sin(t * 1.2 + i * 2) * radius * 0.22;
      const y = h * 0.786 + i * radius * 0.24;
      ctx.fillStyle = "rgba(255,187,91," + night * (0.3 - i * 0.041) + ")";
      ctx.fillRect(x - length, y, length * 2, 1);
    }
  }
}
