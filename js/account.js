/* Вход и покупка (07.12, доска «Путь…», ряды C и D).
   «Купить» в шторке прогулки → 14 выбор (прогулка / пакет) → у гостя 11 вход: 12 Apple · Google · 13а почта → 13б код
   → 15 App Store (системный лист; ✕ — назад к 14 без ошибки) → 16 «Прогулка ваша» → 17 карта: галочка у метки, «Мои · 1», аватар.
   15а «Оплата не прошла» — то же состояние 14; в прототипе вызывается клавишей F на листе App Store.
   Состояние живёт до перезагрузки страницы; Shift+R — заново гостем. Анкета (13) в путь оплаты не входит. */
(() => {
  if (window.WALK_ONLY) return;   // 08.12: режим «только прогулка» — модуля нет
  const { $, el, wait } = App;
  const FAST = document.documentElement.classList.contains('fast') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PRICE = 100, PACK = '000 ₪';                     // цена пакета — заглушка, как в Paper
  const EMAIL = 'petr@example.com', CODE = '481927';
  const VIA = { apple: 'Apple', google: 'Google', mail: 'почту' };
  const A = { user: null, owned: new Set(), pack: false };
  const T = 'assets/img/acc/walk-thumb.jpg';
  const GRAB = '<div class="ac-grab"></div>';
  const TERMS = 'Продолжая, вы принимаете <u>условия</u> и <u>политику конфиденциальности</u>';
  const item = (w, right = `${PRICE} ₪`) => `<div class="ac-item"><i style="background-image:url(${T})"></i><div><b>${w ? w.title : 'Тель-Авив 100 лет назад'}</b><span>1,5 часа · 16 точек · 2,6 км</span></div><em>${right}</em></div>`;
  const CHECK = '<svg width="12" height="12" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#FFFCF5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const APPLE = c => `<svg width="18" height="18" viewBox="0 0 24 24"><path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.53 2.66-.39 6.6 1.1 8.76.73 1.06 1.6 2.24 2.73 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.41 1.2-2.47-.03-.01-2.3-.88-2.32-3.5zM14.2 6.15c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.64-1.05 1.68-.92 2.67.97.07 1.96-.49 2.56-1.22z" fill="${c}"/></svg>`;
  const GOOGLE = '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M21.6 12.2c0-.7-.06-1.36-.18-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.24c1.9-1.74 2.96-4.3 2.96-7.3z" fill="#4285F4"/><path d="M12 22c2.7 0 4.97-.9 6.64-2.43l-3.24-2.5c-.9.6-2.04.96-3.4.96-2.6 0-4.82-1.76-5.6-4.13H3.06v2.6A10 10 0 0 0 12 22z" fill="#34A853"/><path d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.06a10 10 0 0 0 0 9z" fill="#FBBC05"/><path d="M12 5.98c1.47 0 2.8.5 3.83 1.5l2.88-2.87A9.6 9.6 0 0 0 12 2 10 10 0 0 0 3.06 7.5L6.4 10.1C7.18 7.74 9.4 5.98 12 5.98z" fill="#EA4335"/></svg>';
  const MAIL = '<svg width="18" height="18" viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2" fill="none" stroke="#282828" stroke-width="1.6"/><path d="M3.8 7l8.2 6 8.2-6" fill="none" stroke="#282828" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const X = '<svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="#3C3C43" stroke-width="2" stroke-linecap="round"/></svg>';
  const SPIN = '<svg class="ac-spin" width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="40 100"/></svg>';

  let walk = null, choice = 'walk', failed = false;
  // шторка: App.Sheet; назад по «смахнуть / фон / Esc» — на шаг раньше, вперёд — close('next')
  function make(name, cls, html, o = {}) {
    const n = el(`<div class="sheet ac ${cls}">${html}</div>`);
    const S = App.Sheet(name, n, { onOpen: o.onOpen, onClose: why => { if (why === 'dismiss' && o.back) setTimeout(o.back, 90); o.onClose && o.onClose(why); setTimeout(hudBack, 220); } });
    if (cls.includes('ios')) n.parentNode.classList.add('ac-ioswrap');
    n.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b.dataset.a, b, e); });
    return { S, n, q: s => n.querySelector(s) };
  }
  let skipHud = false;   // после 16 HUD показывает «Мои · 1», не перебиваем
  function hudBack() { if (skipHud) { skipHud = false; return; } if (!topSheet() && document.body.classList.contains('cat-on') && App.hud) App.hud('catalog'); }
  const wrapOf = x => x.n.parentNode;
  const swap = async (from, to) => {           // один шаг сменяет другой под тем же затемнением
    const fw = wrapOf(from), tw = wrapOf(to);
    fw.classList.add('ac-keepdim'); tw.classList.add('ac-instdim');
    from.S.close('next'); await wait(FAST ? 0 : 120); to.S.open();
    requestAnimationFrame(() => { fw.classList.add('ac-instdim'); fw.classList.remove('ac-keepdim'); setTimeout(() => { fw.classList.remove('ac-instdim'); tw.classList.remove('ac-instdim'); }, 60); });
  };

  // ---- 14 · выбор покупки (и 15а «Оплата не прошла» — то же состояние)
  const Choice = make('ac-choice', '', `${GRAB}<h2></h2><p class="ac-sub"></p>
    <div class="ac-opts">
      <button class="ac-opt on" data-a="opt" data-v="walk"><i class="ac-radio"></i><i class="ac-th" style="background-image:url(${T})"></i><div><b>Эта прогулка</b><span>Тель-Авив 100 лет назад</span></div><em>${PRICE} ₪</em></button>
      <button class="ac-opt" data-a="opt" data-v="pack"><i class="ac-radio"></i><i class="ac-th ac-x5">×5</i><div><b>Пакет · 5 прогулок</b><span>Эта + 4 любые по Израилю</span></div><em>${PACK}</em></button>
    </div>
    <button class="ac-btn ac-yellow" data-a="pay"><span></span></button>
    <p class="ac-terms">Оплата через App Store, чек придёт от Apple. Прогулки из пакета можно выбрать позже.</p>`,
    { onOpen: () => paintChoice() });
  function paintChoice() {
    Choice.q('h2').textContent = failed ? 'Оплата не прошла' : 'Выберите покупку';
    Choice.q('.ac-sub').textContent = failed ? 'Деньги не списаны. Попробуйте ещё раз или проверьте способ оплаты в App Store.'
      : A.user ? `Вы вошли через ${VIA[A.user.via]}. Купленное остаётся за вами навсегда.` : 'Одна прогулка или сразу пять — купленное остаётся за вами навсегда.';
    Choice.n.querySelectorAll('.ac-opt').forEach(b => b.classList.toggle('on', b.dataset.v === choice));
    const price = choice === 'pack' ? PACK : `${PRICE} ₪`;
    Choice.q('[data-a=pay] span').textContent = failed ? `Попробовать ещё раз · ${price}` : `Купить · ${price}`;
    Choice.n.classList.toggle('failed', failed);
  }

  // ---- 11 · вход (перед покупкой; из профиля — без строки покупки)
  const Sign = make('ac-sign', '', `${GRAB}<h2>Войдите, чтобы купить</h2><p class="ac-sub">Прогулка останется за вами навсегда — на этом телефоне и на любом другом, где вы войдёте.</p>
    <div class="ac-what">${item()}</div>
    <div class="ac-ways"><button class="ac-btn ac-black" data-a="apple">${APPLE('#FFFFFF')}<span>Войти с Apple</span></button>
      <button class="ac-btn ac-line" data-a="google">${GOOGLE}<span>Войти с Google</span></button>
      <button class="ac-btn ac-line" data-a="mail">${MAIL}<span>Войти по почте</span></button></div>
    <p class="ac-terms">${TERMS}</p>`, { back: () => fromProfile ? null : Choice.S.open() });
  let fromProfile = false;
  function paintSign() {
    Sign.q('h2').textContent = fromProfile ? 'Вход' : 'Войдите, чтобы купить';
    Sign.q('.ac-sub').textContent = fromProfile ? 'Купленные прогулки будут с вами на любом телефоне, где вы войдёте.' : 'Прогулка останется за вами навсегда — на этом телефоне и на любом другом, где вы войдёте.';
    Sign.q('.ac-what').hidden = fromProfile;
  }

  // ---- 12 · Apple: системный лист iOS
  const Apple = make('ac-apple', 'ios', `<div class="io-head"><b>Apple ID</b><button class="io-x" data-a="close" aria-label="Закрыть">${X}</button></div>
    <div class="io-hero">${APPLE('#000').replace('width="18" height="18"', 'width="40" height="40"')}<h3>Создать учётную запись для «Match» с Apple ID</h3><p>Пароль не понадобится. Вы сами решаете, показывать ли свой e-mail.</p></div>
    <div class="io-group io-row1"><span>Имя</span><b>Пётр Янович</b></div>
    <div class="io-group io-list"><button class="io-opt on" data-a="share" data-v="1"><div><b>Поделиться e-mail</b><span>${EMAIL}</span></div><svg width="16" height="14" viewBox="0 0 16 14"><path d="M1.5 7.5l4.5 4.5L14.5 1.5" fill="none" stroke="#007AFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <button class="io-opt" data-a="share" data-v="0"><div><b>Скрыть e-mail</b><span>Пересылать на мою почту</span></div><svg width="16" height="14" viewBox="0 0 16 14"><path d="M1.5 7.5l4.5 4.5L14.5 1.5" fill="none" stroke="#007AFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
    <button class="io-btn" data-a="apple-ok"><span>Продолжить</span></button>`, { back: () => Sign.S.open() });

  // ---- 13а · почта: адрес
  const Mail = make('ac-mail', '', `${GRAB}<h2>Вход по почте</h2><p class="ac-sub">Пришлём код из 6 цифр — пароль не нужен.</p>
    <div class="ac-what">${item()}</div>
    <label class="ac-field"><span>Почта</span><input type="email" inputmode="email" autocomplete="email" spellcheck="false" value="${EMAIL}"></label>
    <button class="ac-btn ac-dark" data-a="send"><span>Получить код</span></button>
    <p class="ac-terms">${TERMS}</p>`, { back: () => Sign.S.open(), onOpen: () => setTimeout(() => { const i = Mail.q('input'); i.focus({ preventScroll: true }); try { i.setSelectionRange(i.value.length, i.value.length); } catch (_) {} }, FAST ? 0 : 450) });
  Mail.q('input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); act('send'); } e.stopPropagation(); });

  // ---- 13б · почта: код (шестая цифра сразу входит)
  const Code = make('ac-code', '', `${GRAB}<h2>Код из письма</h2><p class="ac-sub"></p>
    <div class="ac-what">${item()}</div>
    <label class="ac-code"><input inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="Код из письма">${'<i></i>'.repeat(6)}</label>
    <p class="ac-err" role="alert"></p><div class="ac-again"><span></span><button class="ac-link" data-a="other">Другая почта</button></div>`,
    { back: () => Mail.S.open(), onOpen: () => { codeIn.value = ''; Code.n.classList.remove('bad'); paintCode(); timer(42); setTimeout(() => codeIn.focus({ preventScroll: true }), FAST ? 0 : 450); }, onClose: () => clearInterval(tm) });
  const codeIn = Code.q('input'), cells = [...Code.n.querySelectorAll('.ac-code i')];
  let tm = 0, mailTo = EMAIL;
  function paintCode() {
    const v = codeIn.value.replace(/\D/g, '').slice(0, 6); codeIn.value = v;
    cells.forEach((c, i) => { c.textContent = v[i] || ''; c.classList.toggle('cur', i === v.length && document.activeElement === codeIn); c.classList.toggle('fill', i < v.length); });
    if (v.length) Code.n.classList.remove('bad');
    if (v.length === 6) {
      codeIn.blur();
      if (v !== CODE) {                        // неверный код: тряска, ячейки чистятся, подсказка
        const box = Code.q('.ac-code'); box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
        Code.n.classList.add('bad'); Code.q('.ac-err').textContent = 'Код не подошёл. Проверьте письмо или отправьте код ещё раз';
        setTimeout(() => { codeIn.value = ''; paintCode(); codeIn.focus({ preventScroll: true }); }, FAST ? 0 : 420);
        return;
      }
      signed('mail', mailTo, Code);
    }
  }
  codeIn.addEventListener('input', paintCode); codeIn.addEventListener('focus', paintCode); codeIn.addEventListener('blur', () => cells.forEach(c => c.classList.remove('cur')));
  codeIn.addEventListener('keydown', e => e.stopPropagation());
  // «код подставляется из письма»: в прототипе — клавишей → или нажатием по пустым ячейкам с телефона
  async function autofill() { if (codeIn.value) return; for (let i = 1; i <= 6; i++) { codeIn.value = CODE.slice(0, i); paintCode(); await wait(FAST ? 0 : 70); } }
  function timer(s) {
    clearInterval(tm); const sp = Code.q('.ac-again span');
    const paint = () => { sp.innerHTML = s > 0 ? `Отправить ещё раз через ${App.fmt(s)}` : '<button class="ac-link" data-a="resend">Отправить ещё раз</button>'; };
    paint(); tm = setInterval(() => { s--; paint(); if (s <= 0) clearInterval(tm); }, 1000);
  }

  // ---- 15 · App Store: системный лист оплаты
  const Store = make('ac-store', 'ios', `<div class="io-head"><b>App Store</b><button class="io-x" data-a="close" aria-label="Закрыть">${X}</button></div>
    <div class="io-buy"><i></i><div><b>Тель-Авив 100 лет назад</b><span>Match</span><small>Встроенная покупка</small></div></div>
    <div class="io-group io-list"><div class="io-kv"><span>Аккаунт</span><b class="io-acc">${EMAIL}</b></div><div class="io-kv"><span>Цена</span><b class="io-price">100,00 ₪</b></div></div>
    <div class="io-confirm" data-a="side"><div class="io-cf-ic"><svg class="io-phone" width="44" height="44" viewBox="0 0 44 44"><rect x="9" y="4" width="26" height="36" rx="6" fill="none" stroke="#007AFF" stroke-width="2"/><rect x="36" y="11" width="4" height="12" rx="2" fill="#007AFF"/></svg>${SPIN.replace('ac-spin', 'ac-spin io-wait')}<svg class="io-done" width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" fill="none" stroke="#007AFF" stroke-width="2.4"/><path d="M13.5 22.5l6 6 11-12" fill="none" stroke="#007AFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg></div><span>Подтвердите боковой кнопкой</span></div>`,
    { back: () => { failed = false; Choice.S.open(); }, onOpen: () => { storeBusy = false; Store.n.classList.remove('wait', 'done'); Store.q('.io-confirm span').textContent = 'Подтвердите боковой кнопкой'; Store.q('.io-acc').textContent = EMAIL; Store.q('.io-price').textContent = choice === 'pack' ? '000,00 ₪' : '100,00 ₪'; Store.q('.io-buy b').textContent = choice === 'pack' ? 'Пакет · 5 прогулок' : 'Тель-Авив 100 лет назад'; side.classList.add('on'); }, onClose: () => side.classList.remove('on') });
  // «Нажмите дважды» у боковой кнопки: в прототипе — двойное нажатие по подсказке или по листу
  const side = el('<button class="ac-side" aria-label="Нажмите дважды боковую кнопку"><span>Нажмите<br>дважды</span><i></i></button>');
  $('#app').append(side);
  let storeBusy = false, sideT = 0;
  const sideTap = () => { if (sideT && performance.now() - sideT < 450) { sideT = 0; confirmPay(true); } else sideT = performance.now(); };
  side.addEventListener('click', sideTap);
  Store.n.addEventListener('click', e => { if (!e.target.closest('.io-x')) sideTap(); });   // два тапа по листу = боковая кнопка (dblclick на iPhone не приходит)
  async function confirmPay(ok) {
    if (storeBusy || !Store.S.isOpen()) return; storeBusy = true; side.classList.remove('on');
    Store.n.classList.add('wait'); Store.q('.io-confirm span').textContent = 'Обработка…';
    await wait(FAST ? 0 : 900);
    if (!ok) { failed = true; Store.S.close('next'); await wait(FAST ? 0 : 120); Choice.S.open(); paintChoice(); return; }
    Store.n.classList.remove('wait'); Store.n.classList.add('done'); Store.q('.io-confirm span').textContent = 'Готово';
    await wait(FAST ? 0 : 750);
    failed = false;
    A.owned.add(walk ? walk.id : '100 лет назад'); if (choice === 'pack') A.pack = true;
    if (window.Catalog && walk) window.Catalog.markOwned(walk);
    Store.S.close('next'); Choice.S.close('next');
    await wait(FAST ? 0 : 160); paintDone(); Done.S.open(); mapState();
  }

  // ---- 16 · прогулка ваша
  // 07.12 Андрей: «Спасибо за покупку» — шторка снизу, как экран 16 на доске «Путь» в Paper
  const DONE_TXT = 'Прогулка «Тель-Авив 100 лет назад» теперь ваша. Все покупки — в разделе «Моё» на главном экране, на любом телефоне, где вы войдёте.';
  const Done = make('ac-done', 'ac-done', `${GRAB}<div class="ac-hero" style="background-image:url(${T})"><span class="ac-ok"><svg width="16" height="14" viewBox="0 0 16 14"><path d="M1.5 7.5l4.5 4.5L14.5 1.5" fill="none" stroke="#282828" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div>
    <button class="ac-x tap" data-a="done-x" aria-label="Закрыть"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="#282828" stroke-width="1.8" stroke-linecap="round"/></svg></button>
    <h2>Спасибо за покупку</h2><p class="ac-sub">${DONE_TXT}</p>
    <div class="ac-where"><div class="ac-mseg"><b>Моё</b><span>Карта</span><span>Список</span></div><small>на главном экране</small></div>
    <div class="ac-ways"><button class="ac-btn ac-dark" data-a="start"><svg width="14" height="16" viewBox="0 0 14 16"><path d="M2 1.5v13l11-6.5z" fill="#F4F0E6"/></svg><span>Начать прогулку</span></button>
      <button class="ac-btn ac-line ac-dl" data-a="dl"><i class="ac-bar"></i><svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" fill="none" stroke="#282828" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Скачать для офлайна · 180 МБ</span></button></div>`, { onClose: () => popMap() });
  function paintDone() {
    Done.q('.ac-sub').textContent = A.pack ? 'Прогулка «Тель-Авив 100 лет назад» теперь ваша, ещё 4 из пакета выберите, когда захотите. Все покупки — в разделе «Моё» на главном экране.' : DONE_TXT;   // текст для пакета — предложение
  }
  let dlState = 0;
  async function download(b) {
    if (dlState) return; dlState = 1; b.classList.add('go');
    const sp = b.querySelector('span'), bar = b.querySelector('.ac-bar');
    for (let p = 0; p <= 100; p += 4) { bar.style.transform = `scaleX(${p / 100})`; sp.textContent = `Скачиваем… ${p}%`; await wait(FAST ? 0 : 45); }
    sp.textContent = 'Скачано · 180 МБ'; b.classList.add('ok'); dlState = 2;
  }

  // ---- действия
  async function act(a, b, e) {
    if (a === 'opt') { choice = b.dataset.v; paintChoice(); return; }
    if (a === 'pay') {
      if (!A.user) { fromProfile = false; paintSign(); return swap(Choice, Sign); }
      return openStore();
    }
    if (a === 'apple') return swap(Sign, Apple);
    if (a === 'google') { b.disabled = true; const s = b.querySelector('span'), t = s.textContent; s.textContent = 'Входим…'; await wait(FAST ? 0 : 700); b.disabled = false; s.textContent = t; return signed('google', EMAIL, Sign); }
    if (a === 'mail') return swap(Sign, Mail);
    if (a === 'close') { const top = Store.S.isOpen() ? Store : Apple; return top.S.close('dismiss'); }
    if (a === 'share') { Apple.n.querySelectorAll('.io-opt').forEach(x => x.classList.toggle('on', x === b)); return; }
    if (a === 'apple-ok') { b.classList.add('wait'); b.innerHTML = SPIN; await wait(FAST ? 0 : 650); b.classList.remove('wait'); b.innerHTML = '<span>Продолжить</span>';
      const share = Apple.q('.io-opt.on').dataset.v === '1'; return signed('apple', share ? EMAIL : 'скрыт · @privaterelay.appleid.com', Apple); }
    if (a === 'send') {
      const v = Mail.q('input').value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { Mail.q('.ac-field').classList.remove('bad'); void Mail.n.offsetWidth; Mail.q('.ac-field').classList.add('bad'); return; }
      mailTo = v; Code.q('.ac-sub').textContent = `Отправили на ${v}. Введите 6 цифр — вход сработает сам.`;
      return swap(Mail, Code);
    }
    if (a === 'other') return swap(Code, Mail);
    if (a === 'resend') { timer(42); return App.toast(`Отправили код ещё раз на ${mailTo}`); }
    if (a === 'side') return;                          // подтверждение — только двойным нажатием
    if (a === 'done-x') return Done.S.close('dismiss');   // ✕ на шторке 16
    if (a === 'start') { Done.S.close('next'); popMap(true); App.emit('ui:closeall'); window.Catalog.hide(true); return window.Flow.go({ kind: 'far' }); }
    if (a === 'dl') return download(b);
  }
  Code.q('.ac-code').addEventListener('pointerdown', () => { if (window.MOBILE && !codeIn.value) setTimeout(autofill, 250); });
  async function signed(via, email, from) {
    A.user = { via, email };
    profileChip();
    if (fromProfile) { from.S.close('next'); App.toast(`Вы вошли через ${VIA[via]}`); return; }
    from.S.close('next'); await wait(FAST ? 0 : 140);
    openStore();
  }
  async function openStore() {
    if (!Choice.S.isOpen()) { Choice.S.open(); await wait(FAST ? 0 : 200); }
    paintChoice(); Store.S.open();
  }

  // ---- 17 · карта после покупки: галочка у метки, «Все · Мои · 1», аватар в профиле
  const cat = () => window.Catalog && window.Catalog.node;
  let chips = null, mapPending = false;
  function mapState() { mapPending = true; }
  function popMap(silent) {
    if (!mapPending || !cat()) return; mapPending = false;
    const c = cat(); c.classList.add('ac-owned'); window.Catalog.reseg && window.Catalog.reseg();
    window.Catalog.walks.forEach((w, i) => { const p = c.querySelector(`.c-pin[data-i="${i}"]`); if (p && A.owned.has(w.id) && !p.querySelector('.ac-pinok')) p.append(el(`<span class="ac-pinok">${CHECK}</span>`)); });
    if (!chips) {
      chips = el(`<div class="ac-chips"><button class="ac-chip on" data-f="all">Все</button><button class="ac-chip" data-f="mine"><svg width="16" height="16" viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><rect x="3.5" y="14" width="4.5" height="7" rx="1.5" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><rect x="16" y="14" width="4.5" height="7" rx="1.5" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span></span></button></div>`);
      c.append(chips);
      chips.addEventListener('click', e => { const b = e.target.closest('.ac-chip'); if (!b) return; chips.querySelectorAll('.ac-chip').forEach(x => x.classList.toggle('on', x === b)); filter(b.dataset.f); });
    }
    chips.querySelector('[data-f=mine] span').textContent = `Мои · ${A.owned.size}`;
    requestAnimationFrame(() => c.classList.add('ac-chips-in'));
    if (!silent) skipHud = true;
    if (!silent) App.hud && App.HUD && (App.HUD.acc17 = ['После покупки', 'Карта · «Мои · 1»', 'У метки галочка, фильтр «Мои», в профиле аватар. «Начать прогулку» — в шторке прогулки', ''], App.hud('acc17'));
  }
  function filter(f) {
    const c = cat(); c.classList.toggle('ac-mine', f === 'mine');
    window.Catalog.walks.forEach((w, i) => { const p = c.querySelector(`.c-pin[data-i="${i}"]`); if (p) p.classList.toggle('ac-hide', f === 'mine' && !A.owned.has(w.id)); });
  }
  function profileChip() {
    const c = cat(); if (!c) return;
    c.querySelector('.c-prof').classList.toggle('ac-ava', !!A.user);
  }

  // ---- HUD для ведущего
  const HUD = {
    'ac-choice': ['Покупка · 14', 'Выбор покупки', 'Эта прогулка или пакет из пяти (цена пакета — заглушка). Дальше у гостя — вход', 'Купить'],
    'ac-sign': ['Покупка · 11', 'Вход', 'Три способа: Apple, Google, почта. Apple — системный лист', ''],
    'ac-apple': ['Покупка · 12', 'Apple ID', 'Имя и почта приходят из Apple ID', 'Продолжить'],
    'ac-mail': ['Покупка · 13а', 'Почта', 'Запасной путь без Apple и Google', 'Получить код'],
    'ac-code': ['Покупка · 13б', 'Код из письма', 'Шестая цифра сразу входит. → подставляет код из письма', 'Подставить код'],
    'ac-store': ['Покупка · 15', 'App Store', 'Двойное нажатие по подсказке «Нажмите дважды» — оплата. ✕ — назад без ошибки. F — оплата не прошла (15а)', 'Подтвердить'],
    'ac-done': ['Покупка · 16', 'Спасибо за покупку', 'Шторка снизу. Начать сразу или скачать для офлайна. Закрыть — карта с «Мои · 1»', 'Начать прогулку']
  };
  const SHEETS = { 'ac-choice': Choice, 'ac-sign': Sign, 'ac-apple': Apple, 'ac-mail': Mail, 'ac-code': Code, 'ac-store': Store, 'ac-done': Done };
  const topSheet = () => ['ac-done', 'ac-store', 'ac-code', 'ac-mail', 'ac-apple', 'ac-sign', 'ac-choice'].find(k => SHEETS[k].S.isOpen());
  Object.entries(SHEETS).forEach(([k, s]) => { const o = s.S.open; s.S.open = () => { o(); if (App.HUD) { App.HUD[k] = k === 'ac-sign' && fromProfile ? ['Профиль · 11', 'Вход', 'Гость входит из профиля — без прогулки в шторке. Apple, Google или почта', ''] : HUD[k]; App.hud(k); } }; });
  // клавиши ведущего поверх шторок: → — главное действие шага, F — отказ оплаты, Shift+R — заново гостем
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey) return;
    if (e.shiftKey && (e.code === 'KeyR' || /^[rRкК]$/.test(e.key))) { e.preventDefault(); e.stopImmediatePropagation(); location.assign(location.pathname + '?skip' + (/[?&]desk\b/.test(location.search) ? '&desk' : '')); return; }
    const k = topSheet(); if (!k) return;
    const go = { 'ac-choice': () => act('pay'), 'ac-sign': () => act('apple'), 'ac-apple': () => act('apple-ok', Apple.q('.io-btn')), 'ac-mail': () => act('send'), 'ac-code': autofill, 'ac-store': () => confirmPay(true), 'ac-done': () => act('start') }[k];
    if (e.key === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); go(); }
    else if (k === 'ac-store' && /^[fFаА]$/.test(e.key)) { e.stopImmediatePropagation(); confirmPay(false); }
    else if (e.key === 'ArrowLeft') { e.stopImmediatePropagation(); App.emit('ui:escape'); }
  }, true);
  $('#hud-walk').addEventListener('click', e => { const k = topSheet(); if (!k) return; e.stopImmediatePropagation(); dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); }, true);

  // экран телефона не должен прокручиваться: фокус поля или scrollIntoView иначе сдвигают всю карту вверх
  const scrEl = $('#screen');
  if (scrEl) scrEl.addEventListener('scroll', () => { if (scrEl.scrollTop || scrEl.scrollLeft) { scrEl.scrollTop = 0; scrEl.scrollLeft = 0; } });

  window.Account = {
    buy(w) { walk = w; failed = false; choice = 'walk'; Choice.S.open(); },
    owns: id => A.owned.has(id),
    profile() {
      if (A.user) return App.toast(`Вы вошли через ${VIA[A.user.via]} · ${A.user.email}`);
      fromProfile = true; paintSign(); Sign.S.open();
    },
    get state() { return { user: A.user, owned: [...A.owned], pack: A.pack, top: topSheet() || null }; },
    act, confirmPay, autofill
  };
  App.on('geo', on => { const c = cat(); if (c) c.classList.toggle('ac-nogeo', !on); });
})();
