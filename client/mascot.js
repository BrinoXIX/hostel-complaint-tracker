import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// All pieces share the same stage, so the face, floating charms and headphones
// have real perspective and occlude one another when the character turns.
export function mount(canvas, role) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: false,
  });
  const width = Math.min(
    980,
    Math.max(360, Math.round(canvas.clientWidth * devicePixelRatio)),
  );
  renderer.setSize(width, Math.round((width * 620) / 980), false);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(35, 980 / 620, 0.1, 50);
  camera.position.z = 7.9;
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  };
  const yellow = 0xffb914,
    black = 0x171329,
    purple = 0x6732e6,
    lavender = 0xb79aff,
    white = 0xfffaff,
    pink = 0xff5286;
  function mesh(parent, shape, color, x, y, z, shine = 55) {
    const mat = new T.MeshPhongMaterial({
      color,
      shininess: shine,
      specular: color === black ? 0x222235 : 0x606060,
    });
    const m = new T.Mesh(shape, mat);
    parent.add(m);
    m.position.set(x, y, z);
    return m;
  }
  function ball(p, c, x, y, z, w, h = w, d = w) {
    const m = mesh(p, new T.SphereGeometry(1, 48, 32), c, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  function bar(p, c, x, y, z, w, h, d, r) {
    return mesh(p, new RoundedBoxGeometry(w, h, d, 5, r), c, x, y, z);
  }
  function tube(p, c, pts, r) {
    const curve = new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v)));
    return mesh(p, new T.TubeGeometry(curve, 48, r, 16, false), c, 0, 0, 0);
  }
  function sticker(p, c, points, depth, bevel) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return mesh(
      p,
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelSegments: 6,
        bevelThickness: bevel,
        bevelSize: bevel,
      }),
      c,
      0,
      0,
      -depth / 2,
    );
  }
  const light = (color, intensity, x, y, z) => {
    const l = new T.DirectionalLight(color, intensity);
    l.position.set(x, y, z);
    scene.add(l);
  };
  scene.add(new T.HemisphereLight(0xfff6ff, 0xffb2a1, 1.54));
  light(0xfff4dc, 2.05, -4, 6, 4);
  light(0xfff7ff, 1.4, 4, 2, -2);
  light(0xb698ff, 1.3, 3, -4, -1);
  const head = group(scene, 0, -0.1, 0);
  ball(head, yellow, 0, 0, 0, 1.58, 1.56, 1.52);
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = group(head, side * 0.51, 0.25, 1.416);
    eye.rotation.y = side * 0.31;
    ball(eye, black, 0, 0, 0, 0.156, 0.35, 0.073);
    ball(eye, white, -0.036, 0.15, 0.066, 0.04, 0.061, 0.017);
    eyes.push(eye);
    const cheek = ball(
      head,
      0xff7853,
      side * 0.89,
      -0.18,
      1.24,
      0.2,
      0.093,
      0.03,
    );
    cheek.rotation.y = side * 0.64;
    if (role === "warden") {
      const glass = mesh(
        head,
        new T.TorusGeometry(0.448, 0.053, 12, 64),
        black,
        side * 0.51,
        0.23,
        1.51,
      );
      glass.rotation.y = side * 0.28;
    }
  }
  if (role === "warden")
    bar(head, black, 0, 0.26, 1.65, 0.23, 0.09, 0.075, 0.035);
  const smile = [];
  for (let n = -12; n <= 12; n++) {
    const x = n * 0.055,
      y = -0.61 + 0.7 * x * x;
    smile.push([x, y, 1.52 * Math.sqrt(1 - (x * x + y * y) / 2.45)]);
  }
  tube(head, black, smile, 0.075);
  for (const pt of [smile[0], smile.at(-1)]) ball(head, black, ...pt, 0.078);
  if (role === "staff") {
    mesh(
      head,
      new T.SphereGeometry(1.68, 48, 32, 0, Math.PI * 2, 0, 1.11),
      0xff6924,
      0,
      0.035,
      0,
    );
    ball(head, 0xff7b32, 0, 0.78, 0.22, 1.85, 0.125, 1.8);
    tube(
      head,
      0xff8733,
      [
        [0, 0.91, -1.39],
        [0, 1.63, -0.6],
        [0, 1.75, 0],
        [0, 1.62, 0.65],
        [0, 0.86, 1.46],
      ],
      0.109,
    );
  } else {
    const arch = Array.from({ length: 25 }, (_, i) => [
      1.72 * Math.cos((i * Math.PI) / 24),
      1.87 * Math.sin((i * Math.PI) / 24),
      -0.07,
    ]);
    tube(head, black, arch, 0.171);
    tube(
      head,
      lavender,
      arch.map(([x, y, z]) => [x * 1.055, y * 1.05, z]),
      0.132,
    );
    for (const s of [-1, 1]) {
      const pad = group(head, s * 1.61, 0, 0);
      pad.rotation.z = s * 0.1;
      ball(pad, black, 0, 0, 0, 0.316, 0.78, 0.72);
      ball(pad, purple, s * 0.23, 0, 0, 0.32, 0.705, 0.66);
      ball(pad, lavender, s * 0.43, 0, 0, 0.17, 0.54, 0.49);
      ball(pad, 0x7842ed, s * 0.52, 0, 0, 0.108, 0.395, 0.351);
    }
  }
  // A folded thumb and two curled fingers leave a V sign.
  const hand = group(scene, 2.1, -0.84, 1);
  hand.scale.setScalar(0.81);
  ball(hand, white, 0, 0, 0, 0.58, 0.62, 0.39);
  for (const [x, y, h, r] of [
    [-0.26, 0.68, 1.34, 0.26],
    [0.22, 0.73, 1.44, -0.22],
  ]) {
    const f = bar(hand, white, x, y, 0, 0.365, h, 0.38, 0.18);
    f.rotation.z = r;
  }
  for (let i = 0; i < 2; i++) {
    const f = bar(
      hand,
      white,
      0.51 - i * 0.31,
      0.11 + i * 0.05,
      0.25,
      0.35,
      0.65,
      0.39,
      0.17,
    );
    f.rotation.z = -0.21;
  }
  bar(hand, white, -0.15, -0.01, 0.39, 0.39, 0.87, 0.36, 0.18).rotation.z =
    -1.04;
  bar(hand, lavender, 0, -0.54, 0, 0.84, 0.33, 0.71, 0.155);
  const star = group(scene, -2.45, 0.87, 0.6);
  sticker(
    star,
    0x73ffcd,
    Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 0.23 : 0.46;
      return [Math.sin(a) * r, Math.cos(a) * r];
    }),
    0.17,
    0.064,
  );
  const bolt = group(scene, -2.48, -0.99, 1);
  sticker(
    bolt,
    pink,
    [
      [0.04, 0.52],
      [-0.38, -0.04],
      [-0.03, -0.04],
      [-0.15, -0.53],
      [0.4, 0.09],
      [0.04, 0.09],
      [0.24, 0.52],
    ],
    0.15,
    0.051,
  );
  const heart = group(scene, 2.45, 1.19, 0);
  const shape = new T.Shape();
  shape.moveTo(0, -0.41);
  shape.bezierCurveTo(-1, 0.25, -0.32, 0.63, 0, 0.29);
  shape.bezierCurveTo(0.32, 0.63, 1, 0.25, 0, -0.41);
  mesh(
    heart,
    new T.ExtrudeGeometry(shape, {
      depth: 0.12,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 6,
    }),
    pink,
    0,
    0,
    0,
  );
  const zone = canvas.parentElement;
  let frame = 0,
    last = 0,
    inside = true,
    x = 0,
    y = 0,
    spin = 0,
    goal = 0;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const move = (e) => {
    const r = zone.getBoundingClientRect();
    x = (e.clientX - r.left) / r.width - 0.5;
    y = (e.clientY - r.top) / r.height - 0.5;
  };
  const reset = () => {
      x = y = 0;
    },
    click = () => {
      goal += Math.PI * 2;
    };
  zone.addEventListener("pointermove", move);
  zone.addEventListener("pointerleave", reset);
  zone.addEventListener("click", click);
  const watch = new IntersectionObserver(([e]) => {
    inside = e.isIntersecting;
  });
  watch.observe(canvas);
  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (!inside || now - last < 33 || (reduce.matches && last)) return;
    last = now;
    const t = reduce.matches ? 0 : now / 1000;
    spin += (goal - spin) * 0.084;
    head.position.y = -0.1 + Math.sin(t * 1.8) * 0.078;
    head.rotation.set(
      0.04 + y * 0.32,
      -0.34 + 0.08 * Math.sin(t) + x * 0.7 + spin,
      0.18 + 0.045 * Math.sin(t * 1.8),
    );
    eyes.forEach(
      (e) =>
        (e.scale.y =
          0.99 - 0.92 * Math.pow(Math.max(0, Math.cos(t * 1.81 - 2.9)), 110)),
    );
    hand.rotation.set(0.03, -0.4, -0.39 + 0.14 * Math.sin(t * 2.5));
    hand.position.y = -0.76 + 0.1 * Math.sin(t * 2.5);
    for (const [i, g] of [star, bolt, heart].entries()) {
      g.rotation.set(
        0.13 * Math.sin(t + i),
        0.48 * Math.sin(t * 1.5 + i) + spin,
        -0.33 + 0.47 * Math.sin(t + i * 3),
      );
    }
    renderer.render(scene, camera);
    canvas.style.opacity = 1;
  }
  draw(100);
  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
    zone.removeEventListener("pointermove", move);
    zone.removeEventListener("pointerleave", reset);
    zone.removeEventListener("click", click);
    scene.traverse((m) => {
      m.geometry?.dispose();
      m.material?.dispose();
    });
    renderer.dispose();
  };
}
