import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Procedural models share a single WebGL scene. No external model assets.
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
  const yellow = 0xffb715,
    black = 0x211f35,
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
  scene.add(new T.HemisphereLight(0xfff6ff, 0xc8bcea, 1.54));
  light(0xfff4dc, 1.94, -4, 6, 4);
  light(0xfff7ff, 1.4, 4, 2, -2);
  light(0xb698ff, 1.3, 3, -4, -1);
  const silver = 0xc9d8ff,
    steel = 0x627199,
    mint = 0x36e6be,
    red = 0xff492c;
  const kit = group(scene);
  const box = group(kit, 0, -0.69, 0);
  const body = { student: yellow, staff: red, warden: mint }[role];
  const trim = { student: 0xed7309, staff: 0xc42119, warden: 0x058b83 }[role];
  // Two shells, recessed hinge, stop blocks, ribbed grip and locking buckles.
  bar(box, black, 0, -0.64, 0, 3.53, 0.39, 1.78, 0.16);
  bar(box, body, 0, -0.14, 0, 3.55, 1.19, 1.8, 0.18);
  bar(box, trim, 0, 0.382, 0, 3.59, 0.18, 1.83, 0.074);
  bar(box, black, 0, 0.46, 0, 3.61, 0.14, 1.85, 0.055);
  bar(box, body, 0, 0.756, 0, 3.64, 0.55, 1.89, 0.145);
  bar(box, body, 0, 0.987, 0, 3.23, 0.24, 1.62, 0.12);
  for (const side of [-1, 1]) {
    const x = side * 1.11;
    bar(box, black, x, 0.36, 0.948, 0.485, 0.8, 0.129, 0.07);
    bar(box, steel, x, 0.425, 1.012, 0.36, 0.586, 0.081, 0.038);
    bar(box, silver, x, 0.377, 1.066, 0.34, 0.4, 0.12, 0.043);
    bar(box, white, x, 0.606, 1.065, 0.385, 0.091, 0.11, 0.041);
    bar(box, black, x, 0.325, 1.13, 0.2, 0.05, 0.02, 0.009);
    for (const offset of [-1, 1]) {
      ball(box, steel, x + 0.096 * offset, 0.47, 1.126, 0.026, 0.026, 0.012);
      bar(
        box,
        trim,
        side * 1.55,
        -0.215,
        offset * 0.861,
        0.116,
        0.719,
        0.11,
        0.046,
      );
    }
    for (let k = -1; k <= 1; k++)
      bar(box, trim, side * 1.768, -0.159, k * 0.28, 0.065, 0.717, 0.122, 0.03);
    bar(box, black, side * 0.68, 1.102, 0, 0.378, 0.108, 0.511, 0.049);
    bar(box, black, side * 0.66, 1.354, 0, 0.19, 0.51, 0.257, 0.081);
  }
  bar(box, black, 0, 1.602, 0, 1.507, 0.25, 0.282, 0.1);
  for (let i = -5; i <= 5; i++)
    bar(box, 0x3a3551, i * 0.09, 1.603, 0, 0.057, 0.273, 0.294, 0.029);
  bar(box, black, 0, -0.089, 0.93, 0.81, 0.72, 0.105, 0.1);
  sticker(
    group(box, 0, -0.083, 0.994),
    yellow,
    [
      [0.02, 0.24],
      [-0.17, -0.03],
      [-0.035, -0.03],
      [-0.116, -0.24],
      [0.17, 0.039],
      [0.03, 0.039],
      [0.133, 0.24],
    ],
    0.026,
    0.017,
  );
  // Extrusions preserve the openings through each steel part as it turns.
  function plate(parent, shape, depth, color, round = 0.035) {
    return mesh(
      parent,
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelSegments: 4,
        bevelSize: round,
        bevelThickness: round,
      }),
      color,
      0,
      0,
      -depth / 2,
    );
  }
  function ring(parent, n, rad, hole, depth, color, teeth = false) {
    const shape = new T.Shape();
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n,
        r = teeth && i % 4 < 2 ? rad * 0.754 : rad;
      shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    const path = new T.Path();
    path.absarc(0, 0, hole, 0, Math.PI * 2, true);
    shape.holes.push(path);
    return plate(parent, shape, depth, color);
  }
  const spanner = group(kit, -1.17, 0.86, -0.32);
  bar(spanner, silver, 0, -0.38, 0, 0.314, 2.16, 0.201, 0.081);
  bar(spanner, steel, 0, -0.255, 0.1, 0.155, 1.23, 0.029, 0.014);
  const jaw = new T.Shape();
  jaw.moveTo(-0.37, 1.1);
  jaw.bezierCurveTo(-0.92, 0.54, -0.29, 0.1, 0, 0.1);
  jaw.bezierCurveTo(0.49, 0.1, 0.828, 0.85, 0.2, 1.184);
  jaw.lineTo(0.25, 0.71);
  jaw.lineTo(0.072, 0.563);
  jaw.lineTo(-0.222, 0.598);
  jaw.lineTo(-0.324, 0.75);
  jaw.closePath();
  plate(spanner, jaw, 0.23, silver, 0.045);
  ring(group(spanner, 0, -1.46, 0), 16, 0.31, 0.19, 0.21, silver);
  const driver = group(kit, 1.17, 0.91, -0.31);
  bar(driver, silver, 0, -0.54, 0, 0.159, 1.84, 0.16, 0.076);
  bar(driver, black, 0, 0.47, 0, 0.46, 1.32, 0.46, 0.204);
  const grip = role === "staff" ? yellow : red;
  bar(driver, grip, 0, 0.517, 0, 0.489, 1.075, 0.49, 0.21);
  for (let i = 0; i < 6; i++) {
    const stripe = group(driver);
    stripe.rotation.y = (i * Math.PI) / 3;
    bar(stripe, black, 0, 0.54, 0.228, 0.072, 0.654, 0.048, 0.022);
  }
  bar(driver, grip, 0, -0.11, 0, 0.56, 0.165, 0.56, 0.078);
  const extra = group(kit, 0.11, 1.16, -0.83);
  if (role === "warden") {
    bar(extra, 0x423495, 0, -0.33, 0, 1.319, 1.99, 0.141, 0.066);
    bar(extra, white, 0, -0.33, 0.083, 1.18, 1.81, 0.063, 0.03);
    bar(extra, silver, 0, 0.62, 0.15, 0.702, 0.299, 0.117, 0.055);
    for (let i = 0; i < 3; i++) {
      const y = 0.26 - i * 0.35;
      tube(
        extra,
        0x009f7a,
        [
          [-0.48, y, 0.14],
          [-0.395, y - 0.062, 0.14],
          [-0.283, y + 0.075, 0.14],
        ],
        0.028,
      );
      bar(extra, steel, 0.109, y, 0.136, 0.56, 0.065, 0.042, 0.02);
    }
  } else if (role === "staff") {
    bar(extra, yellow, 0, -0.55, 0, 0.241, 2.3, 0.25, 0.096);
    bar(extra, steel, 0.01, 0.55, 0, 1.262, 0.426, 0.453, 0.093);
    bar(extra, silver, 0.616, 0.55, 0, 0.236, 0.55, 0.57, 0.055);
    bar(extra, black, -0.55, 0.55, 0, 0.32, 0.48, 0.5, 0.07);
  } else {
    // Paintbrush with contrasting ferrule and a dipped bristle tip.
    bar(extra, red, 0, -0.71, 0, 0.283, 1.862, 0.248, 0.106);
    bar(extra, yellow, 0, 0.453, 0, 0.811, 0.778, 0.284, 0.062);
    bar(extra, mint, 0, 0.753, 0, 0.822, 0.246, 0.306, 0.064);
    for (let i = -3; i <= 3; i++)
      bar(
        extra,
        mint,
        i * 0.106,
        0.646,
        0,
        0.111,
        0.18 + 0.161 * Math.cos(i * 2),
        0.312,
        0.05,
      );
    bar(extra, silver, 0, 0.088, 0, 0.852, 0.36, 0.311, 0.047);
    for (const y of [0.032, 0.15])
      bar(extra, steel, 0, y, 0.158, 0.769, 0.024, 0.023, 0.011);
  }
  const gear = group(scene, -2.78, 0.16, 0.39);
  ring(gear, 32, 0.55, 0.209, 0.228, role === "warden" ? yellow : mint, true);
  const nut = group(scene, 2.73, 1.013, 0.51);
  ring(nut, 6, 0.37, 0.167, 0.234, yellow);
  const screw = group(scene, 2.72, -0.74, 0.34);
  bar(screw, silver, 0, 0, 0, 0.18, 0.92, 0.18, 0.078);
  for (let i = -3; i <= 3; i++)
    bar(screw, steel, 0, i * 0.098, 0, 0.243, 0.053, 0.225, 0.023).rotation.z =
      0.212;
  bar(screw, silver, 0, 0.49, 0, 0.523, 0.216, 0.42, 0.091);
  bar(screw, black, 0, 0.547, 0.204, 0.276, 0.071, 0.026, 0.01);
  const washer = group(scene, -2.448, -1.135, 0.52);
  ring(washer, 6, 0.237, 0.117, 0.16, pink);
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
    const wave = Math.sin(t * 1.65);
    // Pull back slightly during the spin to keep projecting tools within the frame.
    kit.scale.setScalar(0.975 - 0.16 * Math.sin((goal - spin) / 2) ** 2);
    kit.position.y = -0.048 + 0.059 * wave;
    kit.rotation.set(
      0.165 + 0.21 * y,
      -0.318 + 0.063 * wave + x * 0.69 + spin,
      0.089 + 0.032 * wave,
    );
    const reach =
      0.12 * Math.sin(t * 1.92) + Math.min(0.095, (goal - spin) * 0.2);
    spanner.rotation.z = 0.473 + 0.073 * wave;
    spanner.position.y = 0.86 + reach;
    driver.rotation.z = -0.48 - 0.088 * Math.cos(t * 1.75);
    driver.position.y = 0.912 - reach * 0.58;
    extra.rotation.z = -0.14 + 0.075 * Math.sin(t * 1.64);
    extra.position.y = 1.16 - 0.058 * wave;
    for (const [i, g] of [gear, nut, screw, washer].entries()) {
      g.rotation.set(
        0.295 + 0.18 * Math.cos(t + i),
        -0.45 + 0.29 * Math.sin(t + i) + spin,
        i === 2 ? -0.813 + 0.212 * wave : t * (i % 2 ? 0.55 : -0.455),
      );
      g.position.y =
        [0.16, 1.013, -0.74, -1.135][i] + 0.128 * Math.sin(t * 2 + i);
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
