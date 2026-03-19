import { MAP, MAP_WIDTH, MAP_HEIGHT } from './map.js';

export const SCREEN_W = 800;
export const SCREEN_H = 600;
const HALF_H = SCREEN_H / 2;

export class Raycaster {
  constructor(textures) {
    this.textures = textures;
    this.zBuffer = new Float64Array(SCREEN_W);
    this._pixels = new Uint8ClampedArray(SCREEN_W * SCREEN_H * 4);
    this._imageData = new ImageData(this._pixels, SCREEN_W, SCREEN_H);
  }

  render(ctx, player) {
    const px = this._pixels;
    const { x, y, dirX, dirY, planeX, planeY } = player;
    const zBuf = this.zBuffer;
    const texCache = this.textures;

    for (let col = 0; col < SCREEN_W; col++) {
      // Camera space x in [-1, 1]
      const camX = 2 * col / SCREEN_W - 1;
      const rayDirX = dirX + planeX * camX;
      const rayDirY = dirY + planeY * camX;

      // Current map cell
      let mapX = Math.floor(x);
      let mapY = Math.floor(y);

      // DDA setup
      const deltaDistX = Math.abs(rayDirX) < 1e-20 ? 1e30 : Math.abs(1 / rayDirX);
      const deltaDistY = Math.abs(rayDirY) < 1e-20 ? 1e30 : Math.abs(1 / rayDirY);

      let stepX, stepY;
      let sideDistX, sideDistY;

      if (rayDirX < 0) {
        stepX = -1;
        sideDistX = (x - mapX) * deltaDistX;
      } else {
        stepX = 1;
        sideDistX = (mapX + 1 - x) * deltaDistX;
      }
      if (rayDirY < 0) {
        stepY = -1;
        sideDistY = (y - mapY) * deltaDistY;
      } else {
        stepY = 1;
        sideDistY = (mapY + 1 - y) * deltaDistY;
      }

      // DDA march
      let side = 0; // 0=X-side, 1=Y-side
      let hit = 0;
      let wallType = 0;
      while (!hit) {
        if (sideDistX < sideDistY) {
          sideDistX += deltaDistX;
          mapX += stepX;
          side = 0;
        } else {
          sideDistY += deltaDistY;
          mapY += stepY;
          side = 1;
        }
        if (mapX < 0 || mapX >= MAP_WIDTH || mapY < 0 || mapY >= MAP_HEIGHT) {
          wallType = 1; hit = 1;
        } else {
          wallType = MAP[mapY][mapX];
          if (wallType > 0) hit = 1;
        }
      }

      // Perpendicular wall distance (fisheye correction)
      const perpWallDist = side === 0
        ? (mapX - x + (1 - stepX) / 2) / rayDirX
        : (mapY - y + (1 - stepY) / 2) / rayDirY;

      zBuf[col] = perpWallDist;

      // Wall height on screen
      const lineHeight = Math.ceil(SCREEN_H / perpWallDist);
      const drawStart = Math.max(0, Math.floor(HALF_H - lineHeight / 2));
      const drawEnd   = Math.min(SCREEN_H - 1, Math.floor(HALF_H + lineHeight / 2));

      // Texture U coordinate
      let wallX;
      if (side === 0) wallX = y + perpWallDist * rayDirY;
      else            wallX = x + perpWallDist * rayDirX;
      wallX -= Math.floor(wallX);

      const texU = wallX;
      const texStep = 1.0 / lineHeight;
      let texV = (drawStart - HALF_H + lineHeight / 2) * texStep;

      // Shade side walls darker
      const sideDim = side === 1 ? 0.6 : 1.0;

      // Draw wall column
      for (let row = drawStart; row <= drawEnd; row++) {
        const [r, g, b] = texCache.sampleWall(wallType, texU, texV);
        texV += texStep;
        const i = (row * SCREEN_W + col) * 4;
        px[i]   = r * sideDim;
        px[i+1] = g * sideDim;
        px[i+2] = b * sideDim;
        px[i+3] = 255;
      }

      // Floor / ceiling casting for this column
      let floorX, floorY, floorXWall, floorYWall;
      if (side === 0 && rayDirX > 0) {
        floorXWall = mapX;
        floorYWall = mapY + wallX;
      } else if (side === 0 && rayDirX < 0) {
        floorXWall = mapX + 1;
        floorYWall = mapY + wallX;
      } else if (side === 1 && rayDirY > 0) {
        floorXWall = mapX + wallX;
        floorYWall = mapY;
      } else {
        floorXWall = mapX + wallX;
        floorYWall = mapY + 1;
      }

      // Floor rows below wall
      for (let row = drawEnd + 1; row < SCREEN_H; row++) {
        const denom = 2 * row - SCREEN_H;
        if (denom <= 0) continue;
        const rowDist = SCREEN_H / denom;
        const stepFX = rowDist * 2 * planeX / SCREEN_W;
        const stepFY = rowDist * 2 * planeY / SCREEN_W;
        const floorXf = x + rowDist * (dirX - planeX) + col * stepFX;
        const floorYf = y + rowDist * (dirY - planeY) + col * stepFY;
        const fu = floorXf - Math.floor(floorXf);
        const fv = floorYf - Math.floor(floorYf);
        const [fr, fg, fb] = texCache.sampleFloor(fu, fv);
        const dist = rowDist / SCREEN_H * 2; // [0..1] fog
        const fog = Math.min(1, dist * 1.4);
        const fi = (row * SCREEN_W + col) * 4;
        px[fi]   = fr * (1 - fog * 0.7);
        px[fi+1] = fg * (1 - fog * 0.7);
        px[fi+2] = fb * (1 - fog * 0.7);
        px[fi+3] = 255;
      }

      // Ceiling rows above wall
      for (let row = 0; row < drawStart; row++) {
        const denom2 = SCREEN_H - 2 * row;
        if (denom2 <= 0) continue;
        const rowDist = SCREEN_H / denom2;
        const stepCX = rowDist * 2 * planeX / SCREEN_W;
        const stepCY = rowDist * 2 * planeY / SCREEN_W;
        const ceilXf = x + rowDist * (dirX - planeX) + col * stepCX;
        const ceilYf = y + rowDist * (dirY - planeY) + col * stepCY;
        const cu = ceilXf - Math.floor(ceilXf);
        const cv = ceilYf - Math.floor(ceilYf);
        const [cr, cg, cb] = texCache.sampleCeiling(cu, cv);
        const ci = (row * SCREEN_W + col) * 4;
        px[ci]   = cr;
        px[ci+1] = cg;
        px[ci+2] = cb;
        px[ci+3] = 255;
      }
    }

    ctx.putImageData(this._imageData, 0, 0);
  }
}
