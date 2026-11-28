/* ═══════════════════════════════════════════════════════════
   NITRORUSH — game.js  |  Full game engine
═══════════════════════════════════════════════════════════ */

'use strict';

// ──────────────────────────────────────────────
// CONSTANTS
// ──────────────────────────────────────────────
const LANE_COUNT   = 4;
const BASE_SPEED   = 4;
const MAX_SPEED    = 20;
const ACCEL        = 0.012;
const LANE_W       = 90;        // recalculated on resize
const CAR_W        = 50;
const CAR_H        = 90;
const NITRO_MAX    = 100;
const NITRO_DRAIN  = 0.9;
const NITRO_REGEN  = 0.18;
const LIVES_MAX    = 3;

// ──────────────────────────────────────────────
// CANVAS SETUP
// ──────────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');

let W, H, roadLeft, roadRight, laneW, laneXs = [];

function resize() {
  W = canvas.width  = window.innerWidth;
  H = canvas.height = window.innerHeight;
  const roadW  = Math.min(LANE_COUNT * 90, W * .88);
  roadLeft  = (W - roadW) / 2;
  roadRight = roadLeft + roadW;
  laneW = roadW / LANE_COUNT;
  laneXs = Array.from({length: LANE_COUNT}, (_,i) => roadLeft + laneW * i + laneW / 2);
}
resize();
window.addEventListener('resize', () => { resize(); });

// ──────────────────────────────────────────────
// STAR FIELD (parallax background)
// ──────────────────────────────────────────────
const STAR_LAYERS = 3;
const stars = [];
(function initStars() {
  for (let l = 0; l < STAR_LAYERS; l++) {
    const count = 60 + l * 40;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * 2000 - 1000,
        y: Math.random() * 2000,
        r: .5 + l * .6,
        speed: .3 + l * .5,
        alpha: .3 + l * .25
      });
    }
  }
})();

function drawStars(offset) {
  stars.forEach(s => {
    const y = ((s.y + offset * s.speed) % H + H) % H;
    ctx.save();
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(s.x % W, y, s.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// ──────────────────────────────────────────────
// ROAD DRAWING
// ──────────────────────────────────────────────
let dashOffset = 0;

function drawRoad(speed) {
  dashOffset = (dashOffset + speed) % 60;

  // ── Road base with gradient
  const rg = ctx.createLinearGradient(roadLeft, 0, roadRight, 0);
  rg.addColorStop(0,   '#0a0d1a');
  rg.addColorStop(.12, '#111827');
  rg.addColorStop(.88, '#111827');
  rg.addColorStop(1,   '#0a0d1a');
  ctx.fillStyle = rg;
  ctx.fillRect(roadLeft, 0, roadRight - roadLeft, H);

  // ── Edge neon glow
  ['left','right'].forEach(side => {
    const x = side === 'left' ? roadLeft : roadRight;
    const grd = ctx.createLinearGradient(
      x - (side==='left'?20:-1), 0,
      x + (side==='left'?1:-20), 0
    );
    grd.addColorStop(0, 'rgba(0,245,255,0)');
    grd.addColorStop(1, 'rgba(0,245,255,.25)');
    ctx.fillStyle = grd;
    if (side === 'left') ctx.fillRect(x - 20, 0, 21, H);
    else                 ctx.fillRect(x, 0, 21, H);

    // bright edge line
    ctx.strokeStyle = 'rgba(0,245,255,.7)';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#00f5ff';
    ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    ctx.shadowBlur = 0;
  });

  // ── Lane dashes
  for (let l = 1; l < LANE_COUNT; l++) {
    const x = roadLeft + laneW * l;
    ctx.setLineDash([40, 20]);
    ctx.lineDashOffset = -dashOffset;
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  ctx.setLineDash([]);

  // ── Road edge rumble stripes
  for (let y = -dashOffset; y < H; y += 60) {
    ctx.fillStyle = 'rgba(255,45,120,.55)';
    ctx.fillRect(roadLeft - 14, y, 14, 30);
    ctx.fillRect(roadRight, y, 14, 30);
  }
}

// ──────────────────────────────────────────────
// CAR DRAWING HELPERS
// ──────────────────────────────────────────────
const CAR_CONFIGS = [
  { body: '#00cfff', accent: '#ff2d78', roof: '#0088cc', name: 'PHANTOM' },
  { body: '#39ff14', accent: '#ffd700', roof: '#228b00', name: 'VIPER'   },
  { body: '#ff2d78', accent: '#00f5ff', roof: '#8b0033', name: 'THUNDER' },
];

// Traffic car palette
const TRAFFIC_PALETTES = [
  { body: '#ff6b35', accent: '#fff', roof: '#c94a1a' },
  { body: '#7b2fff', accent: '#ffd700', roof: '#4a1ab3' },
  { body: '#ff9900', accent: '#fff', roof: '#c47000' },
  { body: '#00bcd4', accent: '#ff2d78', roof: '#007a8c' },
  { body: '#e91e63', accent: '#fff', roof: '#a0063b' },
  { body: '#8bc34a', accent: '#fff', roof: '#5a8620' },
];

function drawCar(ctx2, x, y, cfg, w=CAR_W, h=CAR_H, shadow=true, skew=0) {
  const cx = x, cy = y;
  const hw = w/2, hh = h/2;

  ctx2.save();
  ctx2.translate(cx, cy);
  if (skew) ctx2.transform(1, 0, skew*.025, 1, 0, 0);

  // ── Drop shadow
  if (shadow) {
    ctx2.shadowColor = 'rgba(0,0,0,.55)';
    ctx2.shadowBlur  = 20;
    ctx2.shadowOffsetY = 8;
  }

  // ── Underflow / floor glow
  const ug = ctx2.createRadialGradient(0, hh+6, 0, 0, hh+6, hw*1.6);
  ug.addColorStop(0,   cfg.body + 'aa');
  ug.addColorStop(1,   'transparent');
  ctx2.fillStyle = ug;
  ctx2.beginPath();
  ctx2.ellipse(0, hh+6, hw*1.6, 10, 0, 0, Math.PI*2);
  ctx2.fill();

  ctx2.shadowBlur = 0; ctx2.shadowOffsetY = 0;

  // ── Body
  ctx2.fillStyle = cfg.body;
  roundRect(ctx2, -hw, -hh, w, h, 10);
  ctx2.fill();

  // ── Metallic highlight
  const hl = ctx2.createLinearGradient(-hw, -hh, hw, -hh);
  hl.addColorStop(0,   'rgba(255,255,255,.0)');
  hl.addColorStop(.35, 'rgba(255,255,255,.25)');
  hl.addColorStop(1,   'rgba(255,255,255,.0)');
  ctx2.fillStyle = hl;
  roundRect(ctx2, -hw, -hh, w, h, 10);
  ctx2.fill();

  // ── Roof/cockpit
  ctx2.fillStyle = cfg.roof;
  roundRect(ctx2, -hw*.55, -hh*.45, w*.6, h*.55, 7);
  ctx2.fill();

  // ── Windshield
  ctx2.fillStyle = 'rgba(140,230,255,.65)';
  roundRect(ctx2, -hw*.48, -hh*.42, w*.56, h*.22, 5);
  ctx2.fill();
  // reflection
  ctx2.fillStyle = 'rgba(255,255,255,.3)';
  roundRect(ctx2, -hw*.35, -hh*.38, w*.12, h*.14, 3);
  ctx2.fill();

  // ── Rear window
  ctx2.fillStyle = 'rgba(100,180,255,.5)';
  roundRect(ctx2, -hw*.42, hh*.04, w*.5, h*.17, 4);
  ctx2.fill();

  // ── Accent stripe
  ctx2.fillStyle = cfg.accent;
  ctx2.fillRect(-hw*.5, -hh*.07, w*.65, h*.04);

  // ── Headlights
  ctx2.fillStyle = '#ffffcc';
  ctx2.shadowColor = '#ffffaa'; ctx2.shadowBlur = 14;
  ctx2.beginPath(); ctx2.ellipse(-hw*.58, -hh*.75, 7, 5, 0, 0, Math.PI*2); ctx2.fill();
  ctx2.beginPath(); ctx2.ellipse( hw*.58, -hh*.75, 7, 5, 0, 0, Math.PI*2); ctx2.fill();
  ctx2.shadowBlur = 0;

  // ── Tail lights
  ctx2.fillStyle = '#ff3030';
  ctx2.shadowColor = '#ff0000'; ctx2.shadowBlur = 10;
  ctx2.beginPath(); ctx2.ellipse(-hw*.58, hh*.8, 7, 4, 0, 0, Math.PI*2); ctx2.fill();
  ctx2.beginPath(); ctx2.ellipse( hw*.58, hh*.8, 7, 4, 0, 0, Math.PI*2); ctx2.fill();
  ctx2.shadowBlur = 0;

  // ── Wheels
  [[-hw*.82, -hh*.55],[hw*.82, -hh*.55],[-hw*.82, hh*.55],[hw*.82, hh*.55]].forEach(([wx,wy]) => {
    ctx2.fillStyle = '#1a1a2e';
    ctx2.beginPath(); ctx2.ellipse(wx, wy, 10, 8, 0, 0, Math.PI*2); ctx2.fill();
    ctx2.fillStyle = '#888';
    ctx2.beginPath(); ctx2.ellipse(wx, wy, 5, 4, 0, 0, Math.PI*2); ctx2.fill();
  });

  ctx2.restore();
}

function roundRect(ctx2, x, y, w, h, r) {
  ctx2.beginPath();
  ctx2.moveTo(x+r, y);
  ctx2.lineTo(x+w-r, y);
  ctx2.quadraticCurveTo(x+w, y, x+w, y+r);
  ctx2.lineTo(x+w, y+h-r);
  ctx2.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
  ctx2.lineTo(x+r, y+h);
  ctx2.quadraticCurveTo(x, y+h, x, y+h-r);
  ctx2.lineTo(x, y+r);
  ctx2.quadraticCurveTo(x, y, x+r, y);
  ctx2.closePath();
}

// ──────────────────────────────────────────────
// PREVIEW CANVASES (car selector)
// ──────────────────────────────────────────────
function renderPreviews() {
  CAR_CONFIGS.forEach((cfg, i) => {
    const c = document.getElementById('preview'+i);
    if (!c) return;
    const cx = c.getContext('2d');
    cx.clearRect(0, 0, c.width, c.height);
    drawCar(cx, 40, 60, cfg, 44, 80, false);
  });
}
renderPreviews();

// ──────────────────────────────────────────────
// PARTICLES
// ──────────────────────────────────────────────
let particles = [];

function spawnParticles(x, y, color, count=12, spread=30) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd   = 2 + Math.random() * 5;
    particles.push({
      x, y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 1,
      alpha: 1,
      r: 2 + Math.random() * 4,
      color,
      life: 1
    });
  }
}

function spawnExhaust(x, y, speed, color='#00f5ff') {
  for (let i = 0; i < 3; i++) {
    particles.push({
      x: x + (Math.random()-.5)*10,
      y: y + 45,
      vx: (Math.random()-.5)*.8,
      vy: speed * .4 + Math.random() * 1.5,
      alpha: .6,
      r: 4 + Math.random()*6,
      color,
      life: 1,
      type: 'exhaust'
    });
  }
}

function updateParticles() {
  particles = particles.filter(p => p.life > 0);
  particles.forEach(p => {
    p.x += p.vx; p.y += p.vy;
    if (p.type === 'exhaust') { p.r *= 1.04; p.vy += .3; }
    else { p.vy += .15; }
    p.alpha *= .93;
    p.life   = p.alpha > .02 ? p.alpha : 0;
  });
}

function drawParticles() {
  particles.forEach(p => {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle   = p.color;
    if (p.type === 'exhaust') {
      ctx.shadowColor = p.color; ctx.shadowBlur = 12;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// ──────────────────────────────────────────────
// POWER-UPS
// ──────────────────────────────────────────────
const POWERUP_TYPES = [
  { type:'nitro',  color:'#ff2d78', label:'⚡', shadow:'rgba(255,45,120,.7)' },
  { type:'shield', color:'#00f5ff', label:'🛡', shadow:'rgba(0,245,255,.7)'  },
  { type:'x2',     color:'#ffd700', label:'✕2', shadow:'rgba(255,215,0,.7)'  },
  { type:'slow',   color:'#39ff14', label:'🐢', shadow:'rgba(57,255,20,.7)'  },
];
let powerUps = [];
let puTimer  = 0;

function spawnPowerUp(speed) {
  puTimer -= speed;
  if (puTimer > 0) return;
  puTimer = 400 + Math.random() * 400;
  const kind = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
  const lane = Math.floor(Math.random() * LANE_COUNT);
  powerUps.push({
    x: laneXs[lane],
    y: -60,
    ...kind,
    angle: 0,
    scale: 1
  });
}

function drawPowerUps(speed) {
  powerUps.forEach(p => {
    p.y    += speed;
    p.angle = (p.angle + .05) % (Math.PI * 2);
    p.scale = 1 + Math.sin(p.angle * 2) * .1;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);

    // glow ring
    ctx.shadowColor = p.shadow;
    ctx.shadowBlur  = 25;
    ctx.strokeStyle = p.color;
    ctx.lineWidth   = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();

    // fill
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    // label
    ctx.shadowBlur = 0;
    ctx.fillStyle  = p.color;
    ctx.font       = 'bold 20px Rajdhani';
    ctx.textAlign  = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.label, 0, 1);

    ctx.restore();
  });
}

// ──────────────────────────────────────────────
// TRAFFIC CARS
// ──────────────────────────────────────────────
let traffic = [];
let trafficTimer = 0;

function spawnTraffic(speed) {
  trafficTimer -= 1;
  if (trafficTimer > 0) return;
  trafficTimer = Math.max(30, 90 - speed * 3);

  // Avoid spawning in same 2 adjacent lanes if too close
  let lane = Math.floor(Math.random() * LANE_COUNT);
  const pal = TRAFFIC_PALETTES[Math.floor(Math.random() * TRAFFIC_PALETTES.length)];
  traffic.push({
    x: laneXs[lane],
    y: -120,
    cfg: pal,
    lane,
    speed: speed * .28 + Math.random() * .8,
    skew: (Math.random()-.5) * .6
  });
}

function drawTraffic(playerSpeed) {
  traffic.forEach(t => {
    t.y += (playerSpeed - t.speed);
    spawnExhaust(t.x, t.y, t.speed, t.cfg.body);
    drawCar(ctx, t.x, t.y, t.cfg);
  });
  traffic = traffic.filter(t => t.y < H + 150);
}

// ──────────────────────────────────────────────
// SCORE POPUPS
// ──────────────────────────────────────────────
let popups = [];

function addPopup(x, y, text, color='#ffd700') {
  popups.push({ x, y, text, color, life: 1, vy: -1.5 });
}

function drawPopups() {
  popups = popups.filter(p => p.life > 0);
  popups.forEach(p => {
    p.y += p.vy;
    p.life -= .016;
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.fillStyle   = p.color;
    ctx.font        = 'bold 22px Orbitron, sans-serif';
    ctx.textAlign   = 'center';
    ctx.shadowColor = p.color; ctx.shadowBlur = 14;
    ctx.fillText(p.text, p.x, p.y);
    ctx.restore();
  });
}

// ──────────────────────────────────────────────
// ENVIRONMENT (buildings / scenery)
// ──────────────────────────────────────────────
const buildings = [];
(function initBuildings() {
  for (let i = 0; i < 20; i++) {
    ['left','right'].forEach(side => {
      buildings.push({
        side,
        x: Math.random() * 160 + 10,
        y: Math.random() * 2000,
        w: 40 + Math.random() * 60,
        h: 60 + Math.random() * 140,
        color: `hsl(${220+Math.random()*40},40%,${10+Math.random()*15}%)`,
        winColor: `hsl(${40+Math.random()*30},90%,70%)`,
        speed: .3 + Math.random() * .4
      });
    });
  }
})();

function drawBuildings(gameSpeed) {
  buildings.forEach(b => {
    b.y = (b.y + gameSpeed * b.speed) % (H + b.h + 50) - b.h;
    const bx = b.side === 'left'
      ? roadLeft  - b.x - b.w
      : roadRight + b.x;

    // building body
    ctx.fillStyle = b.color;
    ctx.fillRect(bx, b.y, b.w, b.h);

    // windows
    const cols = Math.max(1, Math.floor(b.w / 16));
    const rows = Math.max(1, Math.floor(b.h / 20));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.random() < .65) {
          ctx.fillStyle = `rgba(255,220,100,${.3+Math.random()*.5})`;
          ctx.fillRect(bx + 4 + c*14, b.y + 6 + r*18, 8, 10);
        }
      }
    }

    // neon top glow
    ctx.fillStyle = `rgba(0,245,255,.12)`;
    ctx.fillRect(bx, b.y - 4, b.w, 4);
  });
}

// ──────────────────────────────────────────────
// SKID MARKS
// ──────────────────────────────────────────────
let skidMarks = [];

function addSkidMark(x, y) {
  skidMarks.push({ x, y, life: 1 });
  if (skidMarks.length > 300) skidMarks.shift();
}

function drawSkidMarks() {
  skidMarks.forEach((s,i) => {
    if (i > 0) {
      const prev = skidMarks[i-1];
      ctx.save();
      ctx.globalAlpha = s.life * .35;
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x - 12, prev.y); ctx.lineTo(s.x - 12, s.y);
      ctx.moveTo(prev.x + 12, prev.y); ctx.lineTo(s.x + 12, s.y);
      ctx.stroke();
      ctx.restore();
    }
    s.life -= .003;
  });
  skidMarks = skidMarks.filter(s => s.life > 0);
}

// ──────────────────────────────────────────────
// SHIELD EFFECT
// ──────────────────────────────────────────────
function drawShield(x, y, r) {
  const angle = performance.now() / 400;
  ctx.save();
  ctx.translate(x, y);

  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate(angle + i * Math.PI * 2 / 3);
    ctx.strokeStyle = `rgba(0,245,255,${.4 + i*.1})`;
    ctx.lineWidth = 3;
    ctx.shadowColor = '#00f5ff'; ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(0, 0, r + i*4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// ──────────────────────────────────────────────
// MOTION BLUR (speed lines)
// ──────────────────────────────────────────────
function drawSpeedLines(speed) {
  if (speed < 10) return;
  const alpha = Math.min((speed - 10) / 8, 1) * .4;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 20; i++) {
    const x = roadLeft + Math.random() * (roadRight - roadLeft);
    const y = Math.random() * H;
    const len = 20 + speed * 3;
    const g = ctx.createLinearGradient(x, y-len, x, y+len);
    g.addColorStop(0,   'transparent');
    g.addColorStop(.5,  'rgba(255,255,255,.8)');
    g.addColorStop(1,   'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(x, y-len, 1, len*2);
  }
  ctx.restore();
}

// ──────────────────────────────────────────────
// COLLISION
// ──────────────────────────────────────────────
function rectsOverlap(ax,ay,aw,ah, bx,by,bw,bh) {
  return ax-aw/2 < bx+bw/2
      && ax+aw/2 > bx-bw/2
      && ay-ah/2 < by+bh/2
      && ay+ah/2 > by-bh/2;
}

// ──────────────────────────────────────────────
// GAME STATE
// ──────────────────────────────────────────────
let state = 'menu'; // menu | playing | gameover
let selectedCar = 0;

let player, keys, gameSpeed, score, lives, distance, nitro,
    invincible, invTimer, shield, shieldTimer, x2Active, x2Timer,
    slowActive, slowTimer, combo, comboTimer, lastLane,
    bgOffset, animId, startTime;

function initGame() {
  const startLane = Math.floor(LANE_COUNT / 2);
  player = {
    x: laneXs[startLane],
    y: H - 160,
    targetX: laneXs[startLane],
    lane: startLane,
    skew: 0
  };
  keys       = {};
  gameSpeed  = BASE_SPEED;
  score      = 0;
  lives      = LIVES_MAX;
  distance   = 0;
  nitro      = NITRO_MAX;
  invincible = false; invTimer  = 0;
  shield     = false; shieldTimer = 0;
  x2Active   = false; x2Timer   = 0;
  slowActive = false; slowTimer = 0;
  combo      = 0;     comboTimer = 0;
  lastLane   = -1;
  bgOffset   = 0;
  traffic    = [];
  powerUps   = [];
  particles  = [];
  popups     = [];
  skidMarks  = [];
  trafficTimer = 60;
  puTimer      = 300;
  startTime    = performance.now();
}

// ──────────────────────────────────────────────
// INPUT
// ──────────────────────────────────────────────
document.addEventListener('keydown', e => {
  keys[e.key] = true;
  if (state === 'playing') {
    if (e.key === 'ArrowLeft')  movePlayer(-1);
    if (e.key === 'ArrowRight') movePlayer(+1);
    e.preventDefault?.();
  }
});
document.addEventListener('keyup', e => { keys[e.key] = false; });

function movePlayer(dir) {
  const newLane = player.lane + dir;
  if (newLane < 0 || newLane >= LANE_COUNT) return;
  player.lane    = newLane;
  player.targetX = laneXs[newLane];
  player.skew    = dir * 8;

  // Combo: change lanes in a row
  if (player.lane !== lastLane) {
    combo++;
    comboTimer = 180;
    lastLane   = player.lane;
  }
}

// Mobile buttons
['mobLeft','mobRight','mobUp','mobDown'].forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;
  ['touchstart','mousedown'].forEach(ev => {
    el.addEventListener(ev, e => {
      e.preventDefault();
      if (id==='mobLeft')  movePlayer(-1);
      if (id==='mobRight') movePlayer(+1);
      if (id==='mobUp')    keys.ArrowUp   = true;
      if (id==='mobDown')  keys.ArrowDown = true;
    }, {passive:false});
  });
  ['touchend','mouseup'].forEach(ev => {
    el.addEventListener(ev, e => {
      e.preventDefault();
      keys.ArrowUp = false; keys.ArrowDown = false;
    });
  });
});

// Car selector
document.querySelectorAll('.car-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.car-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    selectedCar = parseInt(card.dataset.car);
  });
});

// Buttons
document.getElementById('btnPlay').addEventListener('click', startGame);
document.getElementById('btnRestart').addEventListener('click', startGame);
document.getElementById('btnMenu').addEventListener('click', goMenu);

function startGame() {
  document.getElementById('overlay').classList.remove('active');
  document.getElementById('gameoverScreen').classList.remove('active');
  document.getElementById('hud').classList.remove('hidden');

  const isMobile = /Mobi|Android|Touch/i.test(navigator.userAgent) || window.innerWidth < 600;
  if (isMobile) document.getElementById('mobileControls').classList.remove('hidden');

  initGame();
  state = 'playing';
  if (animId) cancelAnimationFrame(animId);
  loop();
}

function goMenu() {
  state = 'menu';
  document.getElementById('gameoverScreen').classList.remove('active');
  document.getElementById('overlay').classList.add('active');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('mobileControls').classList.add('hidden');
  updateBestScore();
}

// ──────────────────────────────────────────────
// HUD UPDATE
// ──────────────────────────────────────────────
function updateHUD() {
  document.getElementById('hudScore').textContent = Math.floor(score).toLocaleString();
  document.getElementById('hudDist').textContent  = Math.floor(distance) + ' m';
  document.getElementById('speedFill').style.width  = Math.min((gameSpeed/MAX_SPEED)*100, 100) + '%';
  document.getElementById('nitroFill').style.width  = (nitro/NITRO_MAX*100) + '%';

  const liveStr = '❤️'.repeat(lives) + '🖤'.repeat(LIVES_MAX - lives);
  document.getElementById('hudLives').textContent = liveStr;

  const comboWrap = document.getElementById('comboWrap');
  if (combo > 1 && comboTimer > 0) {
    comboWrap.classList.remove('hidden');
    document.getElementById('comboText').textContent = `COMBO ×${combo}`;
  } else {
    comboWrap.classList.add('hidden');
  }
}

// ──────────────────────────────────────────────
// BEST SCORE
// ──────────────────────────────────────────────
function getBest() { return parseInt(localStorage.getItem('nitrorush_best') || '0'); }
function setBest(s) { localStorage.setItem('nitrorush_best', Math.floor(s)); }

function updateBestScore() {
  const best = getBest();
  if (!best) return;
  const el = document.getElementById('bestScoreWrap');
  if (el) el.textContent = `🏆 BEST: ${best.toLocaleString()}`;
}
updateBestScore();

// ──────────────────────────────────────────────
// GAME-OVER SCREEN
// ──────────────────────────────────────────────
function showGameOver() {
  state = 'gameover';
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('mobileControls').classList.add('hidden');

  const best = getBest();
  if (score > best) setBest(score);

  document.getElementById('goDistance').textContent = `📍 ${Math.floor(distance)} m`;
  document.getElementById('goScore').textContent    = Math.floor(score).toLocaleString();

  const newBest = score > best;
  document.getElementById('goBest').textContent = newBest
    ? '🎉 NEW BEST SCORE!'
    : `🏆 BEST: ${Math.max(best, Math.floor(score)).toLocaleString()}`;

  // medals
  let medal = '';
  if (distance > 3000) medal = '🏅🥇🏅';
  else if (distance > 1500) medal = '🥇';
  else if (distance > 700)  medal = '🥈';
  else if (distance > 300)  medal = '🥉';
  document.getElementById('medalRow').textContent = medal;

  document.getElementById('gameoverScreen').classList.add('active');
  updateBestScore();
}

// ──────────────────────────────────────────────
// MAIN GAME LOOP
// ──────────────────────────────────────────────
let lastTime = 0;
function loop(ts = 0) {
  if (state !== 'playing') return;
  animId = requestAnimationFrame(loop);

  const dt = Math.min((ts - lastTime) / 16.67, 3);
  lastTime = ts;

  // ── Speed control
  const nitroBoost = keys.ArrowUp && nitro > 0;
  const braking    = keys.ArrowDown;

  if (nitroBoost) {
    gameSpeed = Math.min(gameSpeed + ACCEL * 4 * dt, MAX_SPEED);
    nitro     = Math.max(nitro - NITRO_DRAIN * dt, 0);
    if (nitro <= 0) {
      document.getElementById('nitroFlash').classList.add('hidden');
    } else {
      const nf = document.getElementById('nitroFlash');
      nf.classList.remove('hidden');
      void nf.offsetWidth; // restart animation
    }
  } else {
    nitro = Math.min(nitro + NITRO_REGEN * dt, NITRO_MAX);
    document.getElementById('nitroFlash').classList.add('hidden');
  }

  if (braking) gameSpeed = Math.max(gameSpeed - .2 * dt, 1);
  else if (!nitroBoost) {
    // natural accel over time
    const target = BASE_SPEED + (performance.now() - startTime) / 25000 * (MAX_SPEED - BASE_SPEED);
    gameSpeed = Math.min(gameSpeed + ACCEL * dt, Math.min(target, MAX_SPEED));
  }

  const effectiveSpeed = slowActive ? gameSpeed * .55 : gameSpeed;

  // ── Timers
  if (invincible) { invTimer -= dt; if (invTimer <= 0) invincible = false; }
  if (shield)     { shieldTimer -= dt; if (shieldTimer <= 0) shield = false; }
  if (x2Active)   { x2Timer -= dt; if (x2Timer <= 0) x2Active = false; }
  if (slowActive) { slowTimer -= dt; if (slowActive && slowTimer <= 0) slowActive = false; }
  if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }

  // ── Scoring
  const mult = x2Active ? 2 : 1;
  const comboMult = combo > 2 ? 1 + (combo - 2) * .15 : 1;
  score    += effectiveSpeed * .1 * mult * comboMult * dt;
  distance += effectiveSpeed * .05 * dt;

  // ── Player lerp
  player.x += (player.targetX - player.x) * .18 * dt;
  player.skew *= .88;

  // ── Background
  bgOffset += effectiveSpeed;

  // ── Exhaust
  spawnExhaust(player.x, player.y, effectiveSpeed, nitroBoost ? '#ff2d78' : '#00f5ff');

  // ── Spawn traffic & powerups
  spawnTraffic(effectiveSpeed);
  spawnPowerUp(effectiveSpeed);

  // ── Collisions — traffic
  if (!invincible && !shield) {
    for (let i = traffic.length - 1; i >= 0; i--) {
      const t = traffic[i];
      if (rectsOverlap(player.x, player.y, CAR_W-6, CAR_H-10, t.x, t.y, CAR_W-6, CAR_H-10)) {
        traffic.splice(i, 1);
        spawnParticles(player.x, player.y, '#ff2d78', 20);
        spawnParticles(t.x, t.y, t.cfg.body, 15);
        lives--;
        combo = 0;
        invincible = true; invTimer = 120;
        addPopup(player.x, player.y - 60, lives > 0 ? '💥 CRASH!' : '💥 BOOM!', '#ff2d78');
        if (lives <= 0) {
          setTimeout(showGameOver, 400);
          return;
        }
      }
    }
  }

  // ── Collisions — power-ups
  for (let i = powerUps.length - 1; i >= 0; i--) {
    const p = powerUps[i];
    if (rectsOverlap(player.x, player.y, CAR_W+10, CAR_H+10, p.x, p.y, 48, 48)) {
      powerUps.splice(i, 1);
      spawnParticles(p.x, p.y, p.color, 14);
      activatePowerUp(p.type, p.color);
    }
  }

  // ── UPDATE PARTICLES
  updateParticles();

  // ════════════ RENDER ════════════
  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0,   '#020410');
  sky.addColorStop(.5,  '#060918');
  sky.addColorStop(1,   '#0d1328');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  drawStars(bgOffset);
  drawBuildings(effectiveSpeed);
  drawRoad(effectiveSpeed);
  drawSkidMarks();
  drawSpeedLines(effectiveSpeed);

  drawTraffic(effectiveSpeed);
  drawPowerUps(effectiveSpeed);
  drawParticles();
  drawPopups();

  // ── Player car
  if (braking && !nitroBoost) addSkidMark(player.x, player.y + 40);

  if (!invincible || Math.floor(ts / 80) % 2 === 0) {
    drawCar(ctx, player.x, player.y, CAR_CONFIGS[selectedCar], CAR_W, CAR_H, true, player.skew);
  }
  if (shield) drawShield(player.x, player.y, 60);

  // ── Vignette
  const vig = ctx.createRadialGradient(W/2, H/2, H*.35, W/2, H/2, H*.85);
  vig.addColorStop(0,   'transparent');
  vig.addColorStop(1,   'rgba(0,0,0,.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  updateHUD();
}

// ──────────────────────────────────────────────
// POWER-UP ACTIVATION
// ──────────────────────────────────────────────
function activatePowerUp(type, color) {
  const msgs = { nitro:'⚡ NITRO FULL!', shield:'🛡 SHIELD!', x2:'✕2 SCORE!', slow:'🐢 SLOW MO!' };
  addPopup(player.x, player.y - 80, msgs[type], color);
  spawnParticles(player.x, player.y, color, 20);

  switch(type) {
    case 'nitro':  nitro = NITRO_MAX; break;
    case 'shield': shield = true; shieldTimer = 300; break;
    case 'x2':    x2Active = true; x2Timer = 400; break;
    case 'slow':   slowActive = true; slowTimer = 300; break;
  }
  score += 500 * (x2Active ? 2 : 1);
}

// ──────────────────────────────────────────────
// BOOT
// ──────────────────────────────────────────────
// Draw idle background loop on menu
(function menuLoop() {
  if (state !== 'menu') return;
  requestAnimationFrame(menuLoop);
  bgOffset += 3;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#020410');
  sky.addColorStop(1, '#0d1328');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  drawStars(bgOffset);
  drawBuildings(3);
  drawRoad(3);
})();
