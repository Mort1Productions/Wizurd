// Frame metadata and drawing stay explicit: sheets do not share a cell size.
export function spriteSheet(filename, frameWidth, frameHeight, frames, options = {}) {
  return Object.freeze({
    source: new URL(`../assets/sprites/${filename}`, import.meta.url).href,
    frameWidth, frameHeight, frames, frameMs: 100, pivotX: frameWidth / 2,
    pivotY: frameHeight, ...options
  });
}

export function frameAt(sheet, elapsed, { start = 0, count = sheet.frames, loop = true, reducedMotion = false } = {}) {
  if (reducedMotion) return loop ? start : start + count - 1;
  const frame = Math.max(0, Math.floor(elapsed / sheet.frameMs));
  return start + (loop ? frame % count : Math.min(frame, count - 1));
}

export function drawSprite(ctx, image, sheet, frame, x, y, scale = 2) {
  ctx.drawImage(image, frame * sheet.frameWidth, 0, sheet.frameWidth, sheet.frameHeight,
    Math.round(x - sheet.pivotX * scale), Math.round(y - sheet.pivotY * scale),
    sheet.frameWidth * scale, sheet.frameHeight * scale);
}

export async function loadImages(sources) {
  const images = await Promise.all(Object.entries(sources).map(([key, source]) =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve([key, image]);
      image.onerror = () => reject(new Error(`Unable to load sprite: ${key}`));
      image.src = source;
    })));
  return Object.fromEntries(images);
}
