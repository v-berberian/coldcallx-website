/* phone3d.js: gives the homepage phone a body. Three.js draws the metal and
   glass; the screen stays the page's own live HTML, laid over the front with
   the same rotation, so its buttons keep working at an angle.
   Source of phone3d.js. Build: npx esbuild phone3d.src.js --bundle --minify
   --format=iife --target=safari16 --outfile=phone3d.js  (three@0.180.0) */
import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, Group, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, Shape,
  ShapeGeometry, SphereGeometry, SRGBColorSpace, TextureLoader, WebGLRenderer,
} from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

const W = 340, H = 706, D = 38, R = 54.8, EYE = 1500, REST = -20, TILT = 5;
const rad = Math.PI / 180;

const rounded = (w, h, r) => {
  const s = new Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};
const slab = (w, h, r, d, b) => {
  const g = new ExtrudeGeometry(rounded(w - 2 * b, h - 2 * b, Math.max(0.1, r - b)), { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 8, curveSegments: 40 });
  g.translate(0, 0, -(d - 2 * b) / 2);
  return toCreasedNormals(g, 0.7); /* round the bevel, or thin highlights break into dashes */
};

/* The room the metal reflects: a bright studio with one blue and one orange
   light, the two colours of the icon. */
const studio = (renderer) => {
  const room = new Scene(), light = (hex, k, w, h, x, y, z) => {
    const m = new MeshBasicMaterial({ color: hex }); m.color.multiplyScalar(k);
    const p = new Mesh(new PlaneGeometry(w, h), m); p.position.set(x, y, z); p.lookAt(0, 0, 0); room.add(p);
  };
  room.add(new Mesh(new BoxGeometry(40, 40, 40), new MeshBasicMaterial({ color: 0x5b5f68, side: BackSide })));
  light(0xffffff, 9, 22, 8, 0, 18, 4);
  light(0xffffff, 7, 4, 26, -15, 2, 10);
  light(0xffffff, 5, 3, 26, 16, 0, 8);
  light(0x29a9ec, 9, 2.6, 26, -17, -1, -6);
  light(0xf3913a, 8, 2.2, 26, 18, 1, -5);
  light(0xffffff, 2.2, 5, 26, 12.9, 0, -15.3); /* the edge you see when the phone is at rest */
  light(0xffffff, 3.5, 2, 26, -9, 0, 17);
  light(0xffffff, 3, 18, 6, 0, -17, 6);
  const gen = new PMREMGenerator(renderer), map = gen.fromScene(room, 0.025).texture;
  gen.dispose();
  return map;
};

/* The app's own wallpaper, at night, under the back glass. */
const aurora = () => {
  const c = document.createElement("canvas"); c.width = 340; c.height = 706;
  const x = c.getContext("2d"), glow = (cx, cy, r, col) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, "transparent"); x.fillStyle = g; x.fillRect(0, 0, 340, 706); };
  x.fillStyle = "#0d0e14"; x.fillRect(0, 0, 340, 706);
  glow(40, 120, 300, "rgba(70,140,255,.95)"); glow(310, 60, 260, "rgba(205,95,235,.8)"); glow(320, 400, 280, "rgba(245,95,130,.62)");
  glow(20, 440, 260, "rgba(243,145,58,.6)"); glow(190, 690, 320, "rgba(35,205,185,.85)");
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
};

const build = (markUrl) => {
  const phone = new Group();
  const metal = new MeshPhysicalMaterial({ color: 0x74767d, metalness: 1, roughness: 0.2 });
  const dark = new MeshPhysicalMaterial({ color: 0x050608, metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
  const add = (g, m, x = 0, y = 0, z = 0, to = phone) => { const o = new Mesh(g, m); o.position.set(x, y, z); to.add(o); return o; };
  add(slab(W, H, R, D, 6), metal);
  /* front glass, under the HTML screen */
  add(new ShapeGeometry(rounded(W - 9, H - 9, R - 4.5), 40), dark, 0, 0, D / 2 + 0.15);
  /* side buttons */
  const key = (len, side, y) => { const k = add(slab(len, 11, 5.4, 5, 1.6), metal, side * (W / 2 + 0.8), y, 0); k.rotation.set(0, side * Math.PI / 2, 0); k.rotateZ(Math.PI / 2); };
  key(28, -1, 214); key(52, -1, 158); key(52, -1, 96); key(82, 1, 132);

  /* back */
  const back = new Group(); back.rotation.y = Math.PI; back.position.z = -D / 2; phone.add(back);
  const glassShape = new ShapeGeometry(rounded(W - 9, H - 9, R - 4.5), 40), uv = glassShape.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / W + 0.5, uv.getY(i) / H + 0.5);
  const night = aurora();
  add(glassShape, new MeshPhysicalMaterial({ map: night, emissive: 0xffffff, emissiveMap: night, emissiveIntensity: 0.42, metalness: 0.1, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.16, envMapIntensity: 0.32 }), 0, 0, 0.15, back);
  const cx = -W / 2 + 92, cy = H / 2 - 92;
  add(slab(150, 150, 44, 9, 3), new MeshPhysicalMaterial({ color: 0x16171c, metalness: 0.25, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.4 }), cx, cy, 2.5, back);
  const barrel = new CylinderGeometry(29, 30, 9, 64), iris = new CylinderGeometry(24.5, 24.5, 1, 64), dome = new SphereGeometry(30, 40, 20, 0, Math.PI * 2, 0, 0.62);
  const lens = new MeshPhysicalMaterial({ color: 0x0b1230, metalness: 0.2, roughness: 0.04, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8 });
  [[-33, 33], [-33, -33], [33, 0]].forEach(([x, y]) => {
    add(barrel, metal, cx + x, cy + y, 9, back).rotation.x = Math.PI / 2;
    add(iris, dark, cx + x, cy + y, 13.4, back).rotation.x = Math.PI / 2;
    const d = add(dome, lens, cx + x, cy + y, 13.9 - 30 * Math.cos(0.62), back); d.rotation.x = Math.PI / 2; d.scale.setScalar(0.98);
  });
  add(new CylinderGeometry(7, 7, 1, 32), new MeshBasicMaterial({ color: 0xfff3dc }), cx + 38, cy + 44, 7, back).rotation.x = Math.PI / 2;
  add(new CylinderGeometry(6, 6, 1, 32), dark, cx + 38, cy - 44, 7, back).rotation.x = Math.PI / 2;
  const mark = new TextureLoader().load(markUrl, () => (stale = true)); mark.colorSpace = SRGBColorSpace; mark.anisotropy = 8;
  add(new PlaneGeometry(88, 105), new MeshBasicMaterial({ map: mark, transparent: true, toneMapped: false }), 0, -18, 0.6, back);
  return phone;
};

let stale = true;

window.phone3d = async (device, { calm = false, mark = "mark.png" } = {}) => {
  const bezel = device.querySelector(".bezel"), canvas = document.createElement("canvas");
  canvas.className = "body3d"; canvas.setAttribute("aria-hidden", "true");
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 100, 4000), phone = build(mark);
  const room = studio(renderer);
  scene.environment = room; scene.add(phone);
  /* envMapIntensity only applies to a material's own map */
  phone.traverse((o) => { if (o.material?.isMeshPhysicalMaterial) o.material.envMap = room; });
  const cast = document.createElement("div"); cast.className = "cast"; cast.setAttribute("aria-hidden", "true");
  const glare = document.createElement("div"); glare.className = "glare"; glare.setAttribute("aria-hidden", "true"); bezel.querySelector(".screen").append(glare);
  bezel.before(cast, canvas);

  /* yaw and pitch in degrees; aim is where the phone settles */
  let yaw = 0, pitch = 0, aimYaw = 0, aimPitch = 0, home = 0, lean = 0, nod = 0, spin = null, held = null, seen = true, size = 1;
  const measure = () => {
    const w = device.clientWidth, h = w * H / W, cw = w * 1.7, ch = h * 1.2;
    size = w / W;
    canvas.style.width = cw + "px"; canvas.style.height = ch + "px";
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(cw, ch, false);
    device.style.perspective = EYE + "px";
    camera.fov = 2 * Math.atan(ch / 2 / EYE) / rad; camera.aspect = cw / ch; camera.position.z = EYE; camera.updateProjectionMatrix();
    phone.scale.setScalar(size); stale = true;
  };
  const pose = () => {
    const z = D * size / 2;
    phone.position.z = -z;
    phone.rotation.set(-pitch * rad, yaw * rad, 0); /* CSS counts pitch the other way */
    const turn = `translateZ(${-z}px) rotateX(${pitch}deg) rotateY(${yaw}deg)`;
    bezel.style.transform = `${turn} translateZ(${z}px)`;
    cast.style.transform = `translate(${-Math.sin(yaw * rad) * 14 * size}px, ${46 * size}px) ${turn} translateZ(${-z}px) scale(0.9, 0.94)`;
    const facing = Math.cos(yaw * rad) * Math.cos(pitch * rad), side = Math.sin(yaw * rad);
    bezel.style.opacity = facing < 0 ? 0 : 1; /* not visibility: that would drop keyboard focus */
    glare.style.transform = `translateX(${side * 150}%)`;
    glare.style.opacity = Math.min(1, Math.abs(side) * 1.6).toFixed(3);
    renderer.render(scene, camera);
  };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!seen) return;
    if (spin) {
      const t = Math.min(1, (now - spin.from) / spin.ms);
      yaw = spin.a + (spin.b - spin.a) * ease(t); pitch = spin.p + (TILT - spin.p) * ease(t); stale = true;
      if (t === 1) { const done = spin.done; home = spin.b; yaw = home; spin = null; done(); }
    } else if (!held) {
      aimYaw = home + lean; aimPitch = TILT + nod;
      const dy = aimYaw - yaw, dp = aimPitch - pitch;
      if (Math.abs(dy) + Math.abs(dp) > 0.02) { yaw += dy * (calm ? 1 : 0.085); pitch += dp * (calm ? 1 : 0.085); stale = true; }
    }
    if (stale) { stale = false; pose(); }
  };

  measure(); pose();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  device.classList.add("is-3d");
  new ResizeObserver(() => { measure(); }).observe(device);
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; }).observe(device);
  requestAnimationFrame(frame);

  /* the phone leans a little toward the pointer, so the metal catches light */
  if (!calm && matchMedia("(hover: hover)").matches) addEventListener("pointermove", (e) => {
    lean = (e.clientX / innerWidth - 0.5) * 12; nod = -(e.clientY / innerHeight - 0.5) * 7;
  }, { passive: true });

  /* drag to spin; a sideways drag never eats a tap or a vertical scroll */
  device.addEventListener("pointerdown", (e) => { if (e.button) return; held = { x: e.clientX, y: e.clientY, yaw, pitch, v: 0, last: e.clientX, t: e.timeStamp, moved: false }; });
  addEventListener("pointermove", (e) => {
    if (!held) return;
    const dx = e.clientX - held.x;
    if (!held.moved) { if (Math.abs(dx) < 6) return; held.moved = true; spin = null; held.yaw = yaw; held.x = e.clientX; device.classList.add("is-held"); device.setPointerCapture(e.pointerId); return; }
    yaw = held.yaw + dx * 0.55; pitch = Math.max(-22, Math.min(22, held.pitch - (e.pointerType === "mouse" ? (e.clientY - held.y) * 0.12 : 0)));
    held.v = 0.7 * held.v + 0.3 * ((e.clientX - held.last) / Math.max(1, e.timeStamp - held.t)); held.last = e.clientX; held.t = e.timeStamp; stale = true;
  });
  const drop = () => {
    if (!held) return;
    const h = held; held = null;
    if (!h.moved) return;
    device.classList.remove("is-held");
    /* a flick carries on, then the phone settles on the nearest front */
    home = Math.round((yaw + h.v * 260 - REST) / 360) * 360 + REST;
    setTimeout(() => device.removeEventListener("click", mute, true), 0);
  };
  const mute = (e) => { e.stopPropagation(); e.preventDefault(); };
  addEventListener("pointerup", (e) => { if (held?.moved) device.addEventListener("click", mute, true); drop(e); });
  addEventListener("pointercancel", drop);

  return {
    spin: (ms = 2600) => {
      if (calm) { home = yaw = REST; pitch = TILT; stale = true; return Promise.resolve(); }
      return new Promise((done) => { spin = { from: performance.now(), ms, a: yaw, b: Math.round((yaw - REST) / 360 + 1) * 360 + REST, p: pitch, done }; });
    },
    pose: (y, p) => { home = yaw = y; pitch = p; lean = nod = 0; pose(); },
  };
};
