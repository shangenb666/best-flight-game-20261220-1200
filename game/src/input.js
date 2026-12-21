// Keyboard and mouse. Arrows bank and pitch, W/S work the throttle, SPACE
// drops the tank, B is the brake, C swaps chase/cockpit, 1-6 pick a bird
// or a card, ENTER confirms. Mouse drag steers, click drops.

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    pitch: 0, roll: 0, throttleDelta: 0, brake: false,
    mouseSteer: null,
  };
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space') {
      event.preventDefault();
      hooks.onDrop();
    }
    if (event.code === 'Enter') hooks.onConfirm();
    if (event.code === 'KeyC') hooks.onCamera();
    if (event.code === 'KeyP') hooks.onPause();
    if (event.code === 'KeyR') hooks.onRestart();
    const digit = /^Digit([1-6])$/.exec(event.code);
    if (digit) hooks.onDigit(Number(digit[1]));
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  let dragging = null;
  canvas.addEventListener('pointerdown', (event) => {
    dragging = { x: event.clientX, y: event.clientY, moved: false };
    hooks.onGesture();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = (event.clientX - dragging.x) / 160;
    const dy = (event.clientY - dragging.y) / 160;
    if (Math.abs(dx) + Math.abs(dy) > 0.08) dragging.moved = true;
    input.mouseSteer = {
      roll: Math.max(-1, Math.min(1, dx)),
      pitch: Math.max(-1, Math.min(1, -dy)),
    };
  });
  canvas.addEventListener('pointerup', () => {
    if (dragging && !dragging.moved) hooks.onDrop();
    dragging = null;
    input.mouseSteer = null;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    hooks.onThrottleWheel(event.deltaY < 0 ? 0.06 : -0.06);
  }, { passive: false });

  input.poll = () => {
    input.pitch = (keys.has('ArrowUp') ? 1 : 0) + (keys.has('ArrowDown') ? -1 : 0);
    input.roll = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) +
      (keys.has('ArrowLeft') || keys.has('KeyA') ? -1 : 0);
    if (keys.has('KeyW')) input.throttleDelta = 1;
    else if (keys.has('KeyS')) input.throttleDelta = -1;
    else input.throttleDelta = 0;
    input.brake = keys.has('KeyB');
    if (input.mouseSteer) {
      input.roll = input.mouseSteer.roll;
      input.pitch = input.mouseSteer.pitch;
    }
    return input;
  };
  return input;
}
