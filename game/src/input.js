// Keyboard mapping for Starfall Banner. Mouse and touch are handled in
// main.js against the same logical 1280x800 canvas coordinates.

export const KEYS = {
  up: ['ArrowUp', 'w', 'W'],
  down: ['ArrowDown', 's', 'S'],
  left: ['ArrowLeft', 'a', 'A'],
  right: ['ArrowRight', 'd', 'D'],
  confirm: ['Enter', ' '],
  cancel: ['Escape', 'Backspace'],
  endTurn: ['e', 'E'],
  help: ['h', 'H', '?'],
  mute: ['m', 'M'],
  nextUnit: ['Tab', 'n', 'N'],
};

export function actionForKey(key) {
  for (const [action, keys] of Object.entries(KEYS)) {
    if (keys.includes(key)) return action;
  }
  return null;
}

// Convert a pointer event on the canvas into logical game coordinates,
// accounting for CSS scaling and letterboxing.
export function toLogical(canvas, event, logicalW, logicalH) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / logicalW, rect.height / logicalH);
  const drawnW = logicalW * scale;
  const drawnH = logicalH * scale;
  const offsetX = rect.left + (rect.width - drawnW) / 2;
  const offsetY = rect.top + (rect.height - drawnH) / 2;
  return {
    x: (event.clientX - offsetX) / scale,
    y: (event.clientY - offsetY) / scale,
  };
}
