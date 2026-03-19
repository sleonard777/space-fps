import { MAP, MAP_WIDTH, MAP_HEIGHT, PLAYER_START, ENEMY_SPAWNS, resetDoors } from './map.js';
import { TextureCache } from './textures.js';
import { Raycaster, SCREEN_W, SCREEN_H } from './raycaster.js';
import { SpriteRenderer } from './sprites.js';
import { Enemy } from './entities.js';
import { WeaponSystem } from './weapons.js';
import { HUD } from './hud.js';
import { AudioSystem } from './audio.js';

// ---- Constants ----
const MOVE_SPEED  = 3.0;
const ROT_SPEED   = 2.5;
const MOUSE_SENS  = 0.002;
const TOUCH_SENS  = 0.005;
const AABB_RADIUS = 0.28;
const PLANE_LEN   = Math.tan(33 * Math.PI / 180);

// ---- DOM ----
const gameContainer   = document.getElementById('game-container');
const gameCanvas      = document.getElementById('game-canvas');
const hudCanvas       = document.getElementById('hud-canvas');
const minimapCanvas   = document.getElementById('minimap-canvas');
const minimapContainer = document.getElementById('minimap-container');
const startScreen     = document.getElementById('start-screen');
const startBtn        = document.getElementById('start-btn');
const overlayScreen   = document.getElementById('overlay-screen');
const overlayMsg      = document.getElementById('overlay-message');
const overlaySub      = document.getElementById('overlay-sub');
const bloodCanvas     = document.getElementById('blood-canvas');
const bloodCtx        = bloodCanvas.getContext('2d');
const gameCtx         = gameCanvas.getContext('2d');
const hudCtx          = hudCanvas.getContext('2d');
const mmCtx           = minimapCanvas.getContext('2d');
const lookZone        = document.getElementById('look-zone');

// ---- Viewport scaling ----
function scaleToViewport() {
  // Use visualViewport on iOS Safari to handle the URL bar correctly
  const vp = window.visualViewport || { width: window.innerWidth, height: window.innerHeight };
  const scale = Math.min(vp.width / 800, vp.height / 600);
  const left  = (vp.width  - 800 * scale) / 2;
  const top   = (vp.height - 600 * scale) / 2;
  gameContainer.style.transform = `scale(${scale})`;
  gameContainer.style.left = left + 'px';
  gameContainer.style.top  = top  + 'px';
}
scaleToViewport();
window.addEventListener('resize', scaleToViewport);
if (window.visualViewport) window.visualViewport.addEventListener('resize', scaleToViewport);

// ---- Player state ----
function makePlayer(start) {
  const angle = start.angle;
  return {
    x: start.x, y: start.y, angle,
    dirX: Math.cos(angle), dirY: Math.sin(angle),
    planeX: -Math.sin(angle) * PLANE_LEN,
    planeY:  Math.cos(angle) * PLANE_LEN,
    health: 100, maxHealth: 100, hitFlash: 0,
  };
}

// ---- Input ----
const keys = {};
let mouseDeltaX   = 0;
let pointerLocked = false;
let showMinimap   = false;
let isFiring      = false;

// D-pad state (touch)
const dpad = { forward: false, back: false, left: false, right: false };
let lookPid = null, lookLastX = 0;

// ---- Keyboard ----
document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Tab')    { e.preventDefault(); showMinimap = !showMinimap; updateMinimapVisibility(); }
  if (e.code === 'Digit1') weapon.switchTo('pistol');
  if (e.code === 'Digit2') weapon.switchTo('shotgun');
  if (e.code === 'KeyE'   && gameState === 'playing') tryOpenDoor();
  if (e.code === 'Enter'  && (gameState === 'dead' || gameState === 'win')) restartGame();
});
document.addEventListener('keyup', e => { keys[e.code] = false; });
document.addEventListener('mousemove', e => { if (pointerLocked) mouseDeltaX += e.movementX; });
document.addEventListener('mousedown', e => { if (e.button === 0 && pointerLocked) isFiring = true; });
document.addEventListener('mouseup',   e => { if (e.button === 0) isFiring = false; });
document.addEventListener('wheel',     e => { e.deltaY < 0 ? weapon.switchPrev() : weapon.switchNext(); });
document.addEventListener('pointerlockchange', () => { pointerLocked = document.pointerLockElement === gameCanvas; });

// ---- Touch: D-pad (left side) ----
function dpadBtn(id, key) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    dpad[key] = true;
    try { el.setPointerCapture(e.pointerId); } catch(_) {}
  });
  el.addEventListener('pointerup',     () => { dpad[key] = false; });
  el.addEventListener('pointercancel', () => { dpad[key] = false; });
}
dpadBtn('dpad-up',    'forward');
dpadBtn('dpad-down',  'back');
dpadBtn('dpad-left',  'left');
dpadBtn('dpad-right', 'right');

// ---- Touch: look / camera (right zone) ----
lookZone.addEventListener('pointerdown', e => {
  if (lookPid !== null) return;
  lookPid = e.pointerId;
  try { lookZone.setPointerCapture(e.pointerId); } catch(_) {}
  lookLastX = e.clientX;
});
lookZone.addEventListener('pointermove', e => {
  if (e.pointerId !== lookPid) return;
  mouseDeltaX += (e.clientX - lookLastX) * (TOUCH_SENS / MOUSE_SENS);
  lookLastX = e.clientX;
});
function lookEnd(e) { if (e.pointerId === lookPid) lookPid = null; }
lookZone.addEventListener('pointerup',     lookEnd);
lookZone.addEventListener('pointercancel', lookEnd);

// ---- Touch: action buttons ----
function mobileBtn(id, down, up) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); down && down(); });
  if (up) el.addEventListener('pointerup',     e => up());
  if (up) el.addEventListener('pointercancel', e => up());
}
mobileBtn('fire-btn',     () => { isFiring = true; },  () => { isFiring = false; });
mobileBtn('interact-btn', () => { if (gameState === 'playing') tryOpenDoor(); });
mobileBtn('wpn-btn',      () => { weapon.switchNext(); });
mobileBtn('minimap-btn',  () => { showMinimap = !showMinimap; updateMinimapVisibility(); });

function updateMinimapVisibility() {
  minimapContainer.classList.toggle('hidden', !showMinimap);
}

// ---- Tap-to-restart (mobile) ----
overlayScreen.addEventListener('pointerdown', () => {
  if (gameState === 'dead' || gameState === 'win') restartGame();
});

// ---- Collision ----
function solidAt(x, y) {
  const mx = Math.floor(x), my = Math.floor(y);
  if (mx < 0 || mx >= MAP_WIDTH || my < 0 || my >= MAP_HEIGHT) return true;
  return MAP[my][mx] > 0;
}

function movePlayer(player, dx, dy) {
  const r = AABB_RADIUS;
  let nx = player.x + dx, ny = player.y + dy;
  if (!solidAt(nx-r,ny-r)&&!solidAt(nx+r,ny-r)&&!solidAt(nx-r,ny+r)&&!solidAt(nx+r,ny+r)) { player.x=nx; player.y=ny; return; }
  nx = player.x+dx; ny = player.y;
  if (!solidAt(nx-r,ny-r)&&!solidAt(nx+r,ny-r)&&!solidAt(nx-r,ny+r)&&!solidAt(nx+r,ny+r)) { player.x=nx; return; }
  nx = player.x; ny = player.y+dy;
  if (!solidAt(nx-r,ny-r)&&!solidAt(nx+r,ny-r)&&!solidAt(nx-r,ny+r)&&!solidAt(nx+r,ny+r)) { player.y=ny; }
}

// ---- Doors ----
const DOOR_REACH = 1.8;

function findNearbyDoor(p) {
  const checks = [
    [Math.floor(p.x + p.dirX * DOOR_REACH), Math.floor(p.y + p.dirY * DOOR_REACH)],
    [Math.floor(p.x)+1, Math.floor(p.y)],
    [Math.floor(p.x)-1, Math.floor(p.y)],
    [Math.floor(p.x),   Math.floor(p.y)+1],
    [Math.floor(p.x),   Math.floor(p.y)-1],
  ];
  for (const [mx, my] of checks) {
    if (mx < 0 || mx >= MAP_WIDTH || my < 0 || my >= MAP_HEIGHT) continue;
    if (MAP[my][mx] === 3) {
      const dx = (mx+0.5)-p.x, dy = (my+0.5)-p.y;
      if (dx*dx + dy*dy < DOOR_REACH*DOOR_REACH) return { mx, my };
    }
  }
  return null;
}

function tryOpenDoor() {
  const door = findNearbyDoor(player);
  if (!door) return;
  MAP[door.my][door.mx] = 0;
  const neighbors = [[door.mx+1,door.my],[door.mx-1,door.my],[door.mx,door.my+1],[door.mx,door.my-1]];
  for (const [nx, ny] of neighbors) {
    if (nx >= 0 && nx < MAP_WIDTH && ny >= 0 && ny < MAP_HEIGHT && MAP[ny][nx] === 3)
      MAP[ny][nx] = 0;
  }
  if (audio) audio.play('pistol');
}

function updatePlayerAngle(player, delta) {
  player.angle += delta;
  player.dirX   = Math.cos(player.angle);
  player.dirY   = Math.sin(player.angle);
  player.planeX = -Math.sin(player.angle) * PLANE_LEN;
  player.planeY =  Math.cos(player.angle) * PLANE_LEN;
}

// ---- Blood drip animation ----
class BloodAnimation {
  constructor() {
    this._drops = Array.from({ length: 36 }, () => this._newDrop(true));
    this._raf   = null;
    this._running = false;
    this._last  = 0;
  }
  _newDrop(randomY = false) {
    return {
      x: Math.random() * 840 - 20,
      len: randomY ? Math.random() * 380 : 0,
      maxLen: 160 + Math.random() * 360,
      speed:  30  + Math.random() * 80,
      r:      4   + Math.random() * 9,
    };
  }
  start() {
    if (this._running) return;
    this._running = true;
    this._last = performance.now();
    this._tick();
  }
  stop() {
    this._running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
    bloodCtx.clearRect(0, 0, 800, 600);
  }
  _tick() {
    if (!this._running) return;
    this._raf = requestAnimationFrame(() => this._tick());
    const now = performance.now();
    const dt  = Math.min((now - this._last) / 1000, 0.05);
    this._last = now;
    this._draw(dt);
  }
  _draw(dt) {
    // Dark background with slight transparency so text shows through
    bloodCtx.fillStyle = 'rgba(4, 0, 0, 0.88)';
    bloodCtx.fillRect(0, 0, 800, 600);

    for (const d of this._drops) {
      d.len += d.speed * dt;
      if (d.len > d.maxLen) Object.assign(d, this._newDrop());

      // Body gradient: dark crimson → bright blood red
      const grad = bloodCtx.createLinearGradient(d.x, 0, d.x, d.len);
      grad.addColorStop(0,   'rgba(50,  0,   0,  0.95)');
      grad.addColorStop(0.4, 'rgba(120, 0,   0,  0.9)');
      grad.addColorStop(1,   'rgba(200, 10,  0,  0.85)');
      bloodCtx.fillStyle = grad;

      // Drip body
      if (d.len > d.r) {
        bloodCtx.fillRect(d.x - d.r, 0, d.r * 2, d.len - d.r);
      }
      // Teardrop bulge at tip
      bloodCtx.beginPath();
      bloodCtx.ellipse(d.x, Math.max(d.r, d.len - d.r * 0.5), d.r * 1.5, d.r * 2, 0, 0, Math.PI * 2);
      bloodCtx.fill();
    }

    // Retro scanlines
    bloodCtx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 0; y < 600; y += 3) bloodCtx.fillRect(0, y, 800, 1);
  }
}

// ---- Game state ----
let textures, raycaster, spriteRenderer, weapon, hud, audio;
let player, enemies;
let gameState   = 'start';
let lastTime    = 0;
let kills       = 0;
let doorNearby  = false;
let projectiles = [];
const bloodAnim = new BloodAnimation();

function init() {
  textures       = new TextureCache();
  textures.init();
  raycaster      = new Raycaster(textures);
  spriteRenderer = new SpriteRenderer(textures);
  weapon         = new WeaponSystem();
  hud            = new HUD(textures);
  audio          = new AudioSystem();
  resetGame();
}

function resetGame() {
  player      = makePlayer(PLAYER_START);
  enemies     = ENEMY_SPAWNS.map((s, i) => new Enemy(s.x, s.y, i));
  kills       = 0;
  weapon      = new WeaponSystem();
  projectiles = [];
  overlayScreen.classList.add('hidden');
  overlayScreen.classList.remove('win');
  bloodAnim.stop();
}

function restartGame() {
  resetDoors();
  resetGame();
  gameState = 'playing';
  lastTime  = performance.now();
  requestAnimationFrame(loop);
}

function startGame() {
  if (gameState === 'playing') return;
  startScreen.classList.add('hidden');
  document.getElementById('mobile-controls').classList.add('active');
  gameState = 'playing';
  audio.init().then(() => {});
  // Only request pointer lock on desktop (pointer: fine)
  if (window.matchMedia('(pointer: fine)').matches) {
    gameCanvas.requestPointerLock();
  }
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

// ---- Main loop ----
function loop(now) {
  if (gameState !== 'playing') return;
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function update(dt) {
  player.hitFlash = Math.max(0, player.hitFlash - dt * 5);

  // ---- Rotation ----
  let rotDelta = 0;
  if (keys['ArrowLeft'])  rotDelta -= ROT_SPEED * dt;
  if (keys['ArrowRight']) rotDelta += ROT_SPEED * dt;
  if (mouseDeltaX !== 0) { rotDelta += mouseDeltaX * MOUSE_SENS; mouseDeltaX = 0; }
  if (rotDelta !== 0) updatePlayerAngle(player, rotDelta);

  // ---- Movement ----
  let isMoving = false;
  const ms = MOVE_SPEED * dt;

  // Keyboard + D-pad
  if (keys['KeyW'] || keys['ArrowUp']   || dpad.forward) { movePlayer(player,  player.dirX * ms,                player.dirY * ms);              isMoving = true; }
  if (keys['KeyS'] || keys['ArrowDown'] || dpad.back)    { movePlayer(player, -player.dirX * ms,               -player.dirY * ms);              isMoving = true; }
  if (keys['KeyA']                      || dpad.left)    { movePlayer(player, -player.planeX / PLANE_LEN * ms, -player.planeY / PLANE_LEN * ms); isMoving = true; }
  if (keys['KeyD']                      || dpad.right)   { movePlayer(player,  player.planeX / PLANE_LEN * ms,  player.planeY / PLANE_LEN * ms); isMoving = true; }

  audio.updateFootsteps(dt, player, isMoving);

  // ---- Weapon ----
  weapon.update(dt);
  if (isFiring) weapon.fire(player, enemies, audio);

  // ---- Enemies ----
  for (const e of enemies) e.update(dt, player, audio, projectiles);

  // ---- Projectiles ----
  for (const p of projectiles) {
    if (!p.alive) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const mx = Math.floor(p.x), my = Math.floor(p.y);
    if (mx < 0 || mx >= MAP_WIDTH || my < 0 || my >= MAP_HEIGHT || MAP[my][mx] > 0) {
      p.alive = false; continue;
    }
    const dx = p.x - player.x, dy = p.y - player.y;
    if (dx*dx + dy*dy < 0.25*0.25) {
      p.alive = false;
      player.health = Math.max(0, player.health - p.damage);
      player.hitFlash = 0.4;
      if (audio) audio.play('playerHit');
    }
  }
  projectiles = projectiles.filter(p => p.alive);

  kills      = enemies.filter(e => e.isDead).length;
  doorNearby = findNearbyDoor(player) !== null;

  // ---- Win ----
  if (kills >= enemies.length) {
    gameState = 'win';
    overlayScreen.classList.remove('hidden');
    overlayScreen.classList.add('win');
    overlayMsg.textContent = 'CONGRATULATIONS CHEESE DICK';
    overlaySub.textContent = 'All aliens eliminated — tap or press ENTER to play again';
    bloodAnim.start();
    return;
  }

  // ---- Death ----
  if (player.health <= 0) {
    player.health = 0;
    gameState = 'dead';
    overlayScreen.classList.remove('hidden');
    overlayScreen.classList.remove('win');
    overlayMsg.textContent = 'YOU DIED';
    overlaySub.textContent = 'Tap screen or press ENTER to try again';
    return;
  }

  hud.update(dt, player);
}

function renderProjectiles(ctx, player, projectiles, zBuffer) {
  for (const p of projectiles) {
    const dx = p.x - player.x, dy = p.y - player.y;
    const invDet    = 1.0 / (player.planeX * player.dirY - player.dirX * player.planeY);
    const transformX = invDet * ( player.dirY  * dx - player.dirX  * dy);
    const transformY = invDet * (-player.planeY * dx + player.planeX * dy);
    if (transformY <= 0.1) continue;
    const screenX = Math.floor((SCREEN_W / 2) * (1 + transformX / transformY));
    const screenY = Math.floor(SCREEN_H / 2);
    if (screenX < 0 || screenX >= SCREEN_W) continue;
    if (zBuffer[screenX] < transformY) continue;
    const size = Math.max(3, Math.floor(18 / transformY));
    const grd = ctx.createRadialGradient(screenX, screenY, 0, screenX, screenY, size * 2.2);
    grd.addColorStop(0,    'rgba(255,255,180,1)');
    grd.addColorStop(0.25, 'rgba(255,120,0,0.9)');
    grd.addColorStop(0.6,  'rgba(220,30,0,0.5)');
    grd.addColorStop(1,    'rgba(180,0,0,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(screenX, screenY, size * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw() {
  raycaster.render(gameCtx, player);
  spriteRenderer.render(gameCtx, player, enemies, raycaster.zBuffer);
  renderProjectiles(gameCtx, player, projectiles, raycaster.zBuffer);
  hud.render(hudCtx, player, weapon, kills, enemies.length, doorNearby);
  if (showMinimap) hud.renderMinimap(mmCtx, player, enemies, MAP, MAP_WIDTH, MAP_HEIGHT);
}

// ---- Bootstrap ----
init();
startBtn.addEventListener('pointerdown', e => { e.preventDefault(); startGame(); });
