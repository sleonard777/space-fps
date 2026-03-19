import { SCREEN_W, SCREEN_H } from './raycaster.js';

const HUD_H = 120;
const BAR_W = 200;
const BAR_H = 18;

export class HUD {
  constructor(textures) {
    this.textures = textures;
    this._hitFlashAlpha = 0;
  }

  update(dt, player) {
    if (player.hitFlash > 0) {
      this._hitFlashAlpha = player.hitFlash;
    } else {
      this._hitFlashAlpha = Math.max(0, this._hitFlashAlpha - dt * 3);
    }
  }

  render(ctx, player, weapon, kills, totalEnemies, doorNearby) {
    ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);

    // ---- Hit flash red overlay ----
    if (this._hitFlashAlpha > 0) {
      ctx.fillStyle = `rgba(200, 0, 0, ${this._hitFlashAlpha * 0.35})`;
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    }

    // ---- Bottom HUD panel background ----
    const panelY = SCREEN_H - HUD_H;
    const grad = ctx.createLinearGradient(0, panelY, 0, SCREEN_H);
    grad.addColorStop(0, 'rgba(0,5,15,0)');
    grad.addColorStop(0.2, 'rgba(0,5,15,0.7)');
    grad.addColorStop(1, 'rgba(0,5,15,0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, panelY, SCREEN_W, HUD_H);

    // ---- Health bar ----
    const healthPct = player.health / player.maxHealth;
    const hBarX = 20, hBarY = SCREEN_H - 80;

    // Label
    ctx.fillStyle = '#667';
    ctx.font = '11px "Courier New"';
    ctx.fillText('INTEGRITY', hBarX, hBarY - 4);

    // Background
    ctx.fillStyle = '#0a0a14';
    ctx.fillRect(hBarX, hBarY, BAR_W, BAR_H);
    ctx.strokeStyle = '#1a2030';
    ctx.lineWidth = 1;
    ctx.strokeRect(hBarX, hBarY, BAR_W, BAR_H);

    // Health color: green → yellow → red
    let hr, hg, hb;
    if (healthPct > 0.6) {
      hr = Math.floor((1 - healthPct) * 2.5 * 200);
      hg = 200;
      hb = 50;
    } else if (healthPct > 0.3) {
      hr = 220;
      hg = Math.floor(healthPct * 3.33 * 200);
      hb = 0;
    } else {
      hr = 220;
      hg = 0;
      hb = 0;
    }
    const fillW = Math.floor(BAR_W * healthPct);
    ctx.fillStyle = `rgb(${hr},${hg},${hb})`;
    ctx.fillRect(hBarX + 1, hBarY + 1, fillW - 2, BAR_H - 2);

    // Glow on fill
    if (fillW > 4) {
      const glow = ctx.createLinearGradient(hBarX, hBarY, hBarX, hBarY + BAR_H);
      glow.addColorStop(0, `rgba(${hr},${hg},${hb},0.5)`);
      glow.addColorStop(0.5, `rgba(${hr},${hg},${hb},0.15)`);
      glow.addColorStop(1, 'rgba(0,0,0,0.3)');
      ctx.fillStyle = glow;
      ctx.fillRect(hBarX + 1, hBarY + 1, fillW - 2, BAR_H - 2);
    }

    // HP number
    ctx.fillStyle = '#ccd';
    ctx.font = 'bold 14px "Courier New"';
    ctx.fillText(`${player.health}`, hBarX + BAR_W + 8, hBarY + 14);

    // ---- Ammo display ----
    const ammoX = 20, ammoY = SCREEN_H - 36;
    const w = weapon.weapon;
    ctx.fillStyle = '#556';
    ctx.font = '11px "Courier New"';
    ctx.fillText('AMMO', ammoX, ammoY - 3);
    ctx.fillStyle = w.ammo > 5 ? '#00bbff' : '#ff4422';
    ctx.font = 'bold 26px "Courier New"';
    ctx.fillText(`${w.ammo}`, ammoX, ammoY + 20);
    ctx.fillStyle = '#334';
    ctx.font = '11px "Courier New"';
    ctx.fillText(`/ ${w.maxAmmo}`, ammoX + 42, ammoY + 20);

    // ---- Weapon name ----
    ctx.fillStyle = '#00ccff';
    ctx.font = 'bold 13px "Courier New"';
    ctx.fillText(w.name, ammoX, SCREEN_H - 8);

    // ---- Weapon sprite (bottom center) ----
    const wSprite = this.textures.weaponSprites[weapon.current];
    if (wSprite) {
      const recoilOffset = Math.sin(weapon.recoilProgress * Math.PI) * 30;
      const wX = SCREEN_W / 2 - wSprite.width / 2;
      const wY = SCREEN_H - wSprite.height + recoilOffset;
      ctx.save();
      ctx.globalAlpha = 1.0;
      ctx.drawImage(wSprite, wX, wY);
      ctx.restore();
    }

    // ---- Kill counter (top right) ----
    const killX = SCREEN_W - 140, killY = 28;
    ctx.fillStyle = '#334';
    ctx.font = '11px "Courier New"';
    ctx.fillText('ALIENS KILLED', killX, killY - 6);
    ctx.fillStyle = kills >= totalEnemies ? '#33ff88' : '#cc3322';
    ctx.font = 'bold 22px "Courier New"';
    ctx.fillText(`${kills} / ${totalEnemies}`, killX, killY + 16);

    // ---- Crosshair ----
    const cx = SCREEN_W / 2, cy = SCREEN_H / 2;
    const gap = 6, len = 12;
    ctx.strokeStyle = 'rgba(0, 220, 255, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    // Horizontal
    ctx.moveTo(cx - gap - len, cy); ctx.lineTo(cx - gap, cy);
    ctx.moveTo(cx + gap, cy);       ctx.lineTo(cx + gap + len, cy);
    // Vertical
    ctx.moveTo(cx, cy - gap - len); ctx.lineTo(cx, cy - gap);
    ctx.moveTo(cx, cy + gap);       ctx.lineTo(cx, cy + gap + len);
    ctx.stroke();
    // Center dot
    ctx.fillStyle = 'rgba(0, 220, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.5, 0, Math.PI*2);
    ctx.fill();

    // ---- Door prompt ----
    if (doorNearby) {
      ctx.font = 'bold 15px "Courier New"';
      const label = '[ E ]  OPEN DOOR';
      const tw = ctx.measureText(label).width;
      const px = SCREEN_W / 2 - tw / 2;
      const py = SCREEN_H / 2 + 52;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(px - 10, py - 18, tw + 20, 26);
      ctx.fillStyle = '#00ddff';
      ctx.fillText(label, px, py);
    }
  }

  renderMinimap(mmCtx, player, enemies, map, mapW, mapH) {
    const mmW = 240, mmH = 240;
    const cellW = mmW / mapW, cellH = mmH / mapH;

    mmCtx.clearRect(0, 0, mmW, mmH);
    mmCtx.fillStyle = 'rgba(0,0,0,0.8)';
    mmCtx.fillRect(0, 0, mmW, mmH);

    // Walls
    for (let y = 0; y < mapH; y++) {
      for (let x = 0; x < mapW; x++) {
        const cell = map[y][x];
        if (cell > 0) {
          const colors = ['', '#1a2a40', '#202836', '#003050', '#002810', '#302000'];
          mmCtx.fillStyle = colors[cell] || '#1a2a40';
          mmCtx.fillRect(x * cellW, y * cellH, cellW, cellH);
        }
      }
    }

    // Enemies
    for (const e of enemies) {
      if (e.isDead) continue;
      mmCtx.fillStyle = '#ff3322';
      mmCtx.beginPath();
      mmCtx.arc(e.x * cellW, e.y * cellH, 2.5, 0, Math.PI*2);
      mmCtx.fill();
    }

    // Player
    mmCtx.fillStyle = '#00ccff';
    mmCtx.beginPath();
    mmCtx.arc(player.x * cellW, player.y * cellH, 3.5, 0, Math.PI*2);
    mmCtx.fill();

    // Player direction
    mmCtx.strokeStyle = '#00ccff';
    mmCtx.lineWidth = 1.5;
    mmCtx.beginPath();
    mmCtx.moveTo(player.x * cellW, player.y * cellH);
    mmCtx.lineTo(
      (player.x + player.dirX * 2) * cellW,
      (player.y + player.dirY * 2) * cellH
    );
    mmCtx.stroke();
  }
}
