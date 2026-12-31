// 立體的東西都在這裡：被切開的 Cut 和 90、一週的柱子、計畫進度的方塊
// 對外：THREE3D.load()、size(w,h)、draw(要畫哪些)、g90／bars／prog 三組物件的動作
const THREE3D = (() => {
  const CUT = 18 * Math.PI / 180, FOV = 28, DIST = 9;      // 90 的切線角度，跟 glyph.js 切好的兩半一致
  const cv = document.querySelector('.stage > canvas'), DAYS = ['一', '二', '三', '今天', '五', '六', '日'];
  let R, scene, cam, key, envDim, envDay, W = 1, H = 1, unit = 1, dpr = 1;
  const g90 = {}, bars = {}, prog = {}, dice = {};

  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });

  // 相鄰的面夾角小就把法線平均掉，曲面才會滑順
  function soften(g, deg) {
    const p = g.attributes.position, n = g.attributes.normal, m = new Map(), lim = Math.cos(deg * Math.PI / 180), out = new Float32Array(n.count * 3);
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2000)).join(); (m.get(k) || m.set(k, []).get(k)).push(i); }
    for (const l of m.values()) for (const i of l) {
      let x = 0, y = 0, z = 0; const a = n.getX(i), b = n.getY(i), c = n.getZ(i); if (Math.abs(c) > .9999) { out.set([0, 0, c], i * 3); continue; }   // 正面背面保持全平，不然會有三角形的反光
      for (const j of l) { const d = n.getX(j), e = n.getY(j), f = n.getZ(j); if (a * d + b * e + c * f > lim) { x += d; y += e; z += f; } }
      const q = Math.hypot(x, y, z) || 1; out.set([x / q, y / q, z / q], i * 3);
    }
    g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
  }

  function studio(wall, k) {                                // 攝影棚：一面牆加幾片柔光燈，當作反射的環境
    const env = new THREE.Scene(), bx = new THREE.BoxGeometry(1, 1, 1);
    const add = (c, i, s, p, side) => { const m = new THREE.Mesh(bx, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side })); m.scale.set(...s); m.position.set(...p); env.add(m); };
    add(wall, k, [22, 14, 22], [0, 0, 0], THREE.BackSide);
    add('#fff', 7, [8, .2, 3], [-2, 6.6, 3]); add('#fff', 6, [.2, 9, 2.4], [-9, 1, 5]); add('#fff', 5, [.2, 10, 1], [9, 0, 6]); add('#fff', 1.5, [9, 3, .2], [-2, 4, 10.5]);
    const pm = new THREE.PMREMGenerator(R), t = pm.fromScene(env, .02).texture; pm.dispose(); return t;
  }

  function box(w, h, d, r, b) {                             // 圓角方塊，中心在原點
    const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b, q = Math.min(r, x, y);
    s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 6 });
    g.translate(0, 0, -d / 2 + b); g.computeVertexNormals(); return soften(g, 40);
  }

  function frame(w, h, d, e, r) {                              // 空心的柱子：只有一圈邊，中間是空的
    const ring = (P, x, y, q) => { P.moveTo(-x + q, -y); P.lineTo(x - q, -y); P.quadraticCurveTo(x, -y, x, -y + q); P.lineTo(x, y - q); P.quadraticCurveTo(x, y, x - q, y); P.lineTo(-x + q, y); P.quadraticCurveTo(-x, y, -x, y - q); P.lineTo(-x, -y + q); P.quadraticCurveTo(-x, -y, -x + q, -y); return P; };
    const s = ring(new THREE.Shape(), w / 2, h / 2, r); s.holes = [ring(new THREE.Path(), w / 2 - e, h / 2 - e, r / 2)];
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -d / 2); g.computeVertexNormals(); return soften(g, 40);
  }

  function label(w, h, px, paint) {                         // 把字畫成貼紙，貼在立體物件上
    const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px);
    paint(c.getContext('2d'), c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
  }
  const word = (text, size, color, font = '"Cut Latin","Cut TC","PingFang TC","Microsoft JhengHei",sans-serif') => (x, w, h) => { x.font = `900 ${h * size}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(text, w / 2, h * .54); };

  function build() {
    R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.autoClear = false;
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(FOV, 1, .1, 100); cam.position.z = DIST;
    envDim = studio('#6a6a6a', .55); envDay = studio('#e6e6e6', .75);
    key = new THREE.DirectionalLight(0xffffff, .95); key.position.set(-4, 6, 7); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -.002; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
    scene.add(key, new THREE.AmbientLight(0xffffff, .12));

    const mat = (color, o) => new THREE.MeshPhysicalMaterial(Object.assign({ color, roughness: .30, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .78 }, o));
    const lin = c => new THREE.Color(c).convertSRGBToLinear(), white = mat('#fffaf4'), flesh = mat('#161616', { roughness: .5, clearcoat: .25, clearcoatRoughness: .3, envMapIntensity: .22 });
    const coral = mat(lin('#ff2a0a'), { envMapIntensity: .46 }), ink = mat(lin('#241e1a'), { roughness: .34, envMapIntensity: .55 }), dash = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), glowRed = new THREE.MeshBasicMaterial({ color: lin('#ff4a2b'), toneMapped: false });
    const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };

    // ---- 90 ----
    const cut90 = (list, face) => {
      const g = new THREE.Group();
      for (const poly of list) {
        if (poly[0].length < 3 || Math.abs(poly[0].reduce((s, p, i, r) => s + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0)) < .06) continue;   // 切下來的小碎屑不要
        const [o, ...hs] = poly.map(r => r.map(p => new THREE.Vector2(p[0], p[1])));
        const s = new THREE.Shape(o); s.holes = hs.map(h => new THREE.Path(h));
        const geo = new THREE.ExtrudeGeometry(s, { depth: .62, bevelEnabled: true, bevelThickness: .035, bevelSize: .03, bevelOffset: -.03, bevelSegments: 5, curveSegments: 1 });
        geo.translate(0, 0, -.31); geo.computeVertexNormals(); soften(geo, 26);
        // 切面另外上色：法線垂直於刀線、又貼著刀線的面
        const p = geo.attributes.position, n = geo.attributes.normal, idx = [[], []], sl = Math.tan(CUT);
        for (let i = 0; i < p.count; i += 3) {
          let c = 0; for (let j = 0; j < 3; j++) if (Math.abs(p.getY(i + j) - p.getX(i + j) * sl) < .05 && Math.abs(n.getX(i + j) * -Math.sin(CUT) + n.getY(i + j) * Math.cos(CUT)) > .6) c++;
          idx[c === 3 ? 1 : 0].push(i, i + 1, i + 2);
        }
        geo.setIndex([...idx[0], ...idx[1]]); geo.clearGroups(); geo.addGroup(0, idx[0].length, 0); geo.addGroup(idx[0].length, idx[1].length, 1);
        g.add(mesh(geo, [white, face]));
      }
      return g;
    };
    g90.all = new THREE.Group(); g90.up = cut90(G90.up, flesh); g90.dn = cut90(G90.dn, flesh); g90.all.add(g90.up, g90.dn);
    g90.cut = cut90(GCUT.all, white); g90.cutUp = cut90(GCUT.up, flesh); g90.cutDn = cut90(GCUT.dn, flesh); g90.all.add(g90.cut, g90.cutUp, g90.cutDn); for (const m of [g90.cut, g90.cutUp, g90.cutDn]) m.scale.set(.75, .75, 1);   // 縮到跟 90 一樣寬
    g90.axis = new THREE.Vector3(Math.cos(CUT), Math.sin(CUT), 0);   // 翻面時繞著跟刀線平行的軸

    // ---- 一週的柱子：每天預算在高度 B，今天超過一截，後三天是空心的，各切掉一截後填滿 ----
    const B = 1.5, PW = .185, PITCH = .262, KC = 1320, r = .010, bv = .010, solid = (w, h, m = white) => mesh(box(w, h, w, r, bv), m), empty = h => mesh(frame(PW, h, PW, .018, r + bv), white);
    const LESS = [95, 57, 120].map(k => k / KC), HGT = [1240 / KC, 1290 / KC, 1260 / KC, 1, ...LESS.map(k => 1 - k)], CAP = [0, 0, 0, 400 / KC, ...LESS];
    Object.assign(bars, { B, LESS: LESS.reduce((a, k) => a + k) / 3, all: new THREE.Group(), col: [], tag: [], top: [], full: [], fill: [] });
    DAYS.forEach((d, i) => {
      const x = (i - 3) * PITCH, h = HGT[i] * B, c = CAP[i] * B, g = new THREE.Group(), m = i > 3 ? empty(h) : solid(PW, h);
      m.position.y = h / 2; g.position.x = x; g.add(m); bars.all.add(g); bars.col.push(g);
      const l = label(.34, .17, 380, word(d, d.length > 1 ? .66 : .74, '#fff')); l.position.set(x, -.17, PW / 2); bars.all.add(l); bars.tag.push(l);
      if (!c) return;
      const e = i === 3 ? bv * 2 : 0, t = i === 3 ? solid(PW, c + e, coral) : empty(c); t.userData = { y: h + (c - e) / 2, x, h: c + e }; bars.all.add(t); bars.top[i] = t;      // 紅柱往下咬進白柱一點，接縫才不會凹一圈
      if (i === 3) return;
      const f = empty(h + c); f.position.y = (h + c) / 2; g.add(f); bars.full[i] = f; m.visible = false; g.userData.cut = m;
      // 填滿用的實心柱：只移動上半部的點，圓角才不會被壓扁
      const s = solid(PW + .006, h + .006), p = s.geometry.attributes.position, y0 = Float32Array.from({ length: p.count }, (_, n) => p.getY(n) + h / 2); s.frustumCulled = false; s.visible = false; g.add(s); bars.fill.push(s);
      s.userData.to = z => { const d = (.07 - h) * (1 - z); for (let n = 0; n < p.count; n++) p.setY(n, y0[n] > h / 2 ? y0[n] + d : y0[n]); p.needsUpdate = true; };
    });
    bars.blade = new THREE.Mesh(new THREE.BoxGeometry(1.5, .016, .02), dash); bars.all.add(bars.blade);

    // ---- 計畫進度：一公斤一欄、一欄 10 格、一格 0.1 公斤（同 App 總覽） ----
    const GW = .27, GH = .108, PX = .362, PY = .158, flat = c => new THREE.MeshBasicMaterial({ color: lin(c), toneMapped: false }), black = flat('#000000'), pale = flat('#e4e4e4');
    const side = flat('#262626'), top = flat('#3d3d3d'), skin = [side, side, top, top, black, black], part = (w, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, GW), skin); prog.all.add(m); return m; };      // 正面純黑，側面和上面淺一點，不反光
    Object.assign(prog, { GW, GH, PX, PY, all: new THREE.Group(), slab: [], hole: [], col: [], gate: [], gateOff: [], day: [] });
    for (let n = 0; n < 50; n++) { const h = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH), pale); h.position.set((Math.floor(n / 10) - 2) * PX, (9.5 - n % 10) * PY, 0); prog.all.add(h); prog.hole.push(h); prog.slab.push(part(GW, GH)); }
    for (let i = 0; i < 5; i++) prog.col.push(part(GW, GH * 10)); prog.block = part(GW * 5, GH * 10); prog.block.position.y = 5 * PY;
    ['56', '55', '54', '53', '52'].forEach((g, i) => { for (const [k, c] of [['gate', '#111'], ['gateOff', '#a3a3a3']]) { const l = label(.36, .18, 380, word(g, .80, c)); l.position.set((i - 2) * PX, -.17, GW / 2); prog.all.add(l); prog[k].push(l); } });
    ['D18', 'D36', 'D54', 'D72', 'D90'].forEach((d, i) => { const l = label(.36, .16, 380, word(d, .72, '#111')); l.position.set((i - 2) * PX, 10 * PY + .10, GW / 2); prog.all.add(l); prog.day.push(l); });
    const kg = label(1.2, .5, 420, word('5 kg', .92, '#fff')); kg.position.z = GW / 2 + .004; prog.block.add(kg);
    prog.v = new THREE.Mesh(new THREE.BoxGeometry(.02, 2.1, .02), black); prog.h = new THREE.Mesh(new THREE.BoxGeometry(2.4, .02, .02), black); prog.all.add(prog.v, prog.h);

    // ---- 骰子：白色，六面是六個不同的熱量 ----
    const S = 1.9, rad = .30, dg = new THREE.BoxGeometry(S, S, S, 20, 20, 20), dp = dg.attributes.position, dn = dg.attributes.normal, v3 = new THREE.Vector3(), core = new THREE.Vector3(), lim = S / 2 - rad, cl = x => Math.min(lim, Math.max(-lim, x)); dice.S = S;
    for (let i = 0; i < dp.count; i++) { v3.fromBufferAttribute(dp, i); core.set(cl(v3.x), cl(v3.y), cl(v3.z)); v3.sub(core).normalize(); dn.setXYZ(i, v3.x, v3.y, v3.z); dp.setXYZ(i, core.x + v3.x * rad, core.y + v3.y * rad, core.z + v3.z * rad); }
    const die = new THREE.Group(), Q = new THREE.Quaternion(), hf = Math.PI / 2; dice.all = new THREE.Group(); dice.tilt = new THREE.Group();
    die.add(new THREE.Mesh(dg, mat('#ffffff', { roughness: .42, clearcoat: .3, clearcoatRoughness: .14, envMapIntensity: .72 })));
    const face = (paint, x, y) => { const m = label(S * .94, S * .94, 290, paint), e = new THREE.Euler(x, y, 0); m.rotation.copy(e); m.position.set(0, 0, S / 2 + .004).applyEuler(e); die.add(m); return m; }, num = '"Cut Latin",sans-serif';
    const SIDE = [[0, 0], [0, hf], [0, -hf], [0, Math.PI], [-hf, 0], [hf, 0]], FRONT = SIDE.map(([x, y]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0)).invert());
    ['1,550', '1,850', '1,680', '2,000', '1,480', '1,730'].forEach((t, i) => face((x, w) => { x.fillStyle = '#111'; x.textAlign = 'center'; x.font = `900 ${w * .297}px ${num}`; x.fillText(t, w / 2, w * .555); x.font = `900 ${w * .129}px ${num}`; x.fillText('kcal', w / 2, w * .723); }, ...SIDE[i]));
    const AX = [[1, .4, .2], [-.3, 1, .3], [.7, -.8, .2], [-1, .2, -.4], [.2, 1, -.6], [1, -.3, .5]].map(a => new THREE.Vector3(...a).normalize());
    dice.turn = (a, b, z) => { die.quaternion.copy(FRONT[a]).slerp(FRONT[b], z); Q.setFromAxisAngle(AX[b], z * Math.PI * 2); die.quaternion.premultiply(Q); };   // 多轉一整圈，看起來才像在擲
    dice.shade = label(3.6, 1.0, 60, (x, w, h) => { x.scale(w / 100, h / 100); const q = x.createRadialGradient(50, 50, 5, 50, 50, 50); q.addColorStop(0, 'rgb(0 0 0 / .34)'); q.addColorStop(.5, 'rgb(0 0 0 / .11)'); q.addColorStop(1, 'rgb(0 0 0 / 0)'); x.fillStyle = q; x.fillRect(0, 0, 100, 100); });
    dice.tilt.add(die); dice.all.add(dice.shade, dice.tilt); dice.turn(5, 5, 0);

    scene.add(g90.all, bars.all, prog.all, dice.all);
    size(innerWidth, cv.clientHeight);
    // 先各畫一次，讓顯示卡把材質準備好，之後第一次出現才不會頓
    draw({ g90: true }); draw({ bars: [{ keep: [], dx: 0, dy: 0 }] }); draw({ prog: [] }); draw({ dice: [{ keep: [], dx: 0, dy: 0 }] }); R.clear();
  }

  async function load() {
    await Promise.all([script('cut90/home/three.min.js'), document.fonts.load('900 60px "Cut Latin"', '1 kg').catch(() => 0), document.fonts.load('900 60px "Cut TC"', DAYS.join('')).catch(() => 0)]);
    build();
  }

  function size(w, h) {
    W = w; H = h; unit = 2 * Math.tan(FOV / 2 * Math.PI / 180) * DIST / h; api.unit = unit;   // 1 px 等於多少世界單位
    if (!R) return; dpr = Math.min(2, devicePixelRatio || 1); R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }

  // 畫面上的一條線變成一片剪裁面：線經過 (x,y)px（畫面中心為原點，y 向下），角度 a，留下 side 那一側（1＝上面）
  const far = () => new THREE.Plane(new THREE.Vector3(0, 0, 1), 50);   // 什麼都不剪
  function plane(x, y, a, side) {
    const A = new THREE.Vector3((x - 500 * Math.cos(a)) * unit, -(y + 500 * Math.sin(a)) * unit, 0), B = new THREE.Vector3((x + 500 * Math.cos(a)) * unit, -(y - 500 * Math.sin(a)) * unit, 0);
    const p = new THREE.Plane().setFromCoplanarPoints(cam.position.clone(), A, B), t = new THREE.Vector3((x - 900 * Math.sin(a) * side) * unit, -(y - 900 * Math.cos(a) * side) * unit, 0);
    return p.distanceToPoint(t) < 0 ? p.negate() : p;
  }

  // d.bars＝[{keep:[剪裁面], dx, dy}]：切成兩半時畫兩次，各往一邊移；d.prog＝[剪裁面]；d.g90＝true
  function draw(d) {
    if (!R) return; R.setViewport(0, 0, W, H); R.clear();
    const only = g => { g90.all.visible = g === g90; bars.all.visible = g === bars; prog.all.visible = g === prog; dice.all.visible = g === dice; }, two = l => [l[0] || far(), l[1] || far()];
    if (d.prog) { only(prog); scene.environment = envDay; R.clippingPlanes = two(d.prog); R.render(scene, cam); R.clearDepth(); }
    for (const [k, grp, env] of [['dice', dice, envDay], ['bars', bars, envDim]]) if (d[k]) { only(grp); scene.environment = env; for (const p of d[k]) { R.clippingPlanes = two(p.keep); R.setViewport(p.dx, -p.dy, W, H); R.render(scene, cam); R.clearDepth(); } R.setViewport(0, 0, W, H); }
    if (d.g90) { only(g90); scene.environment = envDim; R.clippingPlanes = []; R.render(scene, cam); }
  }

  const api = { CUT, load, size, draw, plane, g90, bars, prog, dice, unit };
  return api;
})();
