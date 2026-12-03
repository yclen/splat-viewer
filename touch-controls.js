// On-screen controls for phones and tablets.
//
// - An "Orbit | Fly" switch at the top of the screen.
// - In fly mode, a twin-stick layout like mobile games:
//     left joystick   move forward/back and strafe (push further = faster)
//     drag elsewhere  look around
//     ▲ / ▼ buttons   fly straight up / down while held
//
// Everything is built here and styled in index.html (#touch-*).

const LOOK_SENSITIVITY = 0.006; // radians per pixel of finger drag
const STICK_RADIUS = 48;        // how far the knob can travel, in px
const DEAD_ZONE = 0.12;         // ignore tiny pushes so the view doesn't creep
const TOUCH_PACE = 0.5;         // full push = half the keyboard fly speed; small screens feel faster

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.assign(node, attrs);
  for (const child of children) node.append(child);
  return node;
}

export function createTouchControls({ fly, canvas, setMode, onShowFlyHint }) {
  // ---------- Orbit | Fly switch ----------
  const orbitBtn = el("button", { type: "button", textContent: "Orbit" });
  const flyBtn = el("button", { type: "button", textContent: "Fly" });
  const modeSwitch = el("div", { id: "touch-mode" }, [orbitBtn, flyBtn]);
  orbitBtn.addEventListener("click", () => setMode("orbit"));
  flyBtn.addEventListener("click", () => setMode("fly"));

  // ---------- Joystick ----------
  const knob = el("div", { className: "knob" });
  const stick = el("div", { id: "touch-stick" }, [knob]);
  let stickId = null;
  let stickCenter = { x: 0, y: 0 };

  function moveStick(e) {
    let dx = e.clientX - stickCenter.x;
    let dy = e.clientY - stickCenter.y;
    const dist = Math.hypot(dx, dy);
    if (dist > STICK_RADIUS) {
      dx *= STICK_RADIUS / dist;
      dy *= STICK_RADIUS / dist;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    let x = dx / STICK_RADIUS;
    let y = -dy / STICK_RADIUS;
    const mag = Math.hypot(x, y);
    if (mag < DEAD_ZONE) x = y = 0;
    fly.touchInput.right = x * TOUCH_PACE;
    fly.touchInput.forward = y * TOUCH_PACE;
  }

  function releaseStick() {
    stickId = null;
    knob.style.transform = "";
    stick.classList.remove("active");
    fly.touchInput.right = 0;
    fly.touchInput.forward = 0;
  }

  stick.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    const r = stick.getBoundingClientRect();
    stickCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    stick.classList.add("active");
    moveStick(e);
  });
  stick.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) moveStick(e); });
  stick.addEventListener("pointerup", (e) => { if (e.pointerId === stickId) releaseStick(); });
  stick.addEventListener("pointercancel", (e) => { if (e.pointerId === stickId) releaseStick(); });

  // ---------- Up / down buttons ----------
  function holdButton(label, title, value) {
    const btn = el("button", { type: "button", textContent: label, title, ariaLabel: title });
    const held = new Set();
    const update = () => {
      btn.classList.toggle("active", held.size > 0);
      fly.touchInput.up = held.size > 0 ? value : (fly.touchInput.up === value ? 0 : fly.touchInput.up);
    };
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      held.add(e.pointerId);
      update();
    });
    for (const type of ["pointerup", "pointercancel"]) {
      btn.addEventListener(type, (e) => { held.delete(e.pointerId); update(); });
    }
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
    return btn;
  }
  const altitude = el("div", { id: "touch-altitude" }, [
    holdButton("▲", "Fly up", TOUCH_PACE),
    holdButton("▼", "Fly down", -TOUCH_PACE),
  ]);

  // ---------- Drag anywhere else on the scene to look ----------
  const lookers = new Map(); // pointerId -> last {x, y}
  canvas.addEventListener("pointerdown", (e) => {
    if (!fly.enabled || e.pointerType === "mouse") return;
    lookers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener("pointermove", (e) => {
    const last = lookers.get(e.pointerId);
    if (!last || !fly.enabled) return;
    fly.look((e.clientX - last.x) * LOOK_SENSITIVITY, (e.clientY - last.y) * LOOK_SENSITIVITY);
    last.x = e.clientX;
    last.y = e.clientY;
  });
  for (const type of ["pointerup", "pointercancel"]) {
    canvas.addEventListener(type, (e) => lookers.delete(e.pointerId));
  }

  const flyPad = el("div", { id: "touch-fly" }, [stick, altitude]);
  document.body.append(modeSwitch, flyPad);
  document.body.classList.add("touch-ui");
  fly.touchMode = true;

  let hinted = false;

  // Call whenever the mode changes.
  function sync(mode) {
    orbitBtn.classList.toggle("on", mode === "orbit");
    flyBtn.classList.toggle("on", mode === "fly");
    flyPad.classList.toggle("show", mode === "fly");
    if (mode !== "fly") {
      releaseStick();
      fly.touchInput.up = 0;
      lookers.clear();
    } else if (!hinted) {
      hinted = true;
      onShowFlyHint?.();
    }
  }

  return { sync };
}
