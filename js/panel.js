/* Нижняя панель прогулки (26.11, Paper «Нижняя панель»): ← шаг назад · мини-плеер · → шаг вперёд.
   На «рассказ окончен» мини-плеер и → срастаются в одну тёмную капсулу «К следующей точке».
   Под мини-картой на длинных переходах (история или песня в дорогу) — пилюля «Вы на месте».
   Панель только показывает состояние сценария (flow.js) и шлёт ему те же события, что и плитки. */
(() => {
  const { el } = App, D = window.DATA, W = App.walk, A = App.audio, ICON = App.icons;
  const F = () => window.Flow;
  const arrowL = c => `<svg width="22" height="22" viewBox="0 0 22 22"><path d="M18 11H5M10 5l-6 6 6 6" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const arrowR = c => `<svg width="22" height="22" viewBox="0 0 22 22"><path d="M4 11h13M12 5l6 6-6 6" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const hub = '<svg class="wp-hub" width="12" height="12" viewBox="-6 -6 12 12"><circle r="5.6" fill="#B8924A"/><circle r="4.2" fill="#C9C3B8"/><circle r="2.8" fill="#FFFCF5"/><circle r="2" fill="#E9E3D6"/></svg>';

  const node = el(`<div class="w-panel">
    <button class="wp-arrow wp-back tap" aria-label="Шаг назад">${arrowL('#282828')}</button>
    <div class="wp-mini tap soft"><div class="wp-cover"><i></i>${hub}</div><div class="wp-t"><b></b><span></span></div>
      <button class="wp-play tap" data-nodrag aria-label="Играть">${ICON.pause('#FFFCF5', 18)}${ICON.play('#FFFCF5', 18)}</button></div>
    <button class="wp-arrow wp-fwd tap" aria-label="Шаг вперёд">${arrowR('#282828')}</button>
    <div class="wp-cap tap soft"><div class="wp-cap-in"><div class="wp-cover"><i></i></div><div class="wp-t"><b>К следующей точке</b><span></span></div></div><i class="wp-neck"></i><div class="wp-cap-go">${arrowR('#FFFCF5')}</div></div>
  </div>`);
  // 01.12: галочка зелёная в светлом кружке — зелёная прямо на чёрном слишком бледная (APCA Lc 31)
  const pill = el(`<button class="w-here tap soft"><i>${ICON.check.replace('#282828', '#2F8F4E').replace('width="22" height="22"', 'width="16" height="16"').replace('stroke-width="2.4"', 'stroke-width="3"')}</i><span>Вы на месте</span></button>`);
  W.el.append(node, pill);
  const q = s => node.querySelector(s);
  const back = q('.wp-back'), fwd = q('.wp-fwd'), mini = q('.wp-mini'), play = q('.wp-play'), cap = q('.wp-cap');
  const cover = q('.wp-mini .wp-cover i'), title = q('.wp-mini b'), sub = q('.wp-mini span');

  // куда идём — для подписи капсулы «К следующей точке» (Paper 01.12: «Синагога · история», «Зоопарк · с песней», «Герцль · 10 м»)
  const TO = { 2: 'Герцль', 3: 'Ахузат Байт', 4: 'Дом Акивы Вайса', 5: 'Дом Ахад ха-Ама', 6: 'Киоск', 7: 'Дом Иры Ян', 8: 'Синагога',
    9: 'Школа', 10: 'Башня', 11: 'Шенкин', 12: 'Зоопарк', 13: 'Рынок Кармель', 14: 'Дом Люблински', 15: 'Переулки', 16: 'Дом Бялика' };
  // 01.12: в мини-плеере — короткие имена, длинные обрезались («Большая сина…»); слова те же, что в капсуле
  const MINI = { 8: TO[8], 15: TO[15] };
  const miniName = n => MINI[n] || P(n).audioTitle;
  let mode = null;            // что сейчас в мини-плеере: 'ahead' (можно заранее), 'audio' (идёт звук), 'info' (только подпись)
  let guardT = 0, lockT = 0;             // → после шага сценария недоступна 2 с — чтобы двойной тап не проскочил точку
  const P = n => D.point(n);
  const thumb = n => (P(n) && P(n).thumb) || D.walk.cover;
  const parts = n => { const a = window.AUDIODATA[P(n).audio]; return a ? a.parts : []; };
  const total = n => parts(n).reduce((s, x) => s + x.dur, 0);
  const lenText = n => { const k = parts(n).length; return `${k > 1 ? k + ' части · ' : ''}${App.fmt(total(n))}`; };

  function setMini(o) {
    mode = o.mode;
    cover.style.backgroundImage = `url('${o.cover}')`;
    title.textContent = o.title;
    if (o.sub != null) sub.textContent = o.sub;
    mini.classList.toggle('no-play', mode === 'info');
    syncAudio();
  }
  // время в мини-плеере — всего рассказа: «0:42 из 3:23»
  function syncAudio() {
    const st = F() && F().state; if (!st) return;
    const mine = mode === 'audio' || (mode === 'ahead' && A.key === P(st.n || 1).audio && App.ahead);
    mini.classList.toggle('playing', mine && A.playing);
    if (mine) sub.textContent = `${App.fmt(A.elapsed())} из ${App.fmt(A.total())}`;
    else if (mode === 'ahead') sub.textContent = 'Можно заранее';
  }

  function render(st) {
    const k = st && st.kind;
    const show = k && k !== 'far' && k !== 'end';
    node.classList.toggle('on', !!show);
    const n = st && st.n;
    // пилюля «Вы на месте» — на переходе с историей в дорогу и с песней
    pill.classList.toggle('on', k === 'road' || (k === 'to' && !!F().songBefore(n)));
    node.classList.toggle('fused', k === 'done');
    if (!show) return;
    back.classList.toggle('off', k === 'near');
    fwd.classList.remove('off');
    if (k === 'near') setMini({ mode: 'ahead', cover: thumb(1), title: miniName(1) });
    else if (k === 'site') setMini({ mode: 'info', cover: thumb(n), title: miniName(n), sub: lenText(n) });
    else if (k === 'story') setMini({ mode: 'audio', cover: D.galleries[F().gal('then', n)][0].src, title: miniName(n) });
    else if (k === 'road') setMini({ mode: 'audio', cover: D.galleries['road' + n][0].src, title: D.roads[n].title || 'В дорогу' });
    else if (k === 'to') {
      const song = F().songBefore(n);
      if (song && A.key === 'song' + (n - 1)) setMini({ mode: 'audio', cover: song.cover, title: song.title });
      else setMini({ mode: 'ahead', cover: thumb(n), title: miniName(n) });
    }
    else if (k === 'done') {
      const cc = q('.wp-cap .wp-cover i'), cb = q('.wp-cap b'), cs = q('.wp-cap span');
      if (n === D.points.length) { cb.textContent = 'К финалу'; cs.textContent = 'Песня и финал'; cc.style.backgroundImage = `url('${D.walk.cover}')`; }
      else if (D.roads[n + 1]) { cb.textContent = 'К следующей точке'; cs.textContent = `${TO[n + 1]} · история`; cc.style.backgroundImage = `url('${D.galleries['road' + (n + 1)][0].src}')`; }
      else if (F().songBefore(n + 1)) { cb.textContent = 'К следующей точке'; cs.textContent = `${TO[n + 1]} · с песней`; cc.style.backgroundImage = `url('${F().songBefore(n + 1).cover}')`; }
      else { cb.textContent = 'К следующей точке'; cs.textContent = `${TO[n + 1] || P(n + 1).name} · ${P(n + 1).step} м`; cc.style.backgroundImage = `url('${thumb(n + 1)}')`; }
    }
  }

  App.on('flow:state', st => {
    render(st);
    setTimeout(() => { if (F().state === st) render(st); }, 0);   // звук сценарий загружает уже после события
    clearTimeout(guardT); clearTimeout(lockT);
    // второй тап по капсуле не должен попасть в то, что под ней появилось: панель глуха 0,6 с после каждого шага
    node.classList.add('lock'); lockT = setTimeout(() => node.classList.remove('lock'), 600);
    // пришли в «идём к точке» или на историю в дорогу — → («Вы на месте») серая 2 с
    if (st && (st.kind === 'to' || st.kind === 'road')) { fwd.classList.add('wait'); guardT = setTimeout(() => fwd.classList.remove('wait'), 2000); }
    else fwd.classList.remove('wait');
  });
  ['audio:time', 'audio:state', 'audio:part'].forEach(e => App.on(e, syncAudio));
  App.on('audio:done', () => { if (App.ahead) { App.ahead = 0; syncAudio(); } });   // дослушали заранее до конца — на точке рассказ начнётся сначала

  // ← — тот же шаг назад, что у ведущего
  back.addEventListener('click', () => { if (!back.classList.contains('off')) F().back(); });
  // → — шаг вперёд по смыслу состояния
  fwd.addEventListener('click', () => {
    const st = F().state; if (!st || fwd.classList.contains('wait')) return;
    const n = st.n;
    if (st.kind === 'near') (window.MOBILE ? App.emit('ui:go') : F().go({ kind: 'site', n: 1 }, 'step'));   // на телефоне без показательной пробежки по карте
    else if (st.kind === 'site') (n === 1 ? F().step() : App.emit('tile:listen'));
    else if (st.kind === 'story') Skip.open();
    else if (st.kind === 'to' || st.kind === 'road') App.emit('tile:here');
  });
  cap.addEventListener('click', () => { const st = F().state; if (st && st.kind === 'done') F().stepOn(st.n); });
  pill.addEventListener('click', () => App.emit('tile:here'));

  // ▶ в мини-плеере: «можно заранее» — начать рассказ точки ещё в пути; иначе пауза / продолжить
  play.addEventListener('click', e => {
    e.stopPropagation();
    const st = F().state; if (!st) return;
    if (mode === 'ahead') {
      const n = st.kind === 'near' ? 1 : st.n, p = P(n);
      if (A.key !== p.audio || !App.ahead) { App.ahead = n; A.load(p.audio); A.play(); }
      else A.toggle();
      syncAudio();
    } else if (mode === 'audio') A.toggle();
  });
  // тап по мини-плееру — большой плеер (кроме песни: у песни списка записей нет)
  mini.addEventListener('click', () => {
    const st = F().state; if (!st) return;
    if (st.kind === 'to' && A.key && A.key.startsWith('song')) return A.toggle();
    if (st.kind === 'near') return;
    App.emit('tile:player');
  });

  // шторка «Пропустить рассказ?» — → во время рассказа
  const skipNode = el(`<div class="sheet sh-skip">${App.GRAB}<div class="sh-head"><h2></h2><div class="sh-sub"></div></div>
    <div class="sh-btns"><button class="b-main tap soft" data-a="stay">Дослушать</button><button class="b-line tap soft" data-a="go"><span>Пропустить и идти дальше</span>${arrowR('#282828')}</button></div></div>`);
  // «про кого» — винительный падеж имён точек
  const ABOUT = { 1: 'Дрейфуса', 2: 'Герцля', 3: 'Ахузат Байт', 4: 'дом Акивы Вайса', 5: 'дом Ахад ха\u2011Ама', 6: 'киоск', 7: 'Иру Ян', 8: 'Большую синагогу',
    9: 'школу Ахад ха\u2011Ама', 10: 'башню', 11: 'Шенкин', 12: 'зоопарк', 13: 'рынок Кармель', 14: 'дом Люблински', 15: 'безымянные переулки', 16: 'Бялика' };
  let wasPlaying = false;
  const Skip = App.Sheet('skip', skipNode, {
    onOpen() {
      const st = F().state, p = P(st.n);
      wasPlaying = A.playing;
      skipNode.querySelector('h2').textContent = `Пропустить рассказ про ${ABOUT[st.n]}?`;
      skipNode.querySelector('.sh-sub').textContent = `Вы прослушали ${App.fmt(A.elapsed())} из ${App.fmt(A.total())}. Вернуться к нему можно во «Всех записях».`;
    },
    onClose(why) { if (why !== 'go' && wasPlaying && !A.playing) A.play(); }
  });
  skipNode.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'stay') return Skip.close('stay');
    Skip.close('go'); A.pause();
    const st = F().state; if (st && st.kind === 'story') F().stepOn(st.n);
  });

  App.panel = { node, pill, skip: Skip, render };
})();
