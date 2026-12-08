/* Онбординг «маршрут» (07.12, доска «Путь · от онбординга до покупки», ряд A).
   1 Кто мы → 2 Израиль → 3 Пластинки (послушать фрагмент) → 4 Город → 5 карта города + запрос геопозиции.
   Экраны 1, 2, 4 — одно полотно из Paper (js/obcanvas.js, собирает build-ob/build.py), между ними едет камера.
   Экран 3 — отдельный слой поверх полотна. Клавиши ведущего: → ← дальше/назад, Esc и R — сразу к карте. */
(() => {
  if (window.WALK_ONLY) return;   // 08.12: режим «только прогулка» — модуля нет
  const { $, el, wait } = App;
  const FAST = document.documentElement.classList.contains('fast');
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const QUICK = FAST || REDUCE;              // паузы-хореография не нужны ни в ?fast, ни при «уменьшить движение»
  // камера: точка полотна в центре экрана и угол сцены (сцены на полотне повёрнуты, как в Paper)
  const CAM = [
    { cx: 255, cy: 482, a: 0 },          // сцена 1 · Юля и Полина
    { cx: 665.02, cy: 599.97, a: 6 },    // сцена 2 · карта Израиля (повёрнута на 6°)
    { cx: 290.04, cy: 1389.99, a: -5 },  // сцена 3 · под пластинками
    { cx: 735, cy: 1610, a: 0 }          // сцена 4 · логотип
  ];
  const camT = c => `translate(195px, 422px) rotate(${-c.a}deg) translate(${-c.cx}px, ${-c.cy}px)`;
  const ROUTES = ['1F3L-0', '1F46-0', '1F8I-0', ''];            // «Маршрут · экран N» (07.12: одна непрерывная линия; на экране 4 своего куска нет)
  const PINS = ['1B73-0', '1B5R-0', '1B2K-0', '1B1O-0'];        // значки на сценах в Paper — в прототипе вместо них один, едущий по линии
  // 07.12 Андрей: «полотно — это фон, по которому ездит рамка телефона; фон уже нарисован, он не появляется».
  // Линия, плашки, проигрыватель и выбор города лежат на полотне. Двигаются только камера и значок — он едет по линии.
  const SCENE3 = { x: 59, y: 986.6, a: -5 }, SCENE4 = { x: 540, y: 1188, a: 0 };   // куда на полотне лежат проигрыватель и выбор города
  const STOPS = [null, [1, 170.6, 602.9], [2, 358, 112], null];  // где стоит значок на экране: [кусок линии, x, y в координатах сцены]; null — начало / конец линии

  // ---- пластинки: фрагменты прогулок. Подписи — предложение (в Paper только «Лотерея ракушек»)
  const DISCS = [
    { t: 'Лотерея ракушек', img: 'lottery', a: 'lottery', w: 'Тель-Авив 100 лет назад' },
    { t: 'Герцль', img: 'herzl', a: 'herzl', w: 'Тель-Авив 100 лет назад' },
    { t: 'Дело Дрейфуса', img: 'dreyfus', a: 'dreyfus', w: 'Тель-Авив 100 лет назад' },
    { t: 'Рисунок Гутмана', img: 'gutman', a: 'pollak', w: 'Тель-Авив 100 лет назад' },
    { t: 'Яффские ворота', img: 'jaffa', a: 'gates', w: 'Иерусалим' },
    { t: 'Башня 1934', img: 'tower-1934', a: 'tower-1934', w: 'Тель-Авив 100 лет назад' }
  ];
  let hubN = 0;
  const hub = size => { const k = ++hubN; return `<svg class="ob-hub" width="${size}" height="${size}" viewBox="-24 -24 48 48"><defs><linearGradient id="obg${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EAD493"/><stop offset=".35" stop-color="#B8924A"/><stop offset=".6" stop-color="#F4E6B8"/><stop offset="1" stop-color="#94743A"/></linearGradient><radialGradient id="obr${k}" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#F4EFE5"/><stop offset="1" stop-color="#DCD4C4"/></radialGradient></defs><circle r="21.6" fill="#2A2724"/><circle r="20.8" fill="url(#obg${k})"/><circle r="19" fill="none" stroke="#6E5424" stroke-width="1.5" stroke-dasharray=".7 1.1" opacity=".5"/><circle r="17.2" fill="#B5AFA3"/><circle r="16.6" fill="#C9C3B8"/><circle r="13.2" fill="#FFFCF5"/><circle r="11.2" fill="url(#obr${k})" stroke="#1C1B192E" stroke-width=".8"/></svg>`; };
  const BARS = '<svg class="ob-bars" width="17" height="12" viewBox="0 0 17 12"><rect x="0" y="4" width="2" height="4" rx="1"/><rect x="3" y="2" width="2" height="8" rx="1"/><rect x="6" y="0" width="2" height="12" rx="1"/><rect x="9" y="3" width="2" height="6" rx="1"/><rect x="12" y="1" width="2" height="10" rx="1"/><rect x="15" y="4" width="2" height="4" rx="1"/></svg>';
  const SLOT = i => ({ x: 35 + (i % 3) * 116, y: 500 + Math.floor(i / 3) * 108 });
  const SOCKET = { x: 83, y: 178 };                              // диск 224 в гнезде проигрывателя

  const node = el(`<div class="ob" aria-label="Знакомство">
    <div class="ob-cam"></div>
    <div class="ob-cd">
      <div class="ob-h">Послушайте,<br>как звучит прогулка</div>
      <div class="ob-player"><div class="ob-socket"></div><div class="ob-spindle"><i></i></div></div>
      <div class="ob-hint">Выберите пластинку</div>
      <div class="ob-now"><div class="ob-now-t">${BARS}<b></b></div><span></span></div>
      <div class="ob-discs">${DISCS.map((d, i) => `<button class="ob-slot tap" data-i="${i}" aria-label="${d.t}" style="left:${SLOT(i).x - 35}px;top:${SLOT(i).y - 500}px"><span class="ob-disc" style="background-image:url(assets/img/ob/${d.img}.jpg)">${hub(29)}</span></button>`).join('')}</div>
    </div>
    <div class="ob-city">
      <div class="ob-h">В какой город<br>отправимся гулять<br>первым?</div>
      <div class="ob-list">
        <button class="ob-row on tap" data-c="tlv"><span>Тель-Авив</span><i><svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 7.5l3.2 3.2L12 3.8" fill="none" stroke="#FFFCF5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></i></button>
        <button class="ob-row tap" data-c="jlm"><span>Иерусалим</span><i><svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 7.5l3.2 3.2L12 3.8" fill="none" stroke="#FFFCF5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></i></button>
        <button class="ob-row soon tap" data-c="hfa"><span>Хайфа</span><em>Скоро</em></button>
      </div>
      <div class="ob-geo"><svg width="22" height="30" viewBox="0 0 22 30"><path d="M11 28C6 21 2.5 16 2.5 11 2.5 6 6.3 2.5 11 2.5S19.5 6 19.5 11C19.5 16 16 21 11 28Z" fill="none" stroke="#312E2A" stroke-width="1.6" stroke-linejoin="round"/><circle cx="11" cy="11" r="3.2" fill="none" stroke="#312E2A" stroke-width="1.6"/></svg><p>iPhone спросит про геопозицию — разрешите, и истории зазвучат там, где вы стоите.</p></div>
    </div>
    <div class="ob-nav"><div class="ob-dots"><i></i><i></i><i></i><i></i></div><button class="ob-back tap" aria-label="Назад"><svg width="22" height="22" viewBox="0 0 22 22"><path d="M17.5 11H5" fill="none" stroke="#FFFCF5" stroke-width="1.8" stroke-linecap="round"/><path d="M10 5.5L4.5 11L10 16.5" fill="none" stroke="#FFFCF5" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="ob-next tap">Далее</button></div>
  </div>`);
  $('#app').append(node);
  const q = s => node.querySelector(s), qa = s => [...node.querySelectorAll(s)];
  const cam = q('.ob-cam'), cd = q('.ob-cd'), city = q('.ob-city'), dots = qa('.ob-dots i'), next = q('.ob-next'), back = q('.ob-back');
  let canvasReady = false;
  function buildCanvas() {
    if (canvasReady) return; canvasReady = true;
    cam.innerHTML = window.OB_CANVAS || '';
    // проигрыватель и выбор города — части полотна: камера к ним приезжает, они не проявляются
    const lay = (n, m) => { n.style.left = m.x + 'px'; n.style.top = m.y + 'px'; n.style.rotate = m.a + 'deg'; cam.append(n); };
    lay(cd, SCENE3); lay(city, SCENE4);
    PINS.forEach(id => { const s = cam.querySelector(`[data-n="${id}"]`); if (s) s.style.display = 'none'; });
    buildTrack();
  }

  // ---- значок едет по линии: три куска линии (сцены 1–3) склеены в одну дорожку в координатах полотна
  let track = [], stops = [0, 0, 0, 0], pinL = 0, pinA = 0, pinRaf = 0;
  // 07.12 Андрей: буква в пине не прозрачная — заливаем её светлым, карта не просвечивает
  const tpin = el(`<div class="ob-tpin"><div class="ob-tpin-in"><svg width="44" height="56.77" viewBox="0 0 262.74 338.97"><path d="M131.37,22.87c-62.85,0-113.64,46.02-113.64,108.87,0,44.05,16.56,73.24,51.07,115.61l62.57,68.75,62.29-68.75c34.51-42.65,51.35-71.55,51.35-115.61,0-62.85-51.07-108.87-113.64-108.87ZM118.18,220.13h-26.1v-89.79h1.12l33.39,57.8-8.42,31.99ZM129.13,176.92h-.84l-36.2-64.26v-35.92h18.52l18.52,57.8v42.37ZM172.34,220.13h-25.53l-10.1-37.32-.56-48.26,13.47-57.8h22.73v143.38Z" fill="#484442"/><path d="M118.18,220.13h-26.1v-89.79h1.12l33.39,57.8-8.42,31.99ZM129.13,176.92h-.84l-36.2-64.26v-35.92h18.52l18.52,57.8v42.37ZM172.34,220.13h-25.53l-10.1-37.32-.56-48.26,13.47-57.8h22.73v143.38Z" fill="#F4F0E6"/></svg></div></div>`);
  const sceneOf = n => ({ x: parseFloat(n.style.left) || 0, y: parseFloat(n.style.top) || 0, a: (parseFloat(n.style.rotate) || 0) * Math.PI / 180 });
  const toWorld = (m, u, v) => ({ x: m.x + u * Math.cos(m.a) - v * Math.sin(m.a), y: m.y + u * Math.sin(m.a) + v * Math.cos(m.a) });
  function buildTrack() {
    track = []; let L = 0, prev = null; const scenes = [];
    ROUTES.filter(Boolean).forEach(id => {
      const svg = cam.querySelector(`[data-n="${id}"]`), p = svg && svg.querySelector('path'); if (!p) return;
      const m = sceneOf(svg.parentElement), n = p.getTotalLength(), K = Math.ceil(n / 3);
      scenes.push(m);
      for (let k = 0; k <= K; k++) {
        const q2 = p.getPointAtLength(n * k / K), w = toWorld(m, q2.x, q2.y);
        if (prev) L += Math.hypot(w.x - prev.x, w.y - prev.y);
        w.l = L; track.push(w); prev = w;
      }
    });
    if (!track.length) return;
    const near = (x, y) => track.reduce((b, t) => { const d = (t.x - x) ** 2 + (t.y - y) ** 2; return d < b.d ? { d, l: t.l } : b; }, { d: Infinity, l: 0 }).l;
    stops = STOPS.map((st, i) => !st ? (i === 0 ? 0 : L) : (w => near(w.x, w.y))(toWorld(scenes[st[0]], st[1], st[2])));
    cam.append(tpin);
  }
  function at(l) {
    let lo = 0, hi = track.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (track[m].l < l) lo = m; else hi = m; }
    const A = track[lo], B = track[hi], k = B.l > A.l ? Math.min(1, Math.max(0, (l - A.l) / (B.l - A.l))) : 0;
    return { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k };
  }
  // кончик значка стоит на линии; поворот — как у камеры, чтобы на экране значок всегда стоял прямо
  const placePin = (l, a) => { if (!track.length) return; const p = at(l); pinL = l; pinA = a; tpin.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${a}deg)`; };
  // та же кривая, что у камеры (--ease-io: cubic-bezier(.77, 0, .175, 1)), — значок и полотно едут одним движением
  const easeIO = t => { let lo = 0, hi = 1, u = t; const bx = u => 3 * .77 * u * (1 - u) ** 2 + 3 * .175 * u * u * (1 - u) + u ** 3;
    for (let k = 0; k < 24; k++) { u = (lo + hi) / 2; if (bx(u) < t) lo = u; else hi = u; } return 3 * u * u * (1 - u) + u ** 3; };
  function drivePin(i) {
    cancelAnimationFrame(pinRaf);
    const l0 = pinL, a0 = pinA, l1 = stops[i], a1 = CAM[i].a;
    if (QUICK) return placePin(l1, a1);
    const t0 = performance.now(), D = 950;
    const f = now => { const t = Math.min(1, (now - t0) / D), e = easeIO(t); placePin(l0 + (l1 - l0) * e, a0 + (a1 - a0) * e); if (t < 1) pinRaf = requestAnimationFrame(f); };
    pinRaf = requestAnimationFrame(f);
  }

  // ---- экраны
  let scr = -1, open = false, cityPick = 'tlv';
  const HUDS = [
    ['Знакомство · 1 из 4', 'Кто мы', 'Юля и Полина, авторы прогулок. Камера едет по одному полотну-маршруту', 'Далее'],
    ['Знакомство · 2 из 4', 'Израиль', 'Маленькая страна с большой историей. Полотно поворачивается к карте', 'Далее'],
    ['Знакомство · 3 из 4', 'Пластинки', 'Нажмите пластинку — она встанет в проигрыватель и заиграет фрагмент прогулки', 'Далее'],
    ['Знакомство · 4 из 4', 'Город', 'Выбор первого города. Хайфа — скоро', 'Открыть на карте'],
    ['Знакомство · 5', 'Геопозиция', 'Системный запрос iOS поверх карты. «Не разрешать» — карта без «вы здесь»', '']
  ];
  const hud = i => { if (App.HUD) { App.HUD['ob' + i] = HUDS[i]; App.hud('ob' + i); } };
  function go(i) {
    if (i === scr || i < 0) return;
    if (i > 3) return finish(true);
    scr = i;
    node.dataset.s = i;
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    hud(i);
    if (i !== 2) stopDisc();
    cam.style.transform = camT(CAM[i]); drivePin(i);      // рамка телефона едет по готовому полотну, значок — по линии
    cd.classList.toggle('on', i === 2);                    // .on только включает нажатия: проигрыватель лежит на полотне
    if (i === 2) armAuto();
    city.classList.toggle('on', i === 3);
    next.textContent = i === 3 ? 'Открыть на карте' : 'Далее';   // 07.12 Андрей: кнопка экрана 4
    // 07.12: маршрут дорисовался — тихо включаем карту под онбордингом (см. Catalog.prepare)
    if (i === 3) setTimeout(() => { if (open && scr === 3 && window.Catalog && Catalog.prepare) Catalog.prepare(); }, QUICK ? 300 : 2100);
  }
  const step = d => go(scr + d);
  App.onTap(next, () => { App.unlockAudio(); step(1); });
  App.onTap(back, () => step(-1));

  // ---- экран 3: пластинки
  const player = q('.ob-player'), hint = q('.ob-hint'), now = q('.ob-now'), nowT = q('.ob-now b'), nowS = q('.ob-now span'), slots = qa('.ob-slot');
  const snd = new Audio(); snd.preload = 'none';
  let cur = -1, flying = false, queued = -1, autoT = 0, simT = 0, sim = false, playing = false, lastNow = 0, raf = 0;
  const DUR = { lottery: 24, herzl: 22.5, dreyfus: 22, pollak: 21, gates: 23.5, 'tower-1934': 21.5 };
  const tm = () => (sim ? simT : snd.currentTime || 0);
  const dur = () => (cur < 0 ? 0 : (!sim && isFinite(snd.duration) && snd.duration) || DUR[DISCS[cur].a]);
  function paintNow() {
    if (cur < 0) return;
    nowS.textContent = `${DISCS[cur].w} · ${App.fmt(tm())} / ${App.fmt(dur())}`;
  }
  function tick(t) {
    const dt = Math.min(.1, (t - lastNow) / 1000); lastNow = t;
    if (playing && sim) { simT += dt; if (simT >= dur()) ended(); }
    paintNow();
    if (playing) raf = requestAnimationFrame(tick);
  }
  function playSnd() {
    playing = true; player.classList.add('play'); now.classList.add('play');
    lastNow = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    if (!sim) { const p = snd.play(); if (p && p.catch) p.catch(e => { if (!e || e.name !== 'AbortError') sim = true; }); }
  }
  function pauseSnd() { playing = false; player.classList.remove('play'); now.classList.remove('play'); try { snd.pause(); } catch (_) {} }
  function ended() { pauseSnd(); simT = dur(); paintNow(); }
  snd.addEventListener('ended', ended);
  snd.addEventListener('error', () => { if (cur >= 0) sim = true; });
  const disc224 = i => el(`<div class="ob-disc ob-big" style="background-image:url(assets/img/ob/${DISCS[i].img}.jpg)">${hub(73)}</div>`);
  // полёт пластинки: позы считаем от центра диска 224 в гнезде (transform-origin по центру)
  const pose = (p, size, r) => `translate(${p.x + size / 2 - SOCKET.x - 112}px, ${p.y + size / 2 - SOCKET.y - 112}px) scale(${size / 224}) rotate(${r}deg)`;
  const fly = (elx, from, fs, to, ts, ms) => {
    if (FAST) return Promise.resolve();
    if (REDUCE) return elx.animate([{ opacity: ts > fs ? 0 : 1 }, { opacity: ts > fs ? 1 : 0 }], { duration: 200, easing: 'ease-out' }).finished;
    const mid = { x: (from.x + to.x) / 2 - 24, y: (from.y + to.y) / 2 - 36 }, ms2 = (fs + ts) / 2 * 1.08;   // дуга чуть вверх, диск «приподнят»
    const r = ts > fs ? [-150, -70, 0] : [0, 80, 150];   // в плеер — докручивается до 0, без скачка в конце
    return elx.animate([                                  // только transform: тень диска статична, «подъём» даёт масштаб
      { transform: pose(from, fs, r[0]) },
      { transform: pose(mid, ms2, r[1]), offset: .5 },
      { transform: pose(to, ts, r[2]) }
    ], { duration: ms, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: ts > fs ? 'none' : 'forwards' }).finished;
  };
  async function insert(i) {
    if (flying) { if (i !== cur) queued = i; return; }   // нажатие во время полёта не теряется
    if (i === cur) return;
    clearTimeout(autoT); flying = true; queued = -1;
    const out = player.querySelector('.ob-big');
    let back = Promise.resolve();
    if (out) {                                   // прошлая пластинка возвращается на место одновременно с вылетом новой
      pauseSnd(); const j = cur; cur = -1;
      out.classList.remove('spin'); out.style.transform = '';
      cd.append(out); out.style.left = SOCKET.x + 'px'; out.style.top = SOCKET.y + 'px';
      back = fly(out, SOCKET, 224, SLOT(j), 88, 380).then(() => { out.remove(); slots[j].classList.remove('empty'); });
      if (!QUICK) await wait(90);
    }
    slots[i].classList.add('empty');
    const d = disc224(i); cd.append(d);
    d.style.left = SOCKET.x + 'px'; d.style.top = SOCKET.y + 'px';
    await Promise.all([fly(d, SLOT(i), 88, SOCKET, 224, 560), back]);
    player.append(d); d.style.left = '18px'; d.style.top = '18px';
    cur = i; flying = false;
    if (queued >= 0 && queued !== i) { const q = queued; queued = -1; return insert(q); }
    hint.classList.add('off'); now.classList.add('on');
    nowT.textContent = DISCS[i].t;
    sim = false; simT = 0; snd.src = `assets/audio/ob/${DISCS[i].a}.m4a`;
    d.classList.add('spin'); paintNow();
    if (!open || scr !== 2) { queued = -1; return; }      // ушли с экрана во время полёта — диск в плеере, но без звука
    playSnd();
  }
  function stopDisc() { clearTimeout(autoT); queued = -1; pauseSnd(); }
  function armAuto() { clearTimeout(autoT); if (cur >= 0) simT = Math.min(simT, dur()); }   // 07.12: без автозапуска — пластинку ставит сам человек
  slots.forEach((s, i) => App.onTap(s, () => { App.unlockAudio(); insert(i); }));
  App.onTap(player, () => { if (cur < 0 || flying) return; if (playing) pauseSnd(); else { if (tm() >= dur() - .05) { simT = 0; try { snd.currentTime = 0; } catch (_) {} } playSnd(); } });

  // ---- экран 4: город
  qa('.ob-row').forEach(r => App.onTap(r, () => {
    if (r.dataset.c === 'hfa') return App.toast('Хайфа появится скоро');
    cityPick = r.dataset.c; qa('.ob-row').forEach(x => x.classList.toggle('on', x === r));
  }));

  // ---- экран 5: карта выбранного города + системный запрос геопозиции (iOS 26)
  const alertNode = el(`<div class="ios-alert-wrap"><div class="ios-dim"></div><div class="ios-alert" role="alertdialog" aria-label="Геопозиция">
    <div class="ia-t"><b>Разрешить приложению «Match» использовать Вашу геопозицию?</b><span>Геопозиция нужна, чтобы показать вас на карте и включать истории прогулки там, где вы стоите.</span></div>
    <div class="ia-map"><i class="ia-halo"></i><i class="ia-dot"></i><div class="ia-prec"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M11 1L1.2 5.3l4.4 1.1 1.1 4.4z" fill="#007AFF"/></svg>Точно: вкл.</div></div>
    <div class="ia-btns"><button class="tap" data-g="once">Разрешить один раз</button><button class="tap" data-g="use">При использовании приложения</button><button class="tap" data-g="no">Не разрешать</button></div></div></div>`);
  $('#app').append(alertNode);
  alertNode.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    alertNode.classList.remove('on');
    App.geo = b.dataset.g !== 'no';
    App.emit('geo', App.geo);
    if (window.Catalog) window.Catalog.hint && window.Catalog.hint();
    App.hud && App.hud('catalog');
  });
  async function finish(ask) {
    if (!open) return;
    open = false; stopDisc(); document.body.classList.remove('ob-on');
    node.classList.add('leave');
    if (window.Catalog) window.Catalog.show();
    if (cityPick === 'jlm') setTimeout(() => App.toast('Иерусалима в прототипе нет — показываем Тель-Авив'), 900);
    // 07.12: .leave оставляем (прозрачно, клики насквозь): снятие классов посреди падения меток давало кадр 90 мс. show() сбрасывает сам
    if (ask) { hud(4); await wait(FAST ? 0 : 900); alertNode.classList.add('on'); }
  }

  // ---- клавиши ведущего, пока идёт знакомство (раньше клавиш прогулки)
  addEventListener('keydown', e => {
    if (alertNode.classList.contains('on') && e.key === 'Escape') { e.stopImmediatePropagation(); alertNode.querySelector('[data-g=use]').click(); return; }
    if (!open || e.metaKey || e.ctrlKey) return;
    const k = e.key;
    if (k === 'ArrowRight' || k === ' ') { e.preventDefault(); step(1); }
    else if (k === 'ArrowLeft') step(-1);
    else if (k === 'Escape' || /^[rRкК]$/.test(k)) finish(false);
    else return;
    e.stopImmediatePropagation();
  }, true);
  $('#hud-walk').addEventListener('click', e => { if (!open) return; e.stopImmediatePropagation(); step(1); }, true);

  window.Onboarding = {
    // с чего начинать: на показе — со знакомства; ?skip, ?state=… и телефон — сразу карта; ?ob — знакомство и на телефоне
    want: () => /[?&]ob\b/.test(location.search) || (!window.MOBILE && !/[?&](skip|state)\b/.test(location.search)),
    show(at = 0) {
      buildCanvas();
      if (window.Catalog && window.Catalog.isOpen) window.Catalog.hide();
      open = true; scr = -1; document.body.classList.add('ob-on');
      node.classList.remove('leave'); node.classList.add('on');
      cam.style.transition = 'none'; cam.style.transform = camT(CAM[Math.min(at, 3)]); void cam.offsetWidth; cam.style.transition = '';
      cancelAnimationFrame(pinRaf); placePin(stops[Math.min(at, 3)], CAM[Math.min(at, 3)].a);
      App.backdrop(null);
      go(at);
    },
    go, finish, get open() { return open; }, get screen() { return scr; }, get disc() { return cur; }, alert: alertNode
  };
})();
