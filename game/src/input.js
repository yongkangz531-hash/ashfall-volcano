// ASHFALL input: keyboard flight controls plus mouse steering (hold and drag
// toward where you want the nose), clicks for the mission wall and hangar.
export function createInput(canvas, handlers) {
  const keys = new Set();
  const input = { pitch: 0, roll: 0, yaw: 0, throttle: 0 };
  let mouseDown = false, mouseX = 0, mouseY = 0;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) handlers.onKey(e.code);
    keys.add(e.code);
    handlers.onAnyInput();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    mouseDown = true; mouseX = e.clientX; mouseY = e.clientY;
    handlers.onAnyInput();
    handlers.onClick(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => { mouseX = e.clientX; mouseY = e.clientY; });
  window.addEventListener('pointerup', () => { mouseDown = false; });

  return {
    poll() {
      input.pitch = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0)
        - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);
      input.roll = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0)
        - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      input.yaw = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);
      input.throttle = (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal') ? 1 : 0)
        - (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus') ? 1 : 0);
      if (mouseDown) {
        const dx = (mouseX / window.innerWidth - 0.5) * 2;
        const dy = (mouseY / window.innerHeight - 0.5) * 2;
        if (Math.abs(dx) > 0.12) input.roll = Math.max(-1, Math.min(1, dx * 1.6));
        if (Math.abs(dy) > 0.12) input.pitch = Math.max(-1, Math.min(1, -dy * 1.6));
      }
      return input;
    },
  };
}
