/* ==========================================================================
   Тёплый час — концепт кофейни
   app.js · мобильное меню + стакан, который наполняется при прокрутке.
   Без внешних библиотек.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------------
     Мобильное меню
     ------------------------------------------------------------------------ */
  function initMobileMenu() {
    var toggle = document.querySelector('.menu-toggle');
    var menu = document.getElementById('mobile-menu');
    if (!toggle || !menu) return;

    var label = toggle.querySelector('.menu-toggle__label');
    var lastFocused = null;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      if (label) label.textContent = open ? 'Закрыть' : 'Меню';

      if (open) {
        lastFocused = document.activeElement;
        menu.hidden = false;
        menu.classList.remove('is-opening');
        // Перезапуск анимации появления пунктов
        void menu.offsetWidth;
        menu.classList.add('is-opening');
        document.body.classList.add('is-locked');
        var firstLink = menu.querySelector('a');
        if (firstLink) firstLink.focus({ preventScroll: true });
      } else {
        menu.hidden = true;
        menu.classList.remove('is-opening');
        document.body.classList.remove('is-locked');
        if (lastFocused && typeof lastFocused.focus === 'function') {
          lastFocused.focus({ preventScroll: true });
        }
      }
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    menu.addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (menu.hidden) return;

      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }

      // Меню занимает весь экран, поэтому Tab не должен уводить фокус
      // на ссылки страницы под ним: держим фокус на кнопке и пунктах меню.
      if (event.key === 'Tab') {
        var focusable = [toggle].concat(
          Array.prototype.slice.call(menu.querySelectorAll('a[href], button:not([disabled])'))
        );
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        var active = document.activeElement;

        if (!menu.contains(active) && active !== toggle) {
          event.preventDefault();
          first.focus({ preventScroll: true });
        } else if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus({ preventScroll: true });
        }
      }
    });

    document.addEventListener('click', function (event) {
      if (menu.hidden) return;
      if (menu.contains(event.target) || toggle.contains(event.target)) return;
      if (event.target.closest('.logo')) {
        setOpen(false);
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 980 && !menu.hidden) setOpen(false);
    });
  }

  /* ------------------------------------------------------------------------
     Hero: стакан наполняется слоями при прокрутке и пустеет при прокрутке назад
     ------------------------------------------------------------------------ */
  function initHero() {
    var hero = document.querySelector('.hero');
    if (!hero) return;

    // Без motion-режима (reduced motion или нет класса) герой статичен:
    // в разметке и CSS уже показан полный стакан и все подписи.
    if (!root.classList.contains('motion') || reduceMotion) return;

    var layers = [
      hero.querySelector('.pour-layer--espresso'),
      hero.querySelector('.pour-layer--milk'),
      hero.querySelector('.pour-layer--foam')
    ];
    var steam = hero.querySelector('.steam');
    var arc = hero.querySelector('.clock__arc');
    var dot = hero.querySelector('.clock__dot');
    var dotGlow = hero.querySelector('.clock__dot-glow');
    var disc = hero.querySelector('.clock__disc');
    var blends = [
      hero.querySelector('.blend--espresso-milk'),
      hero.querySelector('.blend--milk-foam')
    ];
    var items = Array.prototype.slice.call(hero.querySelectorAll('.pour__item'));
    var bars = Array.prototype.slice.call(hero.querySelectorAll('.pour__track i'));
    var pour = hero.querySelector('.pour');
    var minutesEl = hero.querySelector('[data-minutes]');
    var hintText = hero.querySelector('.hero__hint-text');

    if (layers.some(function (el) { return !el; })) return;

    // 0 → 60 минут за 6 секунд; шаги идут по очереди, последний — пар
    var DURATION = 6000;
    var STAGES = [
      { start: 0.03, end: 0.28 }, // эспрессо
      { start: 0.28, end: 0.51 }, // молоко
      { start: 0.51, end: 0.71 }, // пенка
      { start: 0.71, end: 0.90 }  // пар
    ];
    var STREAM_NAMES = ['espresso', 'milk', 'foam'];
    var ARC_RADIUS = 218;
    var ARC_LENGTH = 2 * Math.PI * ARC_RADIUS; // 1369.73
    var CENTER_X = 260;
    var CENTER_Y = 400;

    var elapsed = 0;       // накопленное время анимации, мс
    var progress = 0;      // 0..1
    var rafId = null;
    var lastTime = 0;
    var live = false;      // герой на экране и вкладка открыта
    var visible = false;
    var finished = false;
    var lastActive = null;
    var lastMinutes = -1;
    var lastComplete = null;
    var lastPouring = null;
    var io = null;

    function clamp01(value) {
      return value < 0 ? 0 : value > 1 ? 1 : value;
    }

    function easeInOut(t) {
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    }

    function stageFill(index, p) {
      var stage = STAGES[index];
      return easeInOut(clamp01((p - stage.start) / (stage.end - stage.start)));
    }

    function render(p) {
      // Три жидких слоя: каждый растёт вверх от своей линии поверхности
      var fills = [];
      for (var i = 0; i < 3; i++) {
        var fill = stageFill(i, p);
        fills.push(fill);
        layers[i].style.transform = 'scaleY(' + fill.toFixed(4) + ')';
      }

      // Смешивание на границах: проявляется вместе с верхним слоем
      for (var m = 0; m < blends.length; m++) {
        if (blends[m]) blends[m].style.opacity = fills[m + 1].toFixed(3);
      }

      // Пар
      var steamFill = stageFill(3, p);
      fills.push(steamFill);
      if (steam) {
        steam.style.opacity = steamFill.toFixed(3);
        steam.style.transform = 'translateY(' + ((1 - steamFill) * 14).toFixed(2) + 'px)';
      }

      // Полоски прогресса (мобильная версия)
      for (var b = 0; b < bars.length; b++) {
        bars[b].style.setProperty('--fill', (fills[b] || 0).toFixed(4));
      }

      // Часовая шкала: дуга и точка на окружности
      if (arc) arc.style.strokeDashoffset = (ARC_LENGTH * (1 - p)).toFixed(2);
      var angle = (-90 + 360 * p) * Math.PI / 180;
      var dx = CENTER_X + ARC_RADIUS * Math.cos(angle);
      var dy = CENTER_Y + ARC_RADIUS * Math.sin(angle);
      if (dot) { dot.setAttribute('cx', dx.toFixed(2)); dot.setAttribute('cy', dy.toFixed(2)); }
      if (dotGlow) { dotGlow.setAttribute('cx', dx.toFixed(2)); dotGlow.setAttribute('cy', dy.toFixed(2)); }

      // Тёплый диск за стаканом разгорается к финалу
      if (disc) {
        disc.style.opacity = (0.12 + 0.36 * p).toFixed(3);
        disc.style.transform = 'scale(' + (0.9 + 0.1 * p).toFixed(4) + ')';
      }

      // Активный слой и уже налитые слои
      var states = STAGES.map(function (stage) {
        return p >= stage.end ? 2 : p >= stage.start ? 1 : 0;
      });
      var active = -1;
      for (var s = 0; s < states.length; s++) {
        if (states[s] === 1) active = s;
      }
      if (active === -1) {
        for (var d = states.length - 1; d >= 0; d--) {
          if (states[d] === 2) { active = d; break; }
        }
      }

      if (active !== lastActive) {
        lastActive = active;
        for (var k = 0; k < items.length; k++) {
          items[k].classList.toggle('is-active', k === active);
          items[k].classList.toggle('is-poured', states[k] === 2);
        }
        if (pour) pour.classList.toggle('has-active', active >= 0);
      }

      // Струя: пока слой наливается (эспрессо, молоко или пенка)
      var pouring = '';
      if (active >= 0 && active < 3 && states[active] === 1 && p < 1) {
        pouring = STREAM_NAMES[active];
      }
      if (pouring !== lastPouring) {
        lastPouring = pouring;
        if (pouring) hero.setAttribute('data-pouring', pouring);
        else hero.removeAttribute('data-pouring');
      }

      // Минуты: 0 → 60 за шесть секунд
      var minutes = Math.round(p * 60);
      if (minutes !== lastMinutes) {
        lastMinutes = minutes;
        if (minutesEl) minutesEl.textContent = String(minutes);
      }

      // Финал: на 60 минутах появляется «Час готов»
      var complete = p >= 1;
      if (complete !== lastComplete) {
        lastComplete = complete;
        hero.classList.toggle('is-complete', complete);
        if (hintText) {
          hintText.textContent = complete ? 'Готово — можно пить' : 'Листайте вниз — нальём кофе';
        }
      }
    }

    function pause() {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = null;
      lastTime = 0;
    }

    function frame(now) {
      rafId = null;
      if (!live || finished) return;
      if (!lastTime) lastTime = now;
      var dt = Math.min(64, Math.max(0, now - lastTime));
      lastTime = now;
      elapsed += dt;
      progress = clamp01(elapsed / DURATION);
      render(progress);
      if (progress >= 1) {
        finished = true;
        pause();
        return;
      }
      rafId = window.requestAnimationFrame(frame);
    }

    function startLoop() {
      if (rafId !== null || finished || !live) return;
      lastTime = 0;
      rafId = window.requestAnimationFrame(frame);
    }

    // Движение идёт только пока герой на экране и вкладка открыта
    function refreshLive() {
      var onScreen = visible && !document.hidden;
      hero.classList.toggle('is-live', onScreen);
      live = onScreen && !finished;
      if (live) startLoop();
      else pause();
    }

    // Первый кадр — пустой стакан и 0 минут, затем запуск, когда герой виден
    render(0);

    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (entries) {
        visible = !!(entries[0] && entries[0].isIntersecting);
        refreshLive();
      }, { threshold: 0.15 });
      io.observe(hero);
    } else {
      visible = true;
      refreshLive();
    }

    document.addEventListener('visibilitychange', refreshLive);

    // Если пользователь включил reduced motion уже после загрузки —
    // останавливаем таймер и показываем готовый стакан без движения.
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      var onChange = function (event) {
        if (!event.matches) return;
        if (io) io.disconnect();
        document.removeEventListener('visibilitychange', refreshLive);
        finished = true;
        live = false;
        pause();
        progress = 1;
        elapsed = DURATION;
        render(1);
        hero.classList.add('is-complete');
        hero.removeAttribute('data-pouring');
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  /* ------------------------------------------------------------------------
     Раф «Медовый час»: ложка мешает по кругу, спираль и крошка кружатся
     вместе с ней. Анимация идёт только пока блок виден на экране;
     при наведении мышью или касании ложка мешает быстрее.
     ------------------------------------------------------------------------ */
  function initRaf() {
    var art = document.querySelector('.hit__art');
    if (!art) return;

    // Без motion-режима (reduced motion) остаётся статичная иллюстрация
    if (!root.classList.contains('motion') || reduceMotion) return;

    var svg = art.querySelector('.raf');
    if (!svg) return;

    var spoon = svg.querySelector('[data-raf-spoon]');
    var swirl = svg.querySelector('[data-raf-swirl]');
    var bitEls = Array.prototype.slice.call(svg.querySelectorAll('[data-raf-bit]'));
    if (!spoon || !swirl) return;

    var CX = 240;
    var CY = 266;
    var KY = 52 / 148;           // сплюснутость поверхности по вертикали
    var SPOON_RX = 74;
    var SPOON_RY = SPOON_RX * KY;
    var SPOON_TILT = -0.17;      // ручка чуть приподнята над кромкой
    var THETA0 = -0.65;          // стартовое положение ложки (справа сверху)
    var SWIRL0 = 18;             // стартовый поворот спирали, градусы
    var BASE_SPEED = 1.5;        // рад/с — спокойное помешивание
    var BOOST_SPEED = 3.9;       // рад/с — при наведении или касании
    var DEG = 180 / Math.PI;

    var bits = [];
    for (var i = 0; i < bitEls.length; i++) {
      var el = bitEls[i];
      bits.push({
        el: el,
        rx: parseFloat(el.getAttribute('data-rx')) || 60,
        phase: parseFloat(el.getAttribute('data-phase')) || 0,
        rate: parseFloat(el.getAttribute('data-rate')) || 1,
        rot: parseFloat(el.getAttribute('data-rot')) || 0,
        scale: parseFloat(el.getAttribute('data-scale')) || 1,
        spin: parseFloat(el.getAttribute('data-spin')) || 0,
        kind: el.getAttribute('data-kind') || 'crumb'
      });
    }

    var theta = THETA0;
    var velocity = BASE_SPEED;
    var hovering = false;
    var pressing = false;
    var visible = false;
    var reducedNow = false;
    var rafId = null;
    var lastTime = 0;
    var io = null;

    function render() {
      // Ложка: чаша идёт по эллипсу внутри чашки, ручка смотрит наружу
      var cos = Math.cos(theta);
      var sin = Math.sin(theta);
      var sx = CX + SPOON_RX * cos;
      var sy = CY + SPOON_RY * sin;
      var rot = Math.atan2(SPOON_RY * sin, SPOON_RX * cos) + SPOON_TILT;
      spoon.setAttribute('transform',
        'translate(' + sx.toFixed(2) + ' ' + sy.toFixed(2) + ') rotate(' + (rot * DEG).toFixed(2) + ')');

      // Спираль на поверхности кружится вместе с ложкой
      swirl.setAttribute('transform', 'rotate(' + (SWIRL0 + (theta - THETA0) * DEG).toFixed(2) + ')');

      // Крошка и корица кружатся вслед за ложкой по своим орбитам
      for (var j = 0; j < bits.length; j++) {
        var b = bits[j];
        var a = b.phase + (theta - THETA0) * b.rate;
        var x = CX + b.rx * Math.cos(a);
        var y = CY + b.rx * KY * Math.sin(a);
        if (b.kind === 'speck') {
          b.el.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')');
        } else {
          var r = b.rot + (theta - THETA0) * b.spin;
          b.el.setAttribute('transform',
            'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') rotate(' + r.toFixed(2) + ') scale(' + b.scale + ')');
        }
      }
    }

    function isLive() {
      return visible && !document.hidden && !reducedNow;
    }

    function stop() {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = null;
      lastTime = 0;
    }

    function start() {
      if (rafId !== null || !isLive()) return;
      lastTime = 0;
      rafId = window.requestAnimationFrame(frame);
    }

    function frame(now) {
      rafId = null;
      if (!isLive()) return;
      if (!lastTime) lastTime = now;
      var dt = Math.min(64, Math.max(0, now - lastTime));
      lastTime = now;

      // Плавный разгон и торможение, без рывков
      var target = (hovering || pressing) ? BOOST_SPEED : BASE_SPEED;
      var k = 1 - Math.exp(-dt / 180);
      velocity += (target - velocity) * k;
      theta += velocity * (dt / 1000);
      render();
      rafId = window.requestAnimationFrame(frame);
    }

    function refreshLive() {
      var on = isLive();
      art.classList.toggle('is-live', on);
      if (on) {
        start();
      } else {
        stop();
        velocity = BASE_SPEED;
      }
    }

    // Наведение мышью или пера ускоряет помешивание
    art.addEventListener('pointerenter', function (event) {
      if (event.pointerType === 'touch') return;
      hovering = true;
    });

    art.addEventListener('pointerleave', function () {
      hovering = false;
      pressing = false;
    });

    // Касание (и нажатие мышью) тоже ускоряет, пока палец на кружке
    art.addEventListener('pointerdown', function () {
      pressing = true;
    });

    art.addEventListener('pointerup', function () {
      pressing = false;
    });

    art.addEventListener('pointercancel', function () {
      pressing = false;
    });

    window.addEventListener('blur', function () {
      hovering = false;
      pressing = false;
    });

    render();

    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (entries) {
        visible = !!(entries[0] && entries[0].isIntersecting);
        refreshLive();
      }, { threshold: 0.12 });
      io.observe(art);
    } else {
      visible = true;
      refreshLive();
    }

    document.addEventListener('visibilitychange', refreshLive);

    // Если «уменьшить движение» включили уже после загрузки —
    // останавливаем ложку и возвращаем статичную иллюстрацию.
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      var onReduce = function (event) {
        if (!event.matches) return;
        reducedNow = true;
        hovering = false;
        pressing = false;
        if (io) io.disconnect();
        document.removeEventListener('visibilitychange', refreshLive);
        stop();
        theta = THETA0;
        velocity = BASE_SPEED;
        render();
        art.classList.remove('is-live');
      };
      if (mq.addEventListener) mq.addEventListener('change', onReduce);
      else if (mq.addListener) mq.addListener(onReduce);
    }
  }

  /* ------------------------------------------------------------------------
     Шапка: прогресс прокрутки, фон после старта, кнопка «Наверх»
     ------------------------------------------------------------------------ */
  function initScrollUI() {
    var header = document.getElementById('site-header');
    var bar = document.querySelector('[data-scroll-progress]');
    var toTop = document.querySelector('[data-to-top]');
    var ticking = false;

    function update() {
      ticking = false;
      var doc = document.documentElement;
      var max = Math.max(1, doc.scrollHeight - window.innerHeight);
      var y = window.scrollY || window.pageYOffset || 0;
      var p = Math.min(1, Math.max(0, y / max));

      if (bar) bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      if (header) header.classList.toggle('is-scrolled', y > 28);

      if (toTop) {
        var show = y > Math.max(520, window.innerHeight * 0.9);
        toTop.classList.toggle('is-visible', show);
      }
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    if (toTop) {
      toTop.addEventListener('click', function () {
        var smooth = root.classList.contains('motion') && !reduceMotion;
        window.scrollTo({ top: 0, left: 0, behavior: smooth ? 'smooth' : 'auto' });
        var logo = document.querySelector('.logo');
        if (logo) logo.focus({ preventScroll: true });
      });
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    window.addEventListener('load', requestUpdate);
    window.addEventListener('pageshow', requestUpdate);
    update();
  }

  /* ------------------------------------------------------------------------
     Появление блоков при прокрутке (только если анимации разрешены)
     ------------------------------------------------------------------------ */
  function initReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!items.length) return;

    if (!root.classList.contains('motion') || reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });

    items.forEach(function (el) { io.observe(el); });
  }

  /* ------------------------------------------------------------------------
     Меню: переключатель категорий (вкладки с клавиатурной навигацией)
     ------------------------------------------------------------------------ */
  function initMenuTabs() {
    var tablist = document.querySelector('.menu-tabs');
    if (!tablist) return;

    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    var panels = tabs.map(function (tab) {
      return document.getElementById(tab.getAttribute('aria-controls'));
    });

    function activate(index, moveFocus) {
      tabs.forEach(function (tab, i) {
        var selected = i === index;
        tab.classList.toggle('is-active', selected);
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        tab.tabIndex = selected ? 0 : -1;
        if (panels[i]) {
          panels[i].hidden = !selected;
          panels[i].classList.toggle('is-active', selected);
        }
      });
      if (moveFocus && tabs[index]) tabs[index].focus();
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activate(i, false); });
      tab.addEventListener('keydown', function (event) {
        var next = null;
        if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        if (next !== null) {
          event.preventDefault();
          activate(next, true);
        }
      });
    });

    var initial = -1;
    tabs.forEach(function (tab, i) {
      if (tab.getAttribute('aria-selected') === 'true' && initial < 0) initial = i;
    });
    activate(initial < 0 ? 0 : initial, false);
  }

  /* ------------------------------------------------------------------------
     Конструктор напитка: пересчёт цены, названия и слоёв в стакане
     ------------------------------------------------------------------------ */
  function initBuilder() {
    var form = document.getElementById('builder-form');
    var section = document.getElementById('builder');
    if (!form || !section) return;

    var bases = {
      cappuccino: { label: 'Капучино', price: 240, color: '#8A5330', desc: 'Плотная молочная пенка и мягкий эспрессо. Классика, которую мы варим внимательно: от температуры молока здесь зависит почти всё.' },
      latte: { label: 'Латте', price: 260, color: '#B57F4F', desc: 'Много молока и тонкий слой пенки. Самый мягкий вариант из кофейных — хорошо, когда хочется тепла без резкой горчинки.' },
      raf: { label: 'Раф', price: 300, color: '#C99B6B', desc: 'Сливки вместо молока, густая бархатистая текстура и сливочный вкус. С сиропом или без — решать вам.' },
      americano: { label: 'Американо', price: 190, color: '#4A2718', desc: 'Эспрессо с горячей водой: прозрачный вкус, долгое послевкусие и никакой лишней тяжести. Молоко делает его мягче.' },
      matcha: { label: 'Матча', price: 270, color: '#8FA85A', desc: 'Японская матча с молоком. Травянисто, сливочно и бодро — кофеина хватает, а дрожи в руках нет.' },
      cacao: { label: 'Какао', price: 220, color: '#5A3122', desc: 'Настоящий какао на молоке, густой и тёмный. Без кофе, зато с ощущением, что вас укутали пледом.' }
    };
    var volumes = { '250': 0, '350': 50, '450': 90 };
    var milks = {
      regular: { label: 'обычное молоко', on: '', price: 0, color: '#F7EFE2' },
      baked: { label: 'топлёное молоко', on: ' на топлёном молоке', price: 30, color: '#F0D6AC' },
      oat: { label: 'овсяное молоко', on: ' на овсяном молоке', price: 40, color: '#E6D0A9' },
      almond: { label: 'миндальное молоко', on: ' на миндальном молоке', price: 50, color: '#EEE2CE' },
      lactose: { label: 'безлактозное молоко', on: ' на безлактозном молоке', price: 30, color: '#F5EDE0' }
    };
    var syrups = {
      none: { label: 'без сиропа', with: '', price: 0 },
      vanilla: { label: 'сироп «Ваниль»', with: ' с ванилью', price: 40 },
      caramel: { label: 'сироп «Солёная карамель»', with: ' с солёной карамелью', price: 40 },
      hazelnut: { label: 'сироп «Лесной орех»', with: ' с лесным орехом', price: 40 },
      lavender: { label: 'сироп «Лаванда»', with: ' с лавандой', price: 40 }
    };

    var nameEl = section.querySelector('[data-builder-name]');
    var recipeEl = section.querySelector('[data-builder-recipe]');
    var descEl = section.querySelector('[data-builder-desc]');
    var priceEl = section.querySelector('[data-builder-price]');
    var liveEl = section.querySelector('[data-builder-live]');
    var baseRect = section.querySelector('[data-layer="base"]');
    var milkRect = section.querySelector('[data-layer="milk"]');
    var foamRect = section.querySelector('[data-layer="foam"]');
    var surface = section.querySelector('[data-layer="surface"]');

    function radioValue(name) {
      var checked = form.querySelector('input[name="' + name + '"]:checked');
      return checked ? checked.value : '';
    }

    function check(name, value) {
      var input = form.querySelector('input[name="' + name + '"][value="' + value + '"]');
      if (input) input.checked = true;
    }

    function formatPrice(value) {
      return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0') + '\u00A0₽';
    }

    function setLayer(rect, y, height) {
      if (!rect) return;
      rect.setAttribute('y', y.toFixed(1));
      rect.setAttribute('height', Math.max(0, height).toFixed(1));
    }

    var lastLive = '';

    function update(announce) {
      var baseKey = radioValue('base');
      var volKey = radioValue('volume');
      var milkKey = radioValue('milk');
      var syrupKey = radioValue('syrup');
      var base = bases[baseKey] || bases.cappuccino;
      var milk = milks[milkKey] || milks.regular;
      var syrup = syrups[syrupKey] || syrups.none;
      var vol = parseInt(volKey, 10) || 350;
      var total = base.price + (volumes[String(vol)] || 0) + milk.price + syrup.price;

      var fullName = base.label + milk.on + syrup.with;

      if (nameEl) nameEl.textContent = fullName;
      if (recipeEl) recipeEl.textContent = base.label + ' · ' + vol + ' мл · ' + milk.label + ' · ' + syrup.label;
      if (descEl) descEl.textContent = base.desc;
      if (priceEl) priceEl.innerHTML = formatPrice(total);

      // Стакан: высота жидкости зависит от объёма, цвет — от основы и молока
      var bottom = 412;
      var fillH = 190 + ((vol - 250) / 200) * 130;
      var foamH = Math.max(16, fillH * 0.11);
      var milkH = fillH * 0.42;
      var baseH = fillH - foamH - milkH;
      var foamY = bottom - fillH;

      if (baseRect) {
        baseRect.setAttribute('fill', base.color);
        setLayer(baseRect, foamY + foamH + milkH, baseH);
      }
      if (milkRect) {
        milkRect.setAttribute('fill', milk.color);
        setLayer(milkRect, foamY + foamH, milkH);
      }
      if (foamRect) {
        setLayer(foamRect, foamY, foamH);
      }
      if (surface) {
        surface.setAttribute('cy', (foamY + 2).toFixed(1));
        surface.setAttribute('rx', (110 - (foamY - 70) * 0.0517 - 8).toFixed(1));
      }

      if (announce && liveEl) {
        var live = fullName + ', ' + vol + ' мл, ' + total + ' рублей';
        if (live !== lastLive) {
          liveEl.textContent = live;
          lastLive = live;
        }
      }
    }

    form.addEventListener('change', function () { update(true); });

    var randomBtn = section.querySelector('[data-builder-random]');
    if (randomBtn) {
      randomBtn.addEventListener('click', function () {
        var baseKeys = Object.keys(bases);
        var volKeys = Object.keys(volumes);
        var milkKeys = Object.keys(milks);
        var syrupKeys = Object.keys(syrups);
        var next = {
          base: baseKeys[Math.floor(Math.random() * baseKeys.length)],
          volume: volKeys[Math.floor(Math.random() * volKeys.length)],
          milk: milkKeys[Math.floor(Math.random() * milkKeys.length)],
          syrup: syrupKeys[Math.floor(Math.random() * syrupKeys.length)]
        };
        if (next.base === radioValue('base') && next.volume === radioValue('volume') && next.milk === radioValue('milk') && next.syrup === radioValue('syrup')) {
          next.syrup = syrupKeys[(syrupKeys.indexOf(next.syrup) + 1) % syrupKeys.length];
        }
        check('base', next.base);
        check('volume', next.volume);
        check('milk', next.milk);
        check('syrup', next.syrup);
        update(true);
      });
    }

    var resetBtn = section.querySelector('[data-builder-reset]');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        check('base', 'cappuccino');
        check('volume', '350');
        check('milk', 'regular');
        check('syrup', 'none');
        update(true);
      });
    }

    update(false);
  }

  /* ------------------------------------------------------------------------
     Один день: вкладки меняют рекомендации и свет всего блока
     ------------------------------------------------------------------------ */
  function initDayTabs() {
    var section = document.getElementById('day');
    var tablist = section ? section.querySelector('.day-tabs') : null;
    if (!section || !tablist) return;

    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    var panels = tabs.map(function (tab) {
      return document.getElementById(tab.getAttribute('aria-controls'));
    });

    function activate(index, moveFocus) {
      var time = tabs[index] ? tabs[index].getAttribute('data-day') : 'morning';
      section.setAttribute('data-time', time);

      tabs.forEach(function (tab, i) {
        var selected = i === index;
        tab.classList.toggle('is-active', selected);
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        tab.tabIndex = selected ? 0 : -1;
        if (panels[i]) {
          panels[i].hidden = !selected;
          panels[i].classList.toggle('is-active', selected);
        }
      });
      if (moveFocus && tabs[index]) tabs[index].focus({ preventScroll: true });
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activate(i, false); });
      tab.addEventListener('keydown', function (event) {
        var next = null;
        if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        if (next !== null) {
          event.preventDefault();
          activate(next, true);
        }
      });
    });

    var initial = tabs.findIndex(function (tab) {
      return tab.getAttribute('aria-selected') === 'true';
    });
    activate(initial < 0 ? 0 : initial, false);
  }

  /* ------------------------------------------------------------------------
     Тест «Подбери напиток»: четыре вопроса и один результат из меню
     ------------------------------------------------------------------------ */
  function initQuiz() {
    var section = document.getElementById('quiz');
    var form = section ? section.querySelector('[data-quiz-form]') : null;
    if (!section || !form) return;

    var body = section.querySelector('[data-quiz-body]');
    var result = section.querySelector('[data-quiz-result]');
    var questions = Array.prototype.slice.call(form.querySelectorAll('[data-quiz-q]'));
    var counter = section.querySelector('[data-quiz-counter]');
    var bar = section.querySelector('[data-quiz-bar]');
    var dots = Array.prototype.slice.call(section.querySelectorAll('.quiz__dots i'));
    var backBtn = section.querySelector('[data-quiz-back]');
    var nextBtn = section.querySelector('[data-quiz-next]');
    var againBtn = section.querySelector('[data-quiz-again]');
    if (!body || !result || !questions.length || !nextBtn) return;

    // Каждый ответ добавляет баллы подходящим позициям. Напитки не выдуманы:
    // название, цена и описание соответствуют разделу «Меню».
    var drinks = {
      cappuccino: {
        name: 'Капучино', price: '240 ₽', meta: '250 мл · кофе',
        desc: 'Классика с плотной молочной пенкой. Молоко смягчает горечь, но не прячет характер кофе.',
        why: 'Подходит, когда хочется понятного кофейного вкуса и спокойной паузы без лишних экспериментов.'
      },
      latte: {
        name: 'Латте', price: '260 ₽', meta: '350 мл · кофе',
        desc: 'Много молока и тонкий слой пенки. Мягкий и сливочный, с деликатной ноткой эспрессо.',
        why: 'Хороший выбор для неспешной чашки: кофе здесь мягкий, а объёма хватает надолго. Растительное молоко тоже подойдёт.'
      },
      raf: {
        name: 'Раф «Медовый час»', price: '340 ₽', meta: '350 мл · хит недели',
        desc: 'Сливки, цветочный мёд, щепотка соли и корица. Хит этой недели — попробуйте, пока он в меню.',
        why: 'Для настроения «хочу чего-то тёплого и особенного»: сладость здесь не приторная, а специи раскрываются постепенно.'
      },
      americano: {
        name: 'Американо', price: '190 ₽', meta: '250 мл · кофе',
        desc: 'Эспрессо, разбавленный горячей водой. Лёгкий, прозрачный по вкусу, с долгим послевкусием какао.',
        why: 'Прямой путь к бодрости без молока и лишней сладости. Удобно взять с собой, если времени совсем немного.'
      },
      tonic: {
        name: 'Эспрессо-тоник', price: '290 ₽', meta: '350 мл · холодный кофе',
        desc: 'Двойной эспрессо, тоник, ломтик апельсина и много льда. Горько, кисло, шипуче — идеально в жару.',
        why: 'Самый неожиданный вариант: кофеин для бодрости, цитрус и пузырьки для яркого вкуса.'
      },
      seabuckthorn: {
        name: 'Облепиховый чай', price: '250 ₽', meta: '350 мл · чай',
        desc: 'Чёрный чай, пюре облепихи, апельсин и капля мёда. Кисло-сладкий, яркий, согревающий.',
        why: 'Если хочется согреться и попробовать что-то яркое, но не обязательно кофе. Кислинку можно смягчить мёдом.'
      },
      matcha: {
        name: 'Матча-латте', price: '290 ₽', meta: '300 мл · чай',
        desc: 'Взбитый японский порошок матчи с молоком. Травянистый, сливочный, бодрит мягче эспрессо.',
        why: 'Необычный, но не резкий вкус и мягкая бодрость. Особенно хорош на овсяном молоке.'
      },
      cacao: {
        name: 'Какао на молоке', price: '220 ₽', meta: '300 мл · без кофе',
        desc: 'Настоящий какао-порошок, сваренный на молоке, с щепоткой соли. Густое, тёмное, без приторной сладости.',
        why: 'Тёплая чашка для спокойного вечера: шоколадный вкус есть, а кофе нет — можно не торопиться и просто отдохнуть.'
      },
      blacktea: {
        name: 'Чёрный чай с чабрецом', price: '190 ₽', meta: '300 мл · чай',
        desc: 'Крепкий листовой чай с веточкой чабреца. Согревает с первого глотка, хорошо идёт с молоком.',
        why: 'Простой и понятный вариант без кофе: травяной аромат, крепкое тело и ничего лишнего.'
      }
    };

    var weights = [
      { // настроение
        a: { americano: 3, tonic: 2, matcha: 1, cappuccino: 1 },
        b: { cappuccino: 3, raf: 2, cacao: 2, latte: 1, seabuckthorn: 1, blacktea: 1 },
        c: { tonic: 3, matcha: 2, seabuckthorn: 2, latte: 1, raf: 1 }
      },
      { // молоко
        a: { raf: 3, latte: 2, cappuccino: 2, cacao: 1, matcha: 1 },
        b: { matcha: 3, latte: 2, cappuccino: 1, cacao: 1 },
        c: { americano: 3, tonic: 3, seabuckthorn: 3, blacktea: 3 }
      },
      { // сладость
        a: { raf: 3, cacao: 2, latte: 1, matcha: 1 },
        b: { americano: 2, blacktea: 2, cappuccino: 1, tonic: 1, seabuckthorn: 1, latte: 1 },
        c: { tonic: 3, matcha: 2, raf: 2, seabuckthorn: 2 }
      },
      { // время
        a: { americano: 2, cappuccino: 2, latte: 2, tonic: 1 },
        b: { raf: 2, cacao: 2, latte: 2, cappuccino: 1, matcha: 1, seabuckthorn: 1, blacktea: 1 },
        c: { raf: 2, cacao: 2, seabuckthorn: 2, blacktea: 2, latte: 1, matcha: 1 }
      }
    ];

    var step = 0;

    function answer(index) {
      var checked = questions[index].querySelector('input:checked');
      return checked ? checked.value : '';
    }

    function renderQuestion(moveFocus) {
      questions.forEach(function (question, i) {
        question.classList.toggle('is-active', i === step);
        question.hidden = i !== step;
      });

      if (counter) counter.textContent = 'Вопрос ' + (step + 1) + ' из ' + questions.length;
      if (bar) bar.style.transform = 'scaleX(' + ((step + 1) / questions.length) + ')';
      dots.forEach(function (dot, i) {
        dot.classList.toggle('is-done', i < step);
        dot.classList.toggle('is-on', i === step);
      });

      if (backBtn) backBtn.hidden = step === 0;
      nextBtn.disabled = !answer(step);
      nextBtn.textContent = step === questions.length - 1 ? 'Узнать результат' : 'Дальше';

      if (moveFocus) {
        var first = questions[step].querySelector('input');
        if (first) first.focus({ preventScroll: true });
      }
    }

    function chooseDrink() {
      var scores = {};
      Object.keys(drinks).forEach(function (key) { scores[key] = 0; });

      questions.forEach(function (question, i) {
        var selected = answer(i);
        var additions = weights[i] && weights[i][selected];
        if (!additions) return;
        Object.keys(additions).forEach(function (key) {
          scores[key] += additions[key];
        });
      });

      // Порядок Object.keys задаёт спокойный запасной вариант при равенстве.
      return Object.keys(scores).sort(function (a, b) {
        return scores[b] - scores[a];
      })[0];
    }

    function showResult() {
      var drink = drinks[chooseDrink()] || drinks.cappuccino;
      var fields = {
        '[data-result-name]': drink.name,
        '[data-result-desc]': drink.desc,
        '[data-result-why]': drink.why,
        '[data-result-meta]': drink.meta,
        '[data-result-price]': drink.price
      };
      Object.keys(fields).forEach(function (selector) {
        var element = section.querySelector(selector);
        if (element) element.textContent = fields[selector];
      });

      body.hidden = true;
      result.hidden = false;
      var title = section.querySelector('[data-result-name]');
      if (title) title.focus({ preventScroll: true });
    }

    form.addEventListener('change', function (event) {
      if (!event.target.matches('input[type="radio"]')) return;
      if (questions[step].contains(event.target)) nextBtn.disabled = false;
    });

    nextBtn.addEventListener('click', function () {
      if (!answer(step)) return;
      if (step < questions.length - 1) {
        step += 1;
        renderQuestion(true);
      } else {
        showResult();
      }
    });

    if (backBtn) {
      backBtn.addEventListener('click', function () {
        if (step === 0) return;
        step -= 1;
        renderQuestion(true);
      });
    }

    if (againBtn) {
      againBtn.addEventListener('click', function () {
        form.reset();
        step = 0;
        result.hidden = true;
        body.hidden = false;
        renderQuestion(true);
      });
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      nextBtn.click();
    });

    renderQuestion(false);
  }

  /* ------------------------------------------------------------------------
     Бронь: только локальная проверка и демонстрационная сводка.
     Нет fetch, localStorage или другой отправки/записи введённых данных.
     ------------------------------------------------------------------------ */
  function initBooking() {
    var section = document.getElementById('booking');
    var form = section ? section.querySelector('[data-booking-form]') : null;
    var success = section ? section.querySelector('[data-booking-success]') : null;
    if (!section || !form || !success) return;

    var submitBtn = form.querySelector('[data-booking-submit]');
    var againBtn = success.querySelector('[data-booking-again]');
    var comment = form.elements.namedItem('comment');
    var commentCount = form.querySelector('[data-comment-count]');
    var occasion = form.elements.namedItem('occasion');
    var occasionHint = form.querySelector('[data-occasion-hint]');
    var dateInput = form.elements.namedItem('date');

    var occasionHints = {
      table: 'Можно просто прийти вдвоём выпить кофе.',
      degustation: 'Четверг, 19:00 · 60 минут · 8 мест · 600 ₽ с человека.',
      games: 'Пятница, 19:30 · вход свободный, оплата только заказа.',
      latte: 'Суббота, 12:00 · 90 минут · 6 мест · 1200 ₽ с человека.',
      event: 'Для своей встречи подойдёт большой стол на компанию до 12 человек.',
      other: 'Опишите идею в комментарии — так заявка будет понятнее.'
    };
    var eventTimes = { degustation: '19:00', games: '19:30', latte: '12:00' };

    function pad(number) {
      return number < 10 ? '0' + number : String(number);
    }

    function isoDate(date) {
      return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
    }

    var today = new Date();
    var todayISO = isoDate(today);
    if (dateInput) dateInput.min = todayISO;

    function fieldWrap(key) {
      return form.querySelector('[data-field="' + key + '"]');
    }

    function setError(key, message) {
      var wrap = fieldWrap(key);
      var input = form.elements.namedItem(key);
      var error = form.querySelector('[data-error-for="' + key + '"]');
      if (wrap) wrap.classList.toggle('has-error', Boolean(message));
      if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (error) error.textContent = message || '';
      return !message;
    }

    function validate(key) {
      var input = form.elements.namedItem(key);
      var value = input ? String(input.value || '').trim() : '';
      var message = '';

      if (key === 'name') {
        if (!value) message = 'Напишите, как к вам обращаться.';
        else if (value.length < 2) message = 'В имени должно быть хотя бы две буквы.';
      } else if (key === 'phone') {
        var digits = value.replace(/\D/g, '');
        if (!value) message = 'Укажите телефон для демо-заявки.';
        else if (digits.length < 10 || digits.length > 15) message = 'Проверьте номер: должно быть от 10 до 15 цифр.';
      } else if (key === 'date') {
        if (!value) message = 'Выберите день визита.';
        else if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) message = 'Выберите дату в календаре.';
        else if (value < todayISO) message = 'Эта дата уже прошла — выберите сегодня или позже.';
      } else if (key === 'time') {
        if (!value) message = 'Выберите время.';
        else if (dateInput && dateInput.value && value === '08:00') {
          var selectedDay = new Date(dateInput.value + 'T12:00:00').getDay();
          if (selectedDay === 0 || selectedDay === 6) message = 'В выходные открываемся в 09:00.';
        }
      } else if (key === 'guests') {
        if (!value) message = 'Укажите, сколько вас будет.';
      }

      return setError(key, message);
    }

    function updateComment() {
      if (commentCount && comment) commentCount.textContent = comment.value.length + ' / 300';
    }

    function updateOccasion() {
      if (occasionHint && occasion) {
        occasionHint.textContent = occasionHints[occasion.value] || occasionHints.table;
      }
    }

    ['name', 'phone', 'date', 'time', 'guests'].forEach(function (key) {
      var input = form.elements.namedItem(key);
      if (!input) return;
      var eventName = input.tagName === 'SELECT' || input.type === 'date' ? 'change' : 'input';
      input.addEventListener(eventName, function () {
        if (fieldWrap(key) && fieldWrap(key).classList.contains('has-error')) validate(key);
        if (key === 'date') {
          var timeWrap = fieldWrap('time');
          if (timeWrap && timeWrap.classList.contains('has-error')) validate('time');
        }
      });
      input.addEventListener('blur', function () {
        if (String(input.value || '').trim()) validate(key);
      });
    });

    if (comment) comment.addEventListener('input', updateComment);
    if (occasion) occasion.addEventListener('change', updateOccasion);

    function showForm(reset) {
      if (reset) {
        form.reset();
        ['name', 'phone', 'date', 'time', 'guests'].forEach(function (key) { setError(key, ''); });
        updateComment();
        updateOccasion();
      }
      success.hidden = true;
      form.hidden = false;
    }

    function showSuccess() {
      var name = String(form.elements.namedItem('name').value || '').trim();
      var phone = String(form.elements.namedItem('phone').value || '').trim();
      var guestsSelect = form.elements.namedItem('guests');
      var time = form.elements.namedItem('time').value;
      var dateValue = form.elements.namedItem('date').value;
      var date = new Date(dateValue + 'T12:00:00');
      var formattedDate = new Intl.DateTimeFormat('ru-RU', {
        weekday: 'short', day: 'numeric', month: 'long', year: 'numeric'
      }).format(date);

      var values = {
        '[data-success-name]': name,
        '[data-success-phone]': phone,
        '[data-success-occasion]': occasion.options[occasion.selectedIndex].text,
        '[data-success-date]': formattedDate,
        '[data-success-time]': time,
        '[data-success-guests]': guestsSelect.options[guestsSelect.selectedIndex].text
      };
      Object.keys(values).forEach(function (selector) {
        var element = success.querySelector(selector);
        if (element) element.textContent = values[selector];
      });

      var commentRow = success.querySelector('[data-success-comment-row]');
      var commentOutput = success.querySelector('[data-success-comment]');
      var hasComment = comment && comment.value.trim();
      if (commentRow) commentRow.hidden = !hasComment;
      if (commentOutput) commentOutput.textContent = hasComment ? comment.value.trim() : '';

      form.hidden = true;
      success.hidden = false;
      var title = success.querySelector('[data-booking-success-title]');
      if (title) title.focus({ preventScroll: true });
      success.scrollIntoView({
        behavior: root.classList.contains('motion') && !reduceMotion ? 'smooth' : 'auto',
        block: 'center'
      });
    }

    function handleSubmit() {
      var keys = ['name', 'phone', 'date', 'time', 'guests'];
      var firstInvalid = null;
      keys.forEach(function (key) {
        if (!validate(key) && !firstInvalid) firstInvalid = form.elements.namedItem(key);
      });
      if (firstInvalid) {
        firstInvalid.focus({ preventScroll: true });
        firstInvalid.scrollIntoView({
          behavior: root.classList.contains('motion') && !reduceMotion ? 'smooth' : 'auto',
          block: 'center'
        });
        return;
      }
      showSuccess();
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      handleSubmit();
    });
    if (submitBtn) submitBtn.addEventListener('click', handleSubmit);

    if (againBtn) {
      againBtn.addEventListener('click', function () {
        showForm(true);
        var nameInput = form.elements.namedItem('name');
        if (nameInput) nameInput.focus({ preventScroll: true });
        form.scrollIntoView({
          behavior: root.classList.contains('motion') && !reduceMotion ? 'smooth' : 'auto',
          block: 'center'
        });
      });
    }

    // Карточки мероприятий выбирают соответствующий повод в форме.
    document.querySelectorAll('[data-event]').forEach(function (link) {
      link.addEventListener('click', function () {
        var value = link.getAttribute('data-event');
        if (!occasion || !occasionHints[value]) return;
        if (form.hidden) showForm(false);
        occasion.value = value;
        if (eventTimes[value]) {
          form.elements.namedItem('time').value = eventTimes[value];
          setError('time', '');
        }
        updateOccasion();
      });
    });

    updateComment();
    updateOccasion();
  }

  function init() {
    initMobileMenu();
    initHero();
    initRaf();
    initScrollUI();
    initReveal();
    initMenuTabs();
    initBuilder();
    initDayTabs();
    initQuiz();
    initBooking();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
