// Cut90 首頁的動畫。u＝播到第幾秒，每一幕的時間都在 T 裡
{
  const $ = q => document.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const span = (p, a, b) => clamp((p - a) / (b - a)), smooth = t => t * t * (3 - 2 * t), outCubic = t => 1 - (1 - t) ** 3;
  const inOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, outBack = (t, k = 1.5) => 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2;

  // ---------- 每一幕的時間（秒） ----------
  const T = {
    grow: 1.15,                                  // 先只有字，盤子這時從字後面長出來
    beat: [1.35, 2.4, 3.4, 4.4],                 // 四盤，每盤配一段字，同時換
    blade: 5.75, slide: 6.15, gap: 6.41, open: 7.7,  // 一刀（之後停格）、兩半錯開、裂縫、整個打開
    f: [7.9, 12.26, 19.06, 26.06, 33.86],           // 在猜、校正、先排、每週熱量預算、計畫進度
    cut: [12.26, 19.06, 26.06, 33.86],               // 四次換場的刀
    ask: [2.35, 2.1],                            // 在猜、校正這兩幕有兩句標題，開始後幾秒換第二句
    week: [1.0, 2.0, 3.0],                       // 校正：第一句退場後幾秒對焦（換到第 2、3、4 週），標題同時換一段
    plan: { hit: [1.2, 1.65, 2.1, 2.8, 4.85], tick: [5.55, 5.75, 5.95, 99, 6.15], out: 3.85, say: [.3, 1.65, 3.85, 4.85] },   // 先排：食物黏上、打勾、漢堡滑走、四段標題（這一幕開始後幾秒）
    week7: { say: [.3, 2.3, 3.3, 4.9], day: .75, over: 1.35, week: 3.3, cut: 5.0, fill: 5.32, num: [1.4, 3.4, 4.9] },   // 每週熱量預算：四段標題、今天那根、爆紅、看到整週、切、開始填、三個數字
    goal: { say: [.3, 1.65, 2.95, 3.85], block: .55, cut: 1.75, num: 1.85, gate: 2.6, first: 3.15, gap: .21, go: 3.88, run: 1.6 },   // 計畫進度：四段標題、5 kg 方塊、切開、距離目標、關卡、先彈三格（每格隔多久）、其餘開始彈、彈多久
    close: 40.96, flip: 42.2, end: 43.2, total: 44.85,   // 合成 Cut、切開翻成 90、出現最後的字
  };
  const DICE = .645, LINE = [DICE - .5, 0, 0, 0], ANG = [-18, 18, -18, 18].map(a => a * Math.PI / 180), INK = '#111', GRAY = '#dcdcdc', PAPER = '#fff', SPIN = 40;   // 盤子每秒轉幾度，從頭到尾固定
  const C3 = THREE3D, stage = $('.stage'), up = $('.half.up'), dn = $('.half.dn'), blade = $('.blade'), gap = $('.gap'), get = $('#get'), again = $('#again'), dishes = $$('.dish');
  const S = Object.fromEntries(['c1', 'c2', 'c3'].map(i => [i, document.getElementById(i)]));

  // ---------- 在猜、四個功能的畫面，各做兩份，換場時一份往上、一份往下 ----------
  const GUESS = [['1,250', -5, -17, 0], ['1,480', 5, -6, 0], ['1,210', -4, 16, 1], ['1,560', 6, 11, 1], ['1,410', 9, -15, 2], ['1,320', 0, 0, 9]];   // 校正：數字、錯開多少、第幾次對焦時消失（最後一個留到最後）
  // 先排：[時間, 圖, 名稱, 熱量, 黏住時歪幾度, 從哪裡丟進來]；BAD＝會被換掉的那一樣，跟下一樣在同一格
  const DAY = [['07:00', 'egg', '水煮蛋', 75, -9, -.9, .35], ['12:00', 'poultry_leg', '雞腿便當', 620, 8, .95, -.25], ['16:00', 'avocado', '酪梨牛奶', 204, -7, -.95, .1], ['18:00', 'hamburger', '漢堡套餐', 1080, -6, .95, -.4], ['18:00', 'shrimp', '鮮蝦湯麵', 350, 10, .9, .5]], BAD = 3, BUDGET = 1320, SAY = ['想吃什麼', '先排看看', '讓自己', '聰明挑食'];
  const LAY = [
    { bg: PAPER, ink: INK, ask: [['你每天消耗', '多少熱量'], ['AI 和公式', '都只是在猜']], pop: '' },
    { bg: INK, ink: '#fff', ask: [['你的身體', '才知道答案'], ['Cut90', '每週', '用你的記錄', '校正熱量目標']], pop: '',
      more: `<div class="focus" aria-hidden="true"><i></i><i></i><i></i><i></i>${GUESS.map(g => `<b>${g[0]}</b>`).join('')}<span>kcal</span><em></em></div>` },
    { bg: GRAY, ink: INK, pop: '', more: `<div class="plan"><h2>${SAY.map(t => `<span>${t} </span>`).join('')}</h2>` +
      DAY.map((d, i) => `<div class="card${i === BAD ? ' bad' : ''}"><p class="tm">${d[0]}<span>　${d[3].toLocaleString('en-US')} kcal</span></p><p class="nm">${d[2]}</p><svg viewBox="0 0 21 21" fill="none" stroke="#111" stroke-width="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="9.5"/><path d="M6 10.5L8.9 13.4L15 7.4" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"/></svg></div><div class="fd"><i></i><img src="cut90/home/food/${d[1]}.webp" alt=""></div>`).join('') + '<p class="left"><small></small><span></span><small> kcal</small></p></div>' },
    { bg: INK, ink: '#fff', pop: '', more: `<div class="budget"><h2>${['今天吃多了', '沒關係', '每週熱量預算', '讓你調回來'].map(t => `<span>${t} </span>`).join('')}</h2><p class="left"><small></small><span></span><small> kcal</small></p></div>` },
    { bg: PAPER, ink: INK, more: `<div class="goal"><h2>${['想瘦多少', '還差多少', '每瘦一點', '都看得見'].map(t => `<span>${t} </span>`).join('')}</h2><p class="left">57 → 52<small> kg</small></p><p class="left"><small>距離目標 </small><span></span><small> kg</small></p><p class="left">目標達成</p></div>` },
  ];
  $('.lays').innerHTML = LAY.map((l, i) => [0, 1].map(c => `<div class="lay" data-i="${i}"${c ? ' aria-hidden="true"' : ''} style="background:${l.bg};color:${l.ink};z-index:${9 - i}">${l.ask ? l.ask.map(a => `<h2 class="ask">${a.length > 2 ? a.map(x => `<span class="ln">${x} </span>`).join('') : a.join(' <br>')}</h2>`).join('') : l.h ? `<h2>${l.h}</h2>` : ''}` +
    (l.more || '') + '</div>').join('')).join('');
  const lays = LAY.map((l, i) => $$(`.lay[data-i="${i}"]`).map(el => ({ el, h: $$('h2', el)[0], ask: $$('.ask', el), ln: $$('.ln', el), focus: $$('.focus', el)[0], num: $$('.focus b', el), corner: $$('.focus i', el), kcal: $$('.focus span', el)[0], week: $$('.focus em', el)[0], plan: $$('.plan', el)[0], budget: $$('.budget', el)[0], goal: $$('.goal', el)[0], goals: $$('.goal .left', el), say: $$('.plan h2 span, .budget h2 span, .goal h2 span', el), left: $$('.left', el)[0], food: $$('.fd', el), card: $$('.card', el).map(e => ({ e, tm: $$('.tm', e)[0], kc: $$('.tm span', e)[0], nm: $$('.nm', e)[0], svg: $$('svg', e)[0], dot: $$('circle', e)[0], path: $$('path', e)[0] })) })));
  // 疊放順序：畫面 → 裂縫的字 → 兩半底色 → 立體物件 → 字、食物、刀光、下載
  [['.lays', 0], ['.gap', 1], ['.half.up', 2], ['.half.dn', 2], ['.stage > canvas', 3]].forEach(([q, z]) => { $(q).style.zIndex = z; }); $('.lays').style.position = 'absolute'; $('.lays').style.inset = 0;
  for (const e of [S.c1, S.c2, S.c3, get, again]) e.style.zIndex = 5;
  dishes.forEach(d => { d.style.zIndex = 4; }); $('.under').style.zIndex = 3; blade.style.zIndex = 7;

  // 四拍，每拍一盤食物（九樣排成一圈）配一段字：[食物, 字分幾行, 字的大小（盤子直徑的倍數）]
  const BEATS = [
    [['poultry_leg', 'broccoli', 'egg', 'roasted_sweet_potato', 'tomato', 'poultry_leg', 'broccoli', 'egg', 'bell_pepper'], ['認真飲控', '卻還是沒瘦'], .099],
    [['leafy_green', 'tomato', 'cucumber', 'leafy_green', 'avocado', 'tomato', 'leafy_green', 'cucumber', 'olive'], ['吃得', '乾淨'], .18],
    [['banana', 'egg', 'poultry_leg', 'banana', 'egg', 'roasted_sweet_potato', 'banana', 'egg', 'poultry_leg'], ['規律', '運動'], .18],
    [['avocado', 'carrot', 'egg', 'poultry_leg', 'broccoli', 'strawberry', 'roasted_sweet_potato', 'tomato', 'ear_of_corn'], ['不等於', '會瘦'], .146],
  ];
  const serve = ([food]) => `<div class="course">${food.map((f, i) => { const a = i * 40 * Math.PI / 180, z = { egg: 16, tomato: 18, olive: 14 }[f] || 20.5; return `<img src="cut90/home/food/${f}.webp" alt="" style="left:${(50 + Math.sin(a) * 37).toFixed(1)}%;top:${(50 - Math.cos(a) * 37).toFixed(1)}%;width:${z}%;height:${z}%;rotate:${i * 40 + (i % 2 ? 12 : -12)}deg">`; }).join('')}</div>`;
  const line = (b, k) => `<p class="word${k ? '' : ' first'}">${b[1].join('<br>')}</p>`;
  // 上下兩半各有全部的菜和字，切開時才對得起來
  dishes.forEach(d => { d.innerHTML = `<div class="shade"></div><div class="plate">${BEATS.map(serve).join('')}</div>${BEATS.map(line).join('')}`; });
  $('.under').innerHTML = line(BEATS[0], 0);        // 開場只有字的時候，盤子還沒蓋到的地方是白字
  const meals = dishes.map(d => $$('.course', d)), words = dishes.map(d => $$('.word', d)), white = $('.under .word'), grown = $$('.shade, .plate', dishes[0]);

  // ---------- 尺寸 ----------
  let W = 1, H = 1, phone = false, gh = 1, gs = 1, dish = 1, gapF = 1, p$ = 1;
  function size() {
    W = stage.clientWidth; H = stage.clientHeight; phone = W <= 760; C3.size(W, H);
    gs = phone ? Math.min(W * .84, H * .42 * 1.3) * C3.unit / 2.6 : H * (H < 480 ? .30 : .40) * C3.unit / 2;      // 90 的大小（字形高 2）
    gh = gs * 2 / C3.unit;
    p$ = phone ? Math.min(W / 100, H * .0047) : H * .0054;      // 先排那一幕的單位：手機寬的百分之一
    dish = Math.min(W * 1.26, H * .74); gapF = phone ? W * .22 : Math.min(H * .17, W * .115);        // 盤子的直徑（手機上比畫面寬）、裂縫裡的字
    const st = stage.style; st.setProperty('--d', dish + 'px'); st.setProperty('--gf', gapF.toFixed(1) + 'px'); st.setProperty('--g', Math.round(gh / 2 + (phone ? 40 : H < 480 ? 24 : 56)) + 'px'); st.setProperty('--p', p$.toFixed(3) + 'px'); st.setProperty('--c', (phone ? Math.min(W / 100, H * .0062) : H * .0064).toFixed(3) + 'px');
    split(up, dn, C3.CUT, 200); up.cutPath = up.style.clipPath; 
  }
  // 沿著斜線把同一塊畫面分成上下兩片
  function split(a, b, ang, m = 0, dy = 0) {
    const o = m ? 0 : W, cy = H / 2 + m + dy, k = Math.tan(ang) * (W / 2 + m + o), L = cy + k, Q = cy - k, l = -o, r = W + 2 * m + o, z = H + 2 * m + o;   // 盤子比畫面寬，範圍要超出畫面
    a.style.clipPath = `polygon(${l}px ${-o}px,${r}px ${-o}px,${r}px ${Q + .6}px,${l}px ${L + .6}px)`; b.style.clipPath = `polygon(${l}px ${L}px,${r}px ${Q}px,${r}px ${z}px,${l}px ${z}px)`;
  }
  const away = (ang, b, s) => [-Math.sin(ang) * b * s, -Math.cos(ang) * b * s];     // 離開刀線的方向，s＝1 上、-1 下
  const part = (ang, b, s) => [0, -b * s / Math.cos(ang)];                          // 換場時只往上下分開，左右才不會露邊
  const move = (e, v) => { e.style.transform = `translate3d(${v[0].toFixed(1)}px,${v[1].toFixed(1)}px,0)`; };
  const show = (e, o) => { e.style.opacity = o.toFixed(3); e.style.visibility = o > .002 ? 'inherit' : 'hidden'; };

  // ---------- 刀光 ----------
  function slash(k, ang, dark, dy = 0) {
    const f = Math.sin(Math.PI * clamp(k)); show(blade, f); if (!f) return;
    blade.style.background = dark ? INK : '#fff'; blade.style.boxShadow = dark ? '0 0 22px 5px rgb(0 0 0 / .28)' : '0 0 26px 7px rgb(255 255 255 / .8)';
    blade.style.transform = `translate(${(k - .5) * 50}vmax,${(dy - (k - .5) * .5 * Math.max(W, H) * Math.tan(ang) * (dy ? 1 : 0)).toFixed(1)}px) rotate(${-ang * 180 / Math.PI}deg) scaleY(${.4 + f * 1.3})`;
  }

  // ---------- 三個功能各自浮出來的東西 ----------
  function feature(i, c, s, t) {                       // s＝這一幕開始後幾秒
    const L = lays[i][c], A = T.ask[i];
    if (L.ask.length) {                                 // 兩句用跟食物一樣的效果換
      const z = [outBack(span(s, .30, .68), 1.2) * (1 - span(s, A - .2, A) ** 2), outBack(span(s, A, A + .38), 1.2)];
      L.ask.forEach((e, j) => { const on = j ? s >= A : s > .30 && s < A; e.style.opacity = on ? 1 : 0; e.style.transform = j && L.ln.length ? 'none' : `scale(${Math.max(z[j], .001).toFixed(3)})`; });
    }
    if (L.focus) focusAt(L, s - A, t);
    if (L.plan) planAt(L, s);
    if (L.budget) weekAt(L, s);
    if (L.goal) goalAt(L, s);
  }

  // 校正：六個猜的數字糊在一起，每週少一兩個、往中間靠、清楚一點，最後對準一個
  function focusAt(L, p, t) {
    L.focus.style.visibility = p > 0 ? 'inherit' : 'hidden'; if (p <= 0) return;
    let q = 1; T.week.forEach((a, j) => { q -= [.35, .35, .30][j] * outBack(span(p, a, a + .4), 2.2); }); q = Math.max(0, q);   // q：還有多糊，1 → 0
    const on = span(p, .05, .35), idle = CALM ? 0 : 3, last = T.week[2], c = u => `calc(var(--c) * ${u.toFixed(2)})`;
    L.num.forEach((e, j) => {
      const [, x, y, n] = GUESS[j], die = n < 3 ? 1 - span(p, T.week[n], T.week[n] + .25) : 1;
      e.style.opacity = (on * die * (j === 5 ? lerp(1, .55, q) : .5)).toFixed(3); e.style.filter = q > .004 ? `blur(${c(q * 2.6)})` : 'none';
      e.style.transform = `translate(-50%,-50%) translate(${c((x + Math.sin(t * 1.7 + j * 2.1) * idle) * q)},${c((y + Math.cos(t * 1.3 + j * 1.7) * idle) * q)}) scale(${(1 + q * .08).toFixed(3)})`;
    });
    L.ln.forEach((e, j) => {                            // 一次只有一行：前一行糊掉退場，下一行從模糊變清楚
      const a = j ? T.week[j - 1] : 0, k = span(p, a, a + .4), out = j < T.week.length ? span(p, T.week[j] - .14, T.week[j]) : 0, f = Math.max(1 - k, out);
      e.style.opacity = (clamp(k * 2.5) * (1 - out)).toFixed(3); e.style.filter = f > .004 ? `blur(${c(f * 3)})` : 'none'; e.style.transform = `scale(${lerp(1.16, 1, outBack(k, 1.2)).toFixed(3)})`;
    });
    L.corner.forEach(e => { e.style.transform = `scale(${on})`; }); L.kcal.style.opacity = span(p, last + .15, last + .4);
    L.week.textContent = `第 ${T.week.filter(a => p >= a).length + 1} 週`; L.week.style.opacity = on;
    L.focus.style.width = c(92 + q * 5); L.focus.style.height = c(58 + q * 26);      // 框每次對焦往中間收
    L.focus.style.transform = `translate(-50%,-50%) scale(${(1 - Math.sin(Math.PI * span(p, last + .1, last + .4)) * .05).toFixed(3)})`;
  }

  // 先排：食物丟進來黏在卡片上、跳出空心圓圈（預排），剩下的熱量往下扣；漢堡爆表變紅，往左滑掉換鮮蝦湯麵，再一個個打勾
  function planAt(L, s) {
    const P = T.plan, u = p$, top = H * (phone ? .23 : .205) / u, rad = Math.PI / 180, set = (e, z) => { e.style.opacity = z > .01 ? 1 : 0; e.style.transform = `scale(${Math.max(z, .001).toFixed(3)})`; };
    L.say.forEach((e, j) => { const a = P.say[j], b = P.say[j + 1] ?? 99; set(e, s < a ? 0 : outBack(span(s, a, a + .34), 1.2) * (1 - span(s, b - .16, b) ** 2)); });
    let eaten = 0;
    L.card.forEach((c, i) => {
      const [, , , kcal, tilt, sx, sy] = DAY[i], n = i > BAD ? i - 1 : i, a = s - P.hit[i], b = s - P.tick[i], d = sx < 0 ? 1 : -1;      // a、b：黏上、打勾後幾秒
      const k = outBack(span(s, .5 + n * .06, .85 + n * .06), 1.1), go = i === BAD ? span(s, P.out, P.out + .5) ** 2 : 0, hop = a > 0 ? Math.exp(-a * 8) * Math.sin(Math.min(Math.PI, a * 13)) : 0, press = Math.sin(Math.PI * span(b, -.06, .2)) * .035;
      const o = i > BAD && s < P.out ? 0 : clamp(k * 2), x = -go * W * (phone ? 1.25 : .9), y = (top + 25.8 * n + 11.5) * u - H / 2, rot = hop * d * 5 - go * 9, z = lerp(.8, 1, k) * (1 - hop * .10 - press);      // 被砸到的卡片往後退、歪一下
      c.e.style.setProperty('--a', lerp(.5, 1, span(a, 0, .1)).toFixed(3)); c.e.style.opacity = o; c.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${z.toFixed(4)})`;
      set(c.nm, a > 0 ? outBack(span(a, 0, .3), 1.8) : 0); c.kc.style.opacity = span(a, .05, .2); if (i > BAD) c.tm.style.opacity = a > 0 ? 1 : 0;
      set(c.svg, outBack(span(a, .16, .46), 2.4) * (1 + Math.sin(Math.PI * span(b, -.04, .24)) * .32)); c.dot.style.fill = b > 0 ? INK : 'none'; c.path.style.strokeDashoffset = 1 - outCubic(span(b, .03, .22)); c.path.style.opacity = b > .03 ? 1 : 0;
      // 食物：先大、轉著飛進來，砸到卡片時壓扁一下，之後黏在卡片上跟著動
      const f = L.food[i], q = clamp((a + .46) / .46), e = q * q * (.35 + .65 * q), sq = a > 0 ? Math.exp(-a * 13) * Math.cos(a * 30) * .20 : 0, far = phone ? W : Math.min(W, H * 1.1);
      const fx = lerp(sx * far, x - 32 * Math.cos(rot * rad) * u * z, e), fy = lerp(sy * H, y - 32 * Math.sin(rot * rad) * u * z, e) - Math.sin(Math.PI * q) * H * .06, fz = lerp(2.6, 1, e) * z * (1 + hop * .10);
      f.style.visibility = a > -.46 && go < 1 ? 'inherit' : 'hidden'; f.style.transform = `translate(${fx.toFixed(1)}px,${fy.toFixed(1)}px) rotate(${(tilt + rot - (1 - e) * d * 170).toFixed(1)}deg) scale(${(fz * (1 + sq)).toFixed(3)},${(fz * (1 - sq)).toFixed(3)})`; f.style.opacity = phone ? 1 : clamp(q * 5); f.firstElementChild.style.opacity = (e ** 4).toFixed(2);
      eaten += kcal * (outCubic(span(a, 0, .4)) - (i === BAD ? smooth(span(s, P.out + .1, P.out + .5)) : 0));
    });
    const n = Math.round(BUDGET - eaten), [w, v] = L.left.children; w.textContent = n < 0 ? '超過 ' : '剩 '; v.textContent = Math.abs(n).toLocaleString('en-US'); L.left.style.color = n < 0 ? '#ee2408' : '';
    set(L.left, outBack(span(s, .55, .9), 1.2) * (1 + .10 * P.hit.reduce((m, h, i) => m + (s > h ? Math.exp(-(s - h) * 9) * Math.sin(Math.min(Math.PI, (s - h) * 14)) * (i === BAD ? 2.2 : 1) : 0), 0)));
  }

  // 骰子：跟標題同時出現，一出現就一直擲，每次都是不同的熱量；刀來之前停住
  function diceAt(s, t) {
    const { dice, unit } = C3, idle = CALM ? 0 : 1, k0 = (phone ? Math.min(W * .56, H * .30) : H * .34) * unit / dice.S, STEP = .72, ROLL = .48;
    const q = Math.min(s - .30, STEP * 6 - .01), k = Math.max(0, Math.floor(q / STEP)), e = span(q - k * STEP, 0, ROLL), z = inOut(e);
    dice.turn((k + 5) % 6, k % 6, z);
    const hop = Math.sin(Math.PI * e) * (phone ? .42 : .15) + Math.sin(Math.PI * span(q - k * STEP, ROLL, ROLL + .18)) * .06, born = outBack(span(s, .30, .68), 1.2), y = -(DICE - .5) * H * unit;
    dice.tilt.scale.setScalar(Math.max(.001, k0 * born)); dice.tilt.position.set(0, y + hop * k0, 0); dice.tilt.rotation.set(.30 + Math.cos(t * .9) * .03 * idle, -.42 + Math.sin(t * .7) * .06 * idle, 0);
    dice.shade.position.set(0, y - dice.S * .74 * k0, -.6); dice.shade.scale.setScalar(Math.max(.001, k0 * born * (1 - hop * .28))); dice.shade.material.opacity = 1 - hop * .55;
  }

  // 每週熱量預算：標題一次一句，下方的數字跟著換；最後「本週還剩」隨著後三天填滿往下扣
  const eaten = (s, j) => smooth(span(s, T.week7.fill + j * .36, T.week7.fill + j * .36 + .72));      // 後三天的第 j 天吃了多少（0～1）
  function weekAt(L, s) {
    const K = T.week7, set = (e, z) => { e.style.opacity = z > .01 ? 1 : 0; e.style.transform = `scale(${Math.max(z, .001).toFixed(3)})`; };
    L.say.forEach((e, j) => { const a = K.say[j], b = K.say[j + 1] ?? 99; set(e, s < a ? 0 : outBack(span(s, a, a + .34), 1.2) * (1 - span(s, b - .16, b) ** 2)); });
    const n = Math.max(0, K.num.filter(a => s >= a).length - 1), a = K.num[n], b = K.num[n + 1] ?? 99, [w, v] = L.left.children, [name, kcal] = [['今天超過 ', 400], ['目前超過 ', 230], ['本週還剩 ', 3730]][n];
    w.textContent = name; v.textContent = Math.round(n < 2 ? kcal * outCubic(span(s, a, a + .4)) : kcal - [1225, 1263, 1200].reduce((m, k, j) => m + k * eaten(s, j), 0)).toLocaleString('en-US');
    L.left.style.color = n < 2 ? '#ff4a24' : ''; set(L.left, s < a ? 0 : outBack(span(s, a, a + .34), 1.4) * (1 - span(s, b - .14, b) ** 2));
  }

  function barsAt(s, t) {                              // 先只有今天一根，爆出紅色；退開看到整週，後三天空心，各切掉一截後接連填滿
    const { bars, unit } = C3, K = T.week7, idle = CALM ? 0 : 1, k = Math.min(W * .96 / 1.8, H * .245) * unit, wk = outCubic(span(s, K.week, K.week + .55)), fat = lerp(2.5, 1, wk), wide = (fat - 1) / 1.5;
    bars.all.scale.setScalar(k); bars.all.position.set(0, -(.735 * H - H / 2) * unit, 0);
    bars.all.rotation.set(.10, -.16 + Math.sin(t * .6) * .03 * idle, 0);
    bars.col.forEach((g, j) => {
      const now = j === 3, a = now ? K.day : K.week + .08 + Math.abs(j - 3) * .07, z = outBack(span(s, a, a + .5), 1.1), l = bars.tag[j]; g.visible = l.visible = s > a;
      g.scale.set(now ? fat : 1, Math.max(.001, z), now ? fat : 1); l.scale.setScalar(Math.max(.001, outBack(span(s, a, a + .35), 1.2)) * (now ? lerp(1, 1.5, wide) : 1)); l.position.y = now ? lerp(-.17, -.21, wide) : -.17;
    });
    const over = outBack(span(s, K.over, K.over + .42), 2), T0 = K.cut + .2;
    bars.full.forEach((f, j) => { const c = s > T0 + (j - 4) * .06; f.visible = !c; bars.col[j].userData.cut.visible = c; });
    bars.fill.forEach((f, j) => { const z = eaten(s, j); f.visible = z > 0; if (z > 0) f.userData.to(z); });
    bars.top.forEach((m, j) => {
      const { x, y, h } = m.userData; m.rotation.set(0, 0, 0); m.position.set(x, y, 0);
      if (j === 3) { m.visible = s > K.over; m.scale.set(fat, Math.max(.01, over), fat); m.position.y = y - h / 2 + h / 2 * over; return; }
      const f = s - T0 - (j - 4) * .06; m.visible = f > 0 && f < 1.5; m.position.set(x + f * (.35 + (j - 4) * .22), y + f * 1.5 - f * f * 3.4, f * .9); m.rotation.set(f * 4, 0, -f * (4 + j * .4));
    });
    const c = span(s, K.cut, K.cut + .36); bars.blade.visible = c > 0 && c < 1; bars.blade.position.set(lerp(-.4, 1.9, c), bars.B * (1 - bars.LESS), .16); bars.blade.scale.set(1, .6 + Math.sin(Math.PI * c) * 1.4, 1);
  }

  // 計畫進度：第 n 格（0.1 公斤）幾秒彈掉。先三格一格一格來，之後越來越快
  const offAt = n => { const G = T.goal; return n < 3 ? G.first + n * G.gap : G.go + G.run * (1 - (1 - (n - 3) / 46) ** 1.6); };
  const lostAt = s => { let n = 0; while (n < 50 && s >= offAt(n)) n++; return n; };
  function goalAt(L, s) {
    const G = T.goal, set = (e, z) => { e.style.opacity = z > .01 ? 1 : 0; e.style.transform = `scale(${Math.max(z, .001).toFixed(3)})`; }, on = (a, b) => s < a ? 0 : outBack(span(s, a, a + .34), 1.4) * (1 - span(s, b - .14, b) ** 2), done = G.go + G.run + .25;
    L.say.forEach((e, j) => { const a = G.say[j], b = G.say[j + 1] ?? 99; set(e, s < a ? 0 : outBack(span(s, a, a + .34), 1.2) * (1 - span(s, b - .16, b) ** 2)); });
    const [from, num, ok] = L.goals; set(from, on(G.block + .1, G.num)); set(num, on(G.num, done)); set(ok, on(done, 99)); num.children[1].textContent = ((50 - lostAt(s)) / 10).toFixed(1);
  }

  function progAt(s, t) {                              // 一大塊 5 kg 切成 5 欄、每欄 10 格，就是 App 的計畫進度；瘦一點彈掉一格，留下灰格
    const { prog: P, unit } = C3, { GW, GH, PX, PY } = P, G = T.goal, C = G.cut, idle = CALM ? 0 : 1, k = Math.min(W * .94 / (PX * 5), H * .262) * unit, lost = lostAt(s), pop = (m, z) => { m.visible = z > .01; m.scale.setScalar(Math.max(.001, z)); };
    P.all.scale.setScalar(k); P.all.position.set(0, -(.742 * H - H / 2) * unit, 0); P.all.rotation.set(.10, -.16 + Math.sin(t * .6) * .03 * idle, 0);
    const cv = span(s, C, C + .32), ch = span(s, C + .45, C + .81); pop(P.block, s > G.block && s < C ? outBack(span(s, G.block, G.block + .45), 1.2) : 0);
    P.v.visible = cv > 0 && cv < 1; P.v.position.set(lerp(-1.05, 1.05, cv), 5 * PY, GW / 2 + .03); P.h.visible = ch > 0 && ch < 1; P.h.position.set(0, lerp(10 * PY + .15, -.15, ch), GW / 2 + .03);
    const ex = i => (i - 2) * lerp(GW, PX, outBack(span(s, C + .02 + i * .06, C + .32 + i * .06), 1.4));
    P.col.forEach((c, i) => { c.visible = s >= C && s < C + .45; c.position.set(ex(i), 5 * PY, 0); });
    P.slab.forEach((m, n) => {
      const i = Math.floor(n / 10), j = n % 10, f = s - offAt(n), ey = outBack(span(s, C + .45 + j * .03, C + .71 + j * .03), 1.4);
      m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); m.visible = s >= C + .45; m.position.set(ex(i), lerp(5 * PY + (4.5 - j) * GH, (9.5 - j) * PY, ey), 0); P.hole[n].visible = f > 0; if (f <= 0) return;
      const d = n % 2 ? 1 : -1, q = clamp(f / .32); m.visible = q < 1; m.position.x += d * q * .16; m.position.y += Math.sin(Math.PI * q * .8) * .20; m.position.z += .1 + q * .9; m.rotation.set(q * 2.2, 0, -d * q * 1.8); m.scale.setScalar(Math.max(.001, 1 + .25 * Math.sin(Math.PI * q) - q ** 3));
    });
    for (let i = 0; i < 5; i++) {                      // 下面是每一關的體重，現在這一關是黑的；過關就在上面標第幾天
      const g = outBack(span(s, G.gate + i * .05, G.gate + i * .05 + .3), 1.3), now = i === Math.min(4, Math.floor(lost / 10)), dn = offAt(i * 10 + 9);
      pop(P.gate[i], now ? g : 0); pop(P.gateOff[i], now ? 0 : g); pop(P.day[i], outBack(span(s, dn, dn + .3), 1.8));
    }
  }

  // ---------- 每一格 ----------
  // 滑動換幕：lag＝開場和每個畫面被提早切開了幾秒；hold＝開場停在哪；bare＝往回滑到第幾幕（它前面那一刀不用再演）
  const lag = LAY.map(() => 0).concat(0); let hold = 0, bare = -1;
  let light = false;                                   // 右上角那一塊現在是不是淺色
  let born = -1;                                       // 90 準備好的時間
  function frame(u, t) {
    const jobs = {}, D = Math.hypot(W, H), idle = CALM ? 0 : 1, ang = C3.CUT, closing = u >= T.close - .001;
    // 黑色的兩半：裂開一條縫，停住，再整個打開；最後收回來
    const k1 = span(u, T.blade, T.blade + .22), cutNow = u > T.blade + .11, slip = span(u, T.slide, T.slide + .26) ** 2, g1 = u > T.gap ? outBack(span(u, T.gap, T.gap + .42), 1.2) : 0, op = bare === 2 ? 1 : span(u, T.open, T.open + 1.0) ** 2;
    const back = 1 - span(u, T.close, T.close + .62) ** 2.2, gapW = phone ? gapF * 1.08 + W * .045 : gapF * .78;
    const b = closing ? back * D * .74 : (cutNow ? 2.5 : 0) + g1 * gapW + op * D * .74, hid = !closing && op >= 1;
    const hitEnd = u - (u < T.flip ? T.close + .62 : T.flip + 1.0), shake = hitEnd > 0 ? Math.exp(-hitEnd * 9) * Math.sin(hitEnd * 46) * 9 * idle : 0;
    const vu = away(ang, b, 1), vd = away(ang, b, -1); vu[1] += shake; vd[1] += shake;
    if (!closing) { const a = slip * Math.min(W * .022, 24), c = Math.cos(ang), n = Math.sin(ang); vu[0] -= a * c; vu[1] += a * n; vd[0] += a * c; vd[1] -= a * n; }   // 兩半沿著刀口錯開一點點，上下對稱
    for (const e of [up, dn]) e.style.visibility = hid ? 'hidden' : 'visible'; up.style.clipPath = u >= T.close + .62 ? 'none' : up.cutPath;   // 合起來之後用一整片，才不會露出接縫 
    const lip = closing ? 0 : clamp((b - 4) / 20) * (phone ? Math.max(3, W * .0105) : 6), lu = away(ang, -lip, 1), ld = away(ang, -lip, -1);   // 底色比盤子多露出一點，就是切口兩邊的細黑線
    move(up, [vu[0] + lu[0], vu[1] + lu[1]]); move(dn, [vd[0] + ld[0], vd[1] + ld[1]]);

    // 字
    const c1 = smooth(span(u, T.end, T.end + .4)), c2 = smooth(span(u, T.end + .25, T.end + .65)), c3 = smooth(span(u, T.end + .6, T.end + 1.0));
    [[S.c1, c1, -1], [S.c2, c2, 1], [S.c3, c3, 1]].forEach(([e, v, d]) => { show(e, v); e.style.transform = `translateY(${(1 - v) * 24 * d}px)`; });
    const gx = span(u, T.open, T.open + .4); show(gap, u > T.blade ? 1 - gx : 0); gap.style.transform = `translateY(-50%) rotate(-18deg) scale(${1 + gx * .25})`;
    show(get, 1 - span(u, T.close, T.close + .4)); 

    // 開場：先只有字，盤子從字後面長出來；之後字和食物同一拍、用同樣的效果縮小消失再放大。盤子固定速度轉，刀切到的那一刻停住
    // v＝開場自己的時間：被提早切開時，停在當時那一盤，不會跳到最後一盤
    const v = lag[0] ? Math.min(u - lag[0], hold) : u, turn = -SPIN * (T.blade + .11 - Math.min(u, T.blade + .11) + lag[0]);
    const plateOn = !closing && !hid; dishes[0].style.visibility = plateOn ? 'visible' : 'hidden'; dishes[1].style.visibility = plateOn && cutNow ? 'visible' : 'hidden'; white.style.visibility = plateOn && v < T.grow + .6 ? 'visible' : 'hidden';
    if (plateOn) {
      if (cutNow) { split(dishes[0], dishes[1], ang); move(dishes[0], vu); move(dishes[1], vd); } else { dishes[0].style.clipPath = 'none'; move(dishes[0], [0, 0]); }
      const born = outBack(span(v, T.grow, T.grow + .42), .8), spin = `rotate(${turn.toFixed(2)}deg)`; for (const e of grown) { e.style.scale = Math.max(born, .001).toFixed(3); e.style.opacity = born > 0 ? "" : 0; }
      const big = lerp(Math.min(W * .185, H * .17) / (BEATS[0][2] * dish), 1, smooth(span(v, T.grow - .08, T.grow + .24))), fade = 1 - span(u, T.gap - .05, T.gap + .35);   // 標題跟著被切開，裂縫打開時淡掉
      const put = (e, k, z) => { e.style.fontSize = (BEATS[k][2] * dish).toFixed(1) + 'px'; e.style.opacity = z > 0 ? fade : 0; e.style.transform = `translateY(-50%) scale(${Math.max(z, .001).toFixed(3)})`; };
      BEATS.forEach((_, i) => {
        const come = T.beat[i], go = T.beat[i + 1] ?? 99, out = 1 - span(v, go - .14, go) ** 2, z = v < come || v >= go ? 0 : outBack(span(v, come, come + .28), 1.2) * out;
        for (const j of cutNow ? [0, 1] : [0]) { const m = meals[j][i]; m.style.opacity = z > 0 ? 1 : 0; m.style.setProperty('--z', Math.max(z, .001).toFixed(3)); m.style.transform = spin; put(words[j][i], i, i ? z : v < go ? big * out : 0); }
      });
      put(white, 0, big); words[0][0].style.clipPath = v < T.grow + .6 ? `circle(${(dish / 2 * Math.max(born, 0) / big).toFixed(1)}px at 50% 50%)` : 'none';   // 盤子蓋到的地方才是黑字
    }

    // 刀光，三個功能換場時整個畫面也沿著刀線分開
    slash(u < T.f[0] ? k1 : 0, ang);
    const cx = W / 2 - 50, cy = H / 2 - 36; let top = !hid && cy * Math.cos(ang) - cx * Math.sin(ang) > b ? INK : '';   // 「下載」底下是什麼顏色，按鈕跟著換黑白
    LAY.forEach((l, i) => {
      const s = u - T.f[i] - lag[i + 1], c = T.cut[i], past = bare === i + 3, k = c && !past ? span(u, c, c + .28) : 0, op = past ? 1 : c ? span(u, c + .20, c + 1.0) ** 1.9 : 0, on = (i ? s > -.1 : u > T.blade) && op < 1, cut = op > 0;
      const [A, B] = lays[i]; A.el.style.visibility = on ? 'visible' : 'hidden'; B.el.style.visibility = on && cut ? 'visible' : 'hidden';
      if (!on) return;
      const dy = (LINE[i] || 0) * H, far = op * (H * .74 + dy);
      if (!top && (!cut || cy + dy - Math.tan(ANG[i]) * cx - far > 0)) top = l.bg;
      if (k > 0 && k < 1) slash(k, ANG[i], l.bg !== INK, dy);
      feature(i, 0, s, t); let v = [0, 0], w = [0, 0];
      if (cut) { feature(i, 1, s, t); split(A.el, B.el, ANG[i], 0, dy); v = part(ANG[i], far, 1); w = part(ANG[i], far, -1); } else A.el.style.clipPath = 'none';
      move(A.el, v); move(B.el, w);
      const both = cut ? [{ keep: [C3.plane(0, dy, ANG[i], 1)], dx: v[0], dy: v[1] }, { keep: [C3.plane(0, dy, ANG[i], -1)], dx: w[0], dy: w[1] }] : [{ keep: [], dx: 0, dy: 0 }];
      if (i === 0 && born >= 0) { diceAt(s, t); jobs.dice = s <= .30 ? null : hid ? both : [{ keep: [C3.plane(vu[0] + lu[0], vu[1] + lu[1], ang, -1), C3.plane(vd[0] + ld[0], vd[1] + ld[1], ang, 1)], dx: 0, dy: 0 }]; }   // 盤子還沒完全分開時，只從裂縫裡露出來
      if (i === 3 && born >= 0) { barsAt(s, t); jobs.bars = s < T.week7.day ? null : both; }
      if (i === 4 && born >= 0) { progAt(s, t); jobs.prog = u >= T.close + .62 ? null : closing ? [C3.plane(vu[0], vu[1], ang, -1), C3.plane(vd[0], vd[1], ang, 1)] : T.cut[3] + .2 > u ? null : []; }
    });
    // 換場時，計畫進度只能出現在裂縫裡
    if (jobs.prog && !closing && bare !== 6) { const o = span(u, T.cut[3] + .20, T.cut[3] + 1.0) ** 1.9; if (o < 1) { const p = part(ANG[3], o * H * .74, 1), q = part(ANG[3], o * H * .74, -1); jobs.prog = [C3.plane(p[0], p[1], ANG[3], -1), C3.plane(q[0], q[1], ANG[3], 1)]; } }

    // 90
    if (born >= 0 && closing) {
      const { g90, unit } = C3, q = unit / gs, fin = smooth(span(u, T.close + .5, T.close + .8)), F = T.flip; jobs.g90 = true;
      g90.all.scale.setScalar(gs); g90.all.rotation.set(Math.cos(t * .9) * .05 * idle * fin, Math.sin(t * .7) * .10 * idle * fin, 0); g90.all.position.set(0, -shake * unit, 0);
      // 先合成「Cut」；一刀切開，上下兩半各翻一個面，翻過來就是「90」，最後留一條縫，就是 App 圖示的樣子
      const o = back, cutK = span(u, F, F + .22), split = u > F + .11, z = inOut(span(u, F + .26, F + .92)), turned = z >= .5, th = (turned ? z - 1 : z) * Math.PI;
      const apart = split ? .10 * outBack(span(u, F + .11, F + .36), 1.6) + .34 * Math.sin(Math.PI * z) - .055 * span(u, F + .80, F + 1.0) ** 2 : 0, joined = !split && o <= 0;
      g90.cut.visible = joined; g90.cutUp.visible = g90.cutDn.visible = !joined && !turned; g90.up.visible = g90.dn.visible = turned;
      for (const [m, d] of [[turned ? g90.up : g90.cutUp, 1], [turned ? g90.dn : g90.cutDn, -1]]) {
        const a = away(ang, b, d), half = turned ? .5 : lerp(.375, .5, z * 2), n = d * (half * (1 - Math.cos(th)) + apart);
        m.position.set(a[0] * q - Math.sin(ang) * n, -a[1] * q + Math.cos(ang) * n, o * 1.5);
        if (split) m.rotation.set(0, 0, 0), m.quaternion.setFromAxisAngle(g90.axis, -d * th), m.position.z -= half * Math.sin(th); else m.rotation.set(o * -.9 * d, o * .7 * d, 0);
      }
      if (cutK > 0 && cutK < 1) slash(cutK, ang);
    }
    if (wipe) slash(wipe.t / .28, ANG[1], wipe.dark);
    light = top !== INK; get.classList.toggle('inv', !light);
    C3.draw(jobs);
  }

  // ---------- 播放：從頭自動播到完，播完之前網頁不能捲動；往上滑換下一幕、往下滑回上一幕 ----------
  const MARK = [0, T.blade, T.open, ...T.cut, T.close], LAST = MARK.length - 1, SETTLE = [0, 1.15, 1.05, 1.05, 1.05, 1.05, 1.05, 99];   // 每一幕從幾秒開始、開始後多久才算換場完成
  const root = document.documentElement, after = $('.after');
  let u = 0, clock = 0, last = 0, ready = false, playing = false, want = -1, wipe = null;
  const sceneAt = v => MARK.reduce((k, m, i) => v >= m - .001 ? i : k, 0);
  const lock = on => { playing = on; root.classList.toggle('playing', on); after.inert = on; };
  const reset = () => { lag.fill(0); bare = -1; want = -1; wipe = null; };
  const settled = n => n ? u >= MARK[n] + SETTLE[n] : u >= 1.8 && !T.beat.some(b => u > b - .15 && u < b + .3);
  function leave(n) {                                  // 離開第 n 幕：下一刀馬上切下來，被切開的是現在這個樣子，不會先跳到這一幕的結尾
    if (n === 0) { lag[0] = MARK[1] - u; hold = (T.beat.find(b => b > u) ?? 99) - .15; } else if (n > 1) lag[n - 1] = MARK[n + 1] - u;
    bare = -1; u = MARK[n + 1];
  }
  function land(n) { reset(); bare = n > 1 ? n : -1; u = n === 2 ? T.open + .4 : MARK[n]; }   // 回到第 n 幕，從頭播
  function go(d) {
    if (!playing || !ready) return;
    if (d > 0) { if (!wipe) want = Math.min(LAST + 1, (want < 0 ? sceneAt(u) : want) + 1); }
    else if (wipe && !wipe.done) wipe.to = Math.max(0, wipe.to - 1);
    else { const n = sceneAt(u); if (n) { want = -1; wipe = { t: 0, to: n - 1, done: false, dark: light }; } }
  }
  function step(dt) {
    let rate = 1;
    if (wipe) { wipe.t += dt; if (!wipe.done && wipe.t >= .14) { const w = wipe; land(w.to); wipe = w; w.done = true; } if (wipe.t >= .28) wipe = null; }
    if (want >= 0) { const n = sceneAt(u); if (n >= want) want = -1; else if (n === LAST) rate = 2.5; else if (settled(n)) leave(n); else rate = 5; }   // 還在換場就先快轉完
    u = Math.min(T.total, u + dt * rate); if (u >= T.total && playing) { reset(); lock(false); }
  }
  function play() { scrollTo(0, 0); reset(); u = 0; lock(true); }

  // 手指、滾輪、鍵盤：滑一下換一幕
  let ty = null, wheelAt = 0;
  addEventListener('touchstart', e => { ty = e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
  addEventListener('touchmove', e => { if (!playing) return; if (e.cancelable) e.preventDefault(); if (ty === null) return; const d = ty - e.touches[0].clientY; if (Math.abs(d) > 36) { ty = null; go(d); } }, { passive: false });
  addEventListener('wheel', e => { if (!playing) return; e.preventDefault(); const now = performance.now(), fresh = now - wheelAt > 160; wheelAt = now; if (fresh && e.deltaY) go(e.deltaY); }, { passive: false });   // 觸控板滑一次會連續送很多次，停頓後才算下一次
  addEventListener('keydown', e => {
    const d = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ' ': 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (!playing || !d || (e.key === ' ' && e.target.closest?.('button, a'))) return;
    e.preventDefault(); if (!e.repeat) go(d);
  });
  get.addEventListener('click', () => { reset(); u = Math.max(u, T.end); lock(false); });      // 跳過：直接到最後的 90 和商店按鈕
  again.addEventListener('click', play);
  $('.badges a[href="#android"]')?.addEventListener('click', e => { e.preventDefault(); $('#android').scrollIntoView({ behavior: CALM ? 'auto' : 'smooth' }); });
  addEventListener('resize', size);

  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!CALM) clock += dt;
    if (ready) step(dt);
    if (playing || scrollY < H) frame(u, clock);       // 捲到下面看不到動畫時就不畫
    requestAnimationFrame(tick);
  }
  history.scrollRestoration = 'manual';
  // 從 /#android 進來的人直接看封測步驟；手機設定「減少動態效果」的人直接看最後的 90，想看再按重播
  if (location.hash === '#android' || CALM) { u = T.total; lock(false); } else { scrollTo(0, 0); lock(true); }
  size(); requestAnimationFrame(tick);
  const plated = Promise.all($$('img', meals[0][0]).map(i => i.decode().catch(() => 0)));
  const solid = C3.load().then(() => { size(); born = performance.now() / 1000; }, () => 0);
  Promise.race([Promise.all([plated, solid]), new Promise(r => setTimeout(r, 7000))]).then(() => { ready = true; });   // 網路太慢也不會一直等
}
