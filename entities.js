import { MAP, MAP_WIDTH, MAP_HEIGHT } from './map.js';

const PATROL_SPEED  = 1.2;
const ALERT_SPEED   = 2.0;
const ATTACK_RANGE  = 10.0;
const ATTACK_RATE   = 1.5;  // seconds between attacks
const ALERT_DELAY   = 0.3;  // seconds of LoS before attacking
const LOS_GRACE     = 0.8;  // seconds before giving up after losing LoS
const AABB_RADIUS   = 0.35;

export const EnemyState = { PATROL: 0, ALERT: 1, ATTACK: 2, DEAD: 3 };

function hasLineOfSight(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const dist = Math.sqrt(dx*dx + dy*dy);
  const steps = Math.ceil(dist / 0.1);
  const sx = dx / steps, sy = dy / steps;
  for (let i = 1; i < steps; i++) {
    const mx = Math.floor(ax + sx * i);
    const my = Math.floor(ay + sy * i);
    if (mx < 0 || mx >= MAP_WIDTH || my < 0 || my >= MAP_HEIGHT) return false;
    if (MAP[my][mx] > 0) return false;
  }
  return true;
}

function solidAt(x, y) {
  const mx = Math.floor(x), my = Math.floor(y);
  if (mx < 0 || mx >= MAP_WIDTH || my < 0 || my >= MAP_HEIGHT) return true;
  return MAP[my][mx] > 0;
}

function moveWithSlide(x, y, dx, dy) {
  let nx = x + dx, ny = y + dy;
  const r = AABB_RADIUS;
  // Try full move
  if (!solidAt(nx - r, ny - r) && !solidAt(nx + r, ny - r) &&
      !solidAt(nx - r, ny + r) && !solidAt(nx + r, ny + r)) {
    return [nx, ny];
  }
  // Try X only
  let nnx = x + dx, nny = y;
  if (!solidAt(nnx - r, nny - r) && !solidAt(nnx + r, nny - r) &&
      !solidAt(nnx - r, nny + r) && !solidAt(nnx + r, nny + r)) {
    return [nnx, nny];
  }
  // Try Y only
  nnx = x; nny = y + dy;
  if (!solidAt(nnx - r, nny - r) && !solidAt(nnx + r, nny - r) &&
      !solidAt(nnx - r, nny + r) && !solidAt(nnx + r, nny + r)) {
    return [nnx, nny];
  }
  return [x, y];
}

export class Enemy {
  constructor(x, y, id) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.state = EnemyState.PATROL;
    this.health = 50;
    this.angle = Math.random() * Math.PI * 2;

    // Patrol waypoints — simple 4-point square around spawn
    const r = 1.5;
    this.waypoints = [
      { x: x + r, y: y },
      { x: x + r, y: y + r },
      { x: x,     y: y + r },
      { x: x,     y: y },
    ];
    this.waypointIdx = 0;

    // Timers
    this.alertTimer = 0;
    this.attackTimer = 0;
    this.losGraceTimer = 0;  // how long since last LoS
    this.animTimer = 0;
    this.animFrame = 0; // 0=idle, 1=walk1, 2=walk2, 3=attack

    // Hit flash
    this.hitFlash = 0;
  }

  get isDead() { return this.state === EnemyState.DEAD; }

  update(dt, player, audioSystem, projectiles) {
    if (this.isDead) return;

    this.animTimer += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt * 5);

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    const hasLoS = dist < 20 && hasLineOfSight(this.x, this.y, player.x, player.y);

    switch (this.state) {
      case EnemyState.PATROL:
        this._doPatrol(dt);
        if (hasLoS) {
          this.state = EnemyState.ALERT;
          this.alertTimer = 0;
        }
        break;

      case EnemyState.ALERT:
        this.animFrame = this.animTimer % 0.4 < 0.2 ? 1 : 2;
        if (hasLoS) {
          this.losGraceTimer = LOS_GRACE;
          this.alertTimer += dt;
          // Chase player
          this.angle = Math.atan2(dy, dx);
          const alertSpeed = ALERT_SPEED * dt;
          const [anx, any] = moveWithSlide(this.x, this.y, Math.cos(this.angle) * alertSpeed, Math.sin(this.angle) * alertSpeed);
          this.x = anx; this.y = any;
          if (this.alertTimer >= ALERT_DELAY) {
            this.state = EnemyState.ATTACK;
            this.attackTimer = ATTACK_RATE; // fire immediately on first contact
          }
        } else {
          this.losGraceTimer -= dt;
          if (this.losGraceTimer <= 0) {
            this.alertTimer = 0;
            this.state = EnemyState.PATROL;
          }
        }
        break;

      case EnemyState.ATTACK:
        this.angle = Math.atan2(dy, dx);
        this.attackTimer += dt;

        if (hasLoS) {
          this.losGraceTimer = LOS_GRACE;
        } else {
          this.losGraceTimer -= dt;
          if (this.losGraceTimer <= 0) {
            this.state = EnemyState.ALERT;
            this.alertTimer = 0;
            break;
          }
        }

        // Always close distance toward player
        if (dist > 1.5) {
          const chaseSpeed = ALERT_SPEED * dt;
          const [cnx, cny] = moveWithSlide(this.x, this.y, Math.cos(this.angle) * chaseSpeed, Math.sin(this.angle) * chaseSpeed);
          this.x = cnx; this.y = cny;
        }

        // Fire when in range and has LoS
        if (this.attackTimer >= ATTACK_RATE && hasLoS && dist < ATTACK_RANGE) {
          this.attackTimer = 0;
          this.animFrame = 3;
          if (projectiles) {
            const spread = (Math.random() - 0.5) * 0.08;
            const fireAngle = Math.atan2(dy, dx) + spread;
            projectiles.push({
              x: this.x, y: this.y,
              vx: Math.cos(fireAngle) * 9,
              vy: Math.sin(fireAngle) * 9,
              damage: 8 + Math.floor(Math.random() * 8),
              alive: true,
            });
          }
          if (audioSystem) audioSystem.play('enemyShoot');
        } else if (this.animTimer % 0.6 < 0.3) {
          this.animFrame = 3;
        } else {
          this.animFrame = 0;
        }
        break;
    }
  }

  _doPatrol(dt) {
    const wp = this.waypoints[this.waypointIdx];
    const dx = wp.x - this.x;
    const dy = wp.y - this.y;
    const dist = Math.sqrt(dx*dx + dy*dy);

    if (dist < 0.15) {
      this.waypointIdx = (this.waypointIdx + 1) % this.waypoints.length;
    } else {
      this.angle = Math.atan2(dy, dx);
      const speed = PATROL_SPEED * dt;
      const [nx, ny] = moveWithSlide(this.x, this.y, Math.cos(this.angle) * speed, Math.sin(this.angle) * speed);
      this.x = nx; this.y = ny;
    }

    this.animFrame = this.animTimer % 0.6 < 0.3 ? 1 : 2;
  }

  takeDamage(amount, audioSystem) {
    if (this.isDead) return;
    this.health -= amount;
    this.hitFlash = 1.0;
    if (audioSystem) audioSystem.play('enemyHit');
    if (this.health <= 0) {
      this.state = EnemyState.DEAD;
      if (audioSystem) audioSystem.play('enemyDeath');
    }
    // Aggro on hit
    if (this.state === EnemyState.PATROL) {
      this.state = EnemyState.ALERT;
      this.alertTimer = 0;
    }
  }
}
