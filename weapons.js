import { MAP, MAP_WIDTH, MAP_HEIGHT } from './map.js';

function castRay(ox, oy, angle) {
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  let mapX = Math.floor(ox);
  let mapY = Math.floor(oy);

  const deltaDistX = Math.abs(dirX) < 1e-20 ? 1e30 : Math.abs(1 / dirX);
  const deltaDistY = Math.abs(dirY) < 1e-20 ? 1e30 : Math.abs(1 / dirY);

  let stepX, stepY, sideDistX, sideDistY;
  if (dirX < 0) { stepX = -1; sideDistX = (ox - mapX) * deltaDistX; }
  else           { stepX =  1; sideDistX = (mapX + 1 - ox) * deltaDistX; }
  if (dirY < 0) { stepY = -1; sideDistY = (oy - mapY) * deltaDistY; }
  else           { stepY =  1; sideDistY = (mapY + 1 - oy) * deltaDistY; }

  for (let i = 0; i < 100; i++) {
    if (sideDistX < sideDistY) { sideDistX += deltaDistX; mapX += stepX; }
    else                        { sideDistY += deltaDistY; mapY += stepY; }
    if (mapX < 0 || mapX >= MAP_WIDTH || mapY < 0 || mapY >= MAP_HEIGHT) return null;
    if (MAP[mapY][mapX] > 0) return null; // hit wall
    // return hit position info for enemy checking
  }
  return null;
}

// Check if a ray from (ox,oy) at angle hits any enemy before a wall
function rayHitEnemy(ox, oy, angle, enemies) {
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);

  // Step along ray, check for enemy proximity
  const MAX_DIST = 20;
  for (let t = 0.1; t < MAX_DIST; t += 0.05) {
    const rx = ox + dirX * t;
    const ry = oy + dirY * t;
    const mx = Math.floor(rx), my = Math.floor(ry);
    if (mx < 0 || mx >= MAP_WIDTH || my < 0 || my >= MAP_HEIGHT) break;
    if (MAP[my][mx] > 0) break; // hit wall

    for (const enemy of enemies) {
      if (enemy.isDead) continue;
      const ex = enemy.x - rx;
      const ey = enemy.y - ry;
      if (ex*ex + ey*ey < 0.3 * 0.3) {
        return { enemy, dist: t };
      }
    }
  }
  return null;
}

export class WeaponSystem {
  constructor() {
    this.weapons = {
      pistol:  { name: 'PISTOL',  damage: 15, cooldown: 0.25, pellets: 1, spread: 0,    ammo: 50, maxAmmo: 50 },
      shotgun: { name: 'SHOTGUN', damage: 12, cooldown: 0.90, pellets: 7, spread: 0.08, ammo: 20, maxAmmo: 20 },
    };
    this.current = 'pistol';
    this.cooldownTimer = 0;
    this.recoilProgress = 0; // 0=idle, 1=max recoil
    this.recoilDir = 1;
  }

  get weapon() { return this.weapons[this.current]; }

  switchTo(name) {
    if (this.weapons[name]) this.current = name;
  }

  switchNext() {
    const keys = Object.keys(this.weapons);
    const idx = keys.indexOf(this.current);
    this.current = keys[(idx + 1) % keys.length];
  }

  switchPrev() {
    const keys = Object.keys(this.weapons);
    const idx = keys.indexOf(this.current);
    this.current = keys[(idx - 1 + keys.length) % keys.length];
  }

  update(dt) {
    if (this.cooldownTimer > 0) this.cooldownTimer -= dt;

    // Recoil animation
    if (this.recoilProgress > 0) {
      this.recoilProgress -= dt * 6;
      if (this.recoilProgress < 0) this.recoilProgress = 0;
    }
  }

  fire(player, enemies, audioSystem) {
    const w = this.weapon;
    if (this.cooldownTimer > 0 || w.ammo <= 0) return false;

    this.cooldownTimer = w.cooldown;
    w.ammo--;
    this.recoilProgress = 1.0;

    if (audioSystem) audioSystem.play(this.current === 'pistol' ? 'pistol' : 'shotgun');

    // Hitscan rays
    const baseAngle = player.angle;
    for (let p = 0; p < w.pellets; p++) {
      const spread = (Math.random() - 0.5) * 2 * w.spread;
      const angle = baseAngle + spread;
      const result = rayHitEnemy(player.x, player.y, angle, enemies);
      if (result) {
        result.enemy.takeDamage(w.damage, audioSystem);
      }
    }
    return true;
  }

  addAmmo(type, amount) {
    if (this.weapons[type]) {
      this.weapons[type].ammo = Math.min(this.weapons[type].maxAmmo, this.weapons[type].ammo + amount);
    }
  }
}
