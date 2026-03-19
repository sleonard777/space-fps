import { SCREEN_W, SCREEN_H } from './raycaster.js';

const SPRITE_W = 64;
const SPRITE_H = 64;

export class SpriteRenderer {
  constructor(textures) {
    this.textures = textures;
    // Offscreen canvas for enemy sprite lookup
    this._enemyCtx = textures.enemySheet.getContext('2d');
    this._enemyData = null;
    this._cachedSheetData = null;
  }

  _getSheetData() {
    if (!this._cachedSheetData) {
      const sheet = this.textures.enemySheet;
      this._cachedSheetData = this._enemyCtx.getImageData(0, 0, sheet.width, sheet.height);
    }
    return this._cachedSheetData;
  }

  render(ctx, player, enemies, zBuffer) {
    // Sort enemies back-to-front by distance
    const sorted = enemies
      .filter(e => !e.isDead)
      .map(e => {
        const dx = e.x - player.x;
        const dy = e.y - player.y;
        return { e, dist2: dx*dx + dy*dy };
      })
      .sort((a, b) => b.dist2 - a.dist2);

    const sheetData = this._getSheetData();
    const sheetWidth = this.textures.enemySheet.width;

    for (const { e, dist2 } of sorted) {
      const dist = Math.sqrt(dist2);
      if (dist < 0.5) continue;

      // Transform to camera space
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const invDet = 1.0 / (player.planeX * player.dirY - player.dirX * player.planeY);
      const transformX = invDet * (player.dirY * dx - player.dirX * dy);
      const transformY = invDet * (-player.planeY * dx + player.planeX * dy);

      if (transformY <= 0.1) continue; // behind camera

      const spriteScreenX = Math.floor((SCREEN_W / 2) * (1 + transformX / transformY));

      // Sprite size on screen
      const spriteH = Math.abs(Math.floor(SCREEN_H / transformY));
      const spriteW = spriteH; // square sprite

      const drawStartY = Math.max(0, Math.floor(SCREEN_H / 2 - spriteH / 2));
      const drawEndY   = Math.min(SCREEN_H - 1, Math.floor(SCREEN_H / 2 + spriteH / 2));
      const drawStartX = Math.max(0, Math.floor(spriteScreenX - spriteW / 2));
      const drawEndX   = Math.min(SCREEN_W - 1, Math.floor(spriteScreenX + spriteW / 2));

      // Select animation frame
      let frame = e.animFrame;
      if (e.isDead) frame = 0;

      const frameOX = frame * SPRITE_W; // x offset in sheet

      // Get current canvas pixel data for this region
      const regionW = drawEndX - drawStartX + 1;
      const regionH = drawEndY - drawStartY + 1;
      if (regionW <= 0 || regionH <= 0) continue;

      const imgData = ctx.getImageData(drawStartX, drawStartY, regionW, regionH);
      const pixels = imgData.data;

      for (let screenX = drawStartX; screenX <= drawEndX; screenX++) {
        if (zBuffer[screenX] < transformY) continue; // occluded by wall
        const texX = Math.floor((screenX - (spriteScreenX - spriteW / 2)) * SPRITE_W / spriteW);
        if (texX < 0 || texX >= SPRITE_W) continue;
        const sheetX = frameOX + texX;

        for (let screenY = drawStartY; screenY <= drawEndY; screenY++) {
          const texY = Math.floor((screenY - (SCREEN_H / 2 - spriteH / 2)) * SPRITE_H / spriteH);
          if (texY < 0 || texY >= SPRITE_H) continue;

          const si = (texY * sheetWidth + sheetX) * 4;
          const sa = sheetData.data[si + 3];
          if (sa < 128) continue; // transparent

          let sr = sheetData.data[si];
          let sg = sheetData.data[si + 1];
          let sb = sheetData.data[si + 2];

          // Distance fog
          const fog = Math.min(1, transformY / 12);
          sr = sr * (1 - fog * 0.8);
          sg = sg * (1 - fog * 0.8);
          sb = sb * (1 - fog * 0.8);

          // Hit flash
          if (e.hitFlash > 0) {
            sr = Math.min(255, sr + 180 * e.hitFlash);
            sg = sg * (1 - e.hitFlash * 0.5);
            sb = sb * (1 - e.hitFlash * 0.5);
          }

          const pi = ((screenY - drawStartY) * regionW + (screenX - drawStartX)) * 4;
          pixels[pi]   = sr;
          pixels[pi+1] = sg;
          pixels[pi+2] = sb;
          pixels[pi+3] = 255;
        }
      }
      ctx.putImageData(imgData, drawStartX, drawStartY);
    }
  }
}
