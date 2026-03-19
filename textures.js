// Procedurally generated 64x64 textures
export const TEX_SIZE = 64;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function makeTexture(drawFn) {
  const c = makeCanvas(TEX_SIZE, TEX_SIZE);
  const ctx = c.getContext('2d');
  drawFn(ctx, TEX_SIZE);
  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
}

// Wall type 1: hull — dark navy with horizontal scan lines
function makeHullTexture() {
  return makeTexture((ctx, S) => {
    ctx.fillStyle = '#0a0e1a';
    ctx.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 4) {
      const l = 12 + Math.floor(Math.sin(y * 0.3) * 4);
      ctx.fillStyle = `rgb(${l},${l+4},${l+20})`;
      ctx.fillRect(0, y, S, 1);
    }
    // rivets
    for (let i = 4; i < S; i += 16) {
      ctx.fillStyle = '#1a2240';
      ctx.fillRect(i, 2, 4, 4);
      ctx.fillStyle = '#2a3458';
      ctx.fillRect(i+1, 3, 2, 2);
    }
    // vertical seam
    ctx.fillStyle = '#07091266';
    ctx.fillRect(S/2 - 1, 0, 2, S);
  });
}

// Wall type 2: partition — metallic with rivets
function makePartitionTexture() {
  return makeTexture((ctx, S) => {
    ctx.fillStyle = '#151820';
    ctx.fillRect(0, 0, S, S);
    // panels
    for (let py = 0; py < 2; py++) {
      for (let px = 0; px < 2; px++) {
        const x = px * S/2, y = py * S/2;
        const grad = ctx.createLinearGradient(x, y, x + S/2, y + S/2);
        grad.addColorStop(0, '#1e2430');
        grad.addColorStop(1, '#12161f');
        ctx.fillStyle = grad;
        ctx.fillRect(x + 2, y + 2, S/2 - 4, S/2 - 4);
        // corner rivets
        ctx.fillStyle = '#2a3040';
        [[x+4,y+4],[x+S/2-6,y+4],[x+4,y+S/2-6],[x+S/2-6,y+S/2-6]].forEach(([rx,ry]) => {
          ctx.beginPath();
          ctx.arc(rx, ry, 2.5, 0, Math.PI*2);
          ctx.fill();
          ctx.fillStyle = '#3a4060';
          ctx.beginPath();
          ctx.arc(rx-0.5, ry-0.5, 1, 0, Math.PI*2);
          ctx.fill();
          ctx.fillStyle = '#2a3040';
        });
      }
    }
    // grid lines
    ctx.strokeStyle = '#0c0e14';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, S, S);
    ctx.beginPath(); ctx.moveTo(S/2, 0); ctx.lineTo(S/2, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, S/2); ctx.lineTo(S, S/2); ctx.stroke();
  });
}

// Wall type 3: door — dark with cyan glowing strip
function makeDoorTexture() {
  return makeTexture((ctx, S) => {
    ctx.fillStyle = '#080c14';
    ctx.fillRect(0, 0, S, S);
    // door frame
    ctx.fillStyle = '#111828';
    ctx.fillRect(4, 4, S-8, S-8);
    // cyan glow strip center
    const stripX = S/2 - 3;
    const grad = ctx.createLinearGradient(stripX, 0, stripX + 6, 0);
    grad.addColorStop(0, 'rgba(0,200,255,0)');
    grad.addColorStop(0.3, 'rgba(0,200,255,0.8)');
    grad.addColorStop(0.7, 'rgba(0,200,255,0.8)');
    grad.addColorStop(1, 'rgba(0,200,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(stripX - 6, 0, 18, S);
    // horizontal lines
    for (let y = 8; y < S; y += 8) {
      ctx.fillStyle = 'rgba(0,180,220,0.15)';
      ctx.fillRect(4, y, S-8, 1);
    }
    // border glow
    ctx.strokeStyle = 'rgba(0,200,255,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(3, 3, S-6, S-6);
  });
}

// Wall type 4: tech panel — green LED grid
function makeTechTexture() {
  return makeTexture((ctx, S) => {
    ctx.fillStyle = '#060a0e';
    ctx.fillRect(0, 0, S, S);
    // background grid
    ctx.strokeStyle = '#0a1a0a';
    ctx.lineWidth = 1;
    for (let i = 0; i <= S; i += 8) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
    }
    // LED dots
    for (let y = 4; y < S; y += 8) {
      for (let x = 4; x < S; x += 8) {
        const on = Math.random() > 0.3;
        if (on) {
          ctx.fillStyle = Math.random() > 0.8 ? '#00ff44' : '#005522';
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, Math.PI*2);
          ctx.fill();
        }
      }
    }
    // circuit trace lines
    ctx.strokeStyle = 'rgba(0,150,50,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 20); ctx.lineTo(20, 20); ctx.lineTo(20, 44); ctx.lineTo(S, 44);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(32, 0); ctx.lineTo(32, 12); ctx.lineTo(50, 12); ctx.lineTo(50, S);
    ctx.stroke();
  });
}

// Wall type 5: hazard — yellow/black diagonal stripes
function makeHazardTexture() {
  return makeTexture((ctx, S) => {
    ctx.fillStyle = '#1a1000';
    ctx.fillRect(0, 0, S, S);
    const stripeW = 10;
    ctx.save();
    ctx.translate(S/2, S/2);
    ctx.rotate(Math.PI / 4);
    for (let i = -S*2; i < S*2; i += stripeW * 2) {
      ctx.fillStyle = '#ccaa00';
      ctx.fillRect(i - S, -S, stripeW, S * 4);
    }
    ctx.restore();
    // damage overlay
    ctx.fillStyle = 'rgba(20,0,0,0.3)';
    ctx.fillRect(0, 0, S, S);
    // border warning lines
    ctx.strokeStyle = '#cc8800';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, S-2, S-2);
  });
}

// Floor: dark grey hex grid
function makeFloorTexture() {
  return makeTexture((ctx, S) => {
    ctx.fillStyle = '#0c0c10';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#161620';
    ctx.lineWidth = 1;
    const hexR = 12;
    const hexH = hexR * Math.sqrt(3);
    for (let row = -1; row < 4; row++) {
      for (let col = -1; col < 4; col++) {
        const cx = col * hexR * 1.5 + (row % 2 === 0 ? 0 : hexR * 0.75);
        const cy = row * hexH / 2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = Math.PI / 180 * (60 * i - 30);
          const px = cx + hexR * Math.cos(angle);
          const py = cy + hexR * Math.sin(angle);
          i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  });
}

// Ceiling: near-black with stars
function makeCeilingTexture() {
  return makeTexture((ctx, S) => {
    ctx.fillStyle = '#040408';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * S;
      const y = Math.random() * S;
      const r = Math.random() * 1.2 + 0.3;
      const alpha = Math.random() * 0.7 + 0.3;
      ctx.fillStyle = `rgba(200,220,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI*2);
      ctx.fill();
    }
  });
}

// Enemy sprite sheet: 256x64 (4 frames x 64px wide)
// Frames: 0=idle, 1=walk1, 2=walk2, 3=attack
function makeEnemySpriteSheet() {
  const c = makeCanvas(256, 64);
  const ctx = c.getContext('2d');

  function drawAlien(ctx, ox, oy, frame) {
    ctx.save();
    ctx.translate(ox, oy);

    // body (torso)
    ctx.fillStyle = '#2a0a3a';
    ctx.fillRect(20, 24, 24, 22);

    // body highlight
    ctx.fillStyle = '#3a1050';
    ctx.fillRect(22, 26, 10, 8);

    // head
    ctx.fillStyle = '#1e0828';
    ctx.beginPath();
    ctx.ellipse(32, 18, 13, 10, 0, 0, Math.PI*2);
    ctx.fill();

    // eyes (glowing)
    const eyeY = 17 + (frame === 3 ? -1 : 0);
    ctx.fillStyle = '#ff2200';
    ctx.beginPath(); ctx.arc(26, eyeY, 3.5, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(38, eyeY, 3.5, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ff8866';
    ctx.beginPath(); ctx.arc(26, eyeY-0.5, 1.5, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(38, eyeY-0.5, 1.5, 0, Math.PI*2); ctx.fill();

    // antennae
    ctx.strokeStyle = '#3a1050';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(26, 10); ctx.lineTo(22, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(38, 10); ctx.lineTo(42, 4); ctx.stroke();
    ctx.fillStyle = '#ff44aa';
    ctx.beginPath(); ctx.arc(22, 4, 2.5, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(42, 4, 2.5, 0, Math.PI*2); ctx.fill();

    // legs (animated)
    const legOff = (frame === 1) ? 3 : (frame === 2) ? -3 : 0;
    ctx.fillStyle = '#2a0a3a';
    // left leg
    ctx.fillRect(21, 46, 8, 10 + legOff);
    ctx.fillRect(20, 54 + legOff, 10, 5);
    // right leg
    ctx.fillRect(35, 46, 8, 10 - legOff);
    ctx.fillRect(34, 54 - legOff, 10, 5);

    // arms
    if (frame === 3) {
      // attack pose — arms raised
      ctx.fillStyle = '#2a0a3a';
      ctx.fillRect(8, 22, 12, 6);
      ctx.fillRect(44, 22, 12, 6);
      // claws
      ctx.fillStyle = '#5a1a7a';
      ctx.fillRect(5, 19, 6, 8);
      ctx.fillRect(53, 19, 6, 8);
    } else {
      ctx.fillStyle = '#2a0a3a';
      ctx.fillRect(8, 28, 12, 6);
      ctx.fillRect(44, 28, 12, 6);
      ctx.fillStyle = '#5a1a7a';
      ctx.fillRect(5, 26, 6, 10);
      ctx.fillRect(53, 26, 6, 10);
    }

    ctx.restore();
  }

  // Clear to transparent
  ctx.clearRect(0, 0, 256, 64);

  drawAlien(ctx, 0, 0, 0);   // idle
  drawAlien(ctx, 64, 0, 1);  // walk1
  drawAlien(ctx, 128, 0, 2); // walk2
  drawAlien(ctx, 192, 0, 3); // attack

  return c;
}

// Weapon sprites: drawn as first-person view polygons
function makeWeaponSprite(type) {
  const c = makeCanvas(200, 120);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 200, 120);

  if (type === 'pistol') {
    // Barrel
    ctx.fillStyle = '#223344';
    ctx.fillRect(88, 30, 16, 50);
    // Body
    ctx.fillStyle = '#1a2a3a';
    ctx.beginPath();
    ctx.moveTo(70, 80);
    ctx.lineTo(130, 80);
    ctx.lineTo(125, 110);
    ctx.lineTo(75, 110);
    ctx.closePath();
    ctx.fill();
    // Grip
    ctx.fillStyle = '#112233';
    ctx.beginPath();
    ctx.moveTo(85, 110);
    ctx.lineTo(105, 110);
    ctx.lineTo(100, 130);
    ctx.lineTo(90, 130);
    ctx.closePath();
    ctx.fill();
    // Highlight
    ctx.fillStyle = '#334455';
    ctx.fillRect(88, 32, 5, 40);
    // Muzzle
    ctx.fillStyle = '#445566';
    ctx.fillRect(84, 26, 24, 8);
    // Sight
    ctx.fillStyle = '#00ccff';
    ctx.fillRect(94, 24, 4, 6);
    // Trigger guard
    ctx.strokeStyle = '#223344';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(100, 90, 14, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    // Shotgun
    // Long barrel (double)
    ctx.fillStyle = '#2a3a2a';
    ctx.fillRect(75, 15, 12, 70);
    ctx.fillRect(93, 15, 12, 70);
    // Body
    ctx.fillStyle = '#1a2a1a';
    ctx.beginPath();
    ctx.moveTo(60, 82);
    ctx.lineTo(140, 82);
    ctx.lineTo(135, 108);
    ctx.lineTo(65, 108);
    ctx.closePath();
    ctx.fill();
    // Wood stock
    ctx.fillStyle = '#3a1a00';
    ctx.beginPath();
    ctx.moveTo(90, 108);
    ctx.lineTo(110, 108);
    ctx.lineTo(112, 135);
    ctx.lineTo(88, 135);
    ctx.closePath();
    ctx.fill();
    // Highlights
    ctx.fillStyle = '#3a4a3a';
    ctx.fillRect(75, 17, 4, 60);
    ctx.fillRect(93, 17, 4, 60);
    // Muzzles
    ctx.fillStyle = '#445544';
    ctx.fillRect(72, 10, 17, 8);
    ctx.fillRect(90, 10, 17, 8);
    // Guard
    ctx.fillStyle = '#223322';
    ctx.fillRect(68, 82, 64, 6);
    // Pump
    ctx.fillStyle = '#3a1a00';
    ctx.fillRect(72, 55, 50, 10);
  }

  return c;
}

// Export texture cache
export class TextureCache {
  constructor() {
    this.wall = [];
    this.floor = null;
    this.ceiling = null;
    this.enemySheet = null;
    this.weaponSprites = {};
  }

  init() {
    // Wall textures indexed 1-5
    this.wall[1] = makeHullTexture();
    this.wall[2] = makePartitionTexture();
    this.wall[3] = makeDoorTexture();
    this.wall[4] = makeTechTexture();
    this.wall[5] = makeHazardTexture();
    this.floor = makeFloorTexture();
    this.ceiling = makeCeilingTexture();
    this.enemySheet = makeEnemySpriteSheet();
    this.weaponSprites.pistol = makeWeaponSprite('pistol');
    this.weaponSprites.shotgun = makeWeaponSprite('shotgun');
  }

  // Get RGBA for a wall texture at (u, v) — u,v in [0,1)
  sampleWall(type, u, v) {
    const tex = this.wall[type];
    if (!tex) return [128, 128, 128, 255];
    const tx = Math.floor(u * TEX_SIZE) & (TEX_SIZE - 1);
    const ty = Math.floor(v * TEX_SIZE) & (TEX_SIZE - 1);
    const idx = (ty * TEX_SIZE + tx) * 4;
    return [tex.data[idx], tex.data[idx+1], tex.data[idx+2], tex.data[idx+3]];
  }

  sampleFloor(u, v) {
    const tex = this.floor;
    const tx = Math.floor(u * TEX_SIZE) & (TEX_SIZE - 1);
    const ty = Math.floor(v * TEX_SIZE) & (TEX_SIZE - 1);
    const idx = (ty * TEX_SIZE + tx) * 4;
    return [tex.data[idx], tex.data[idx+1], tex.data[idx+2]];
  }

  sampleCeiling(u, v) {
    const tex = this.ceiling;
    const tx = Math.floor(u * TEX_SIZE) & (TEX_SIZE - 1);
    const ty = Math.floor(v * TEX_SIZE) & (TEX_SIZE - 1);
    const idx = (ty * TEX_SIZE + tx) * 4;
    return [tex.data[idx], tex.data[idx+1], tex.data[idx+2]];
  }

  // Get enemy sprite pixel at (frame, px, py)
  sampleEnemy(frame, px, py) {
    const c = this.enemySheet;
    const ctx = c.getContext('2d');
    // We'll use ImageData instead
    return null; // handled via canvas ctx.drawImage in sprites.js
  }
}
