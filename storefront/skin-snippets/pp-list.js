/* PEPETTON 상품 목록 카드 동작
   - 상품 목록 템플릿의 li.pp-card 를 채운다: 라인 이름, 상품명 정리, 색상 점, 소재 한 줄, 호버 착용컷
   - 데이터: pp-products.js 의 window.PP_PRODUCTS[product_no], window.PP_GROUPS[group] (없거나 비어 있어도 동작)
     PP_PRODUCTS[no] = { group, color|colorName, hex, hover, material|category }
     PP_GROUPS[g]   = { colors:[ { no|product_no, name|color, hex } ], material|category }
   - 스킨의 메인 스크립트가 같은 카드에 data-line·가격·img.back 정리를 하므로 그 뒤에도 한 번 더 돈다(여러 번 돌아도 결과 같음). */
(function () {
  'use strict';
  var LINE_TEXT = { bau: 'BAU', muwol: 'MUWOL' };
  var HEX = {
    red: '#C8282D', '레드': '#C8282D', green: '#1E7A4A', '그린': '#1E7A4A', blue: '#2F5FB3', '블루': '#2F5FB3',
    yellow: '#F2B705', '옐로우': '#F2B705', pink: '#E79BB0', '핑크': '#E79BB0', black: '#151515', '블랙': '#151515',
    white: '#FFFFFF', '화이트': '#FFFFFF', navy: '#1F2A44', '네이비': '#1F2A44', brown: '#7A4A2A', '브라운': '#7A4A2A',
    gray: '#9A9690', grey: '#9A9690', '그레이': '#9A9690', purple: '#A58CC8', '퍼플': '#A58CC8'
  };
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function products() { return window.PP_PRODUCTS || {}; }
  function groups() { return window.PP_GROUPS || {}; }
  function lineOf(li, name) {
    var l = li.getAttribute('data-line');
    if (l && LINE_TEXT[l]) return l;
    if (/바우|\bBAU\b/i.test(name)) return 'bau';
    if (/무월|MUWOL|MUWØL/i.test(name)) return 'muwol';
    return '';
  }
  function cleanName(n) {
    return n.replace(/^\s*페페통\s*/, '').replace(/^(바우|무월)\s*(시리즈)?\s*/, '').trim() || n;
  }
  function hexOf(c) {
    if (!c) return '#ccc';
    if (c.hex) return c.hex;
    var k = String(c.name || c.color || c.c || c.colorName || '').toLowerCase().trim();
    return HEX[k] || '#ccc';
  }
  function setupCard(li) {
    var no = li.getAttribute('data-no') || (li.id || '').replace('anchorBoxId_', '');
    var P = products()[no] || {};
    var GK = P.group || P.g; var G = (GK && groups()[GK]) || {};
    var nameEl = $('.product-name', li), titleEl = $('.pp-card-title', li);
    var full = nameEl ? nameEl.textContent.trim() : '';
    if (titleEl && !titleEl.textContent) { titleEl.textContent = cleanName(full); titleEl.setAttribute('title', full); }
    var fullName = full;
    var line = lineOf(li, fullName);
    var series = $('.pp-card-series', li);
    if (series) series.textContent = LINE_TEXT[line] || 'PEPETTON';

    /* 색상 점 */
    var dots = $('.pp-dots', li);
    var colors = (G.colors || []).filter(Boolean);
    var sig = (GK || '') + ':' + colors.length;
    if (dots && dots.getAttribute('data-done') !== sig) {
      dots.setAttribute('data-done', sig);
      dots.innerHTML = '';
      colors.forEach(function (c) {
        var cno = String(c.no || c.product_no || '');
        var label = c.name || c.color || c.c || '';
        var a = document.createElement(cno ? 'a' : 'span');
        a.className = 'pp-dot' + (cno && cno === String(no) ? ' is-current' : '');
        a.style.background = hexOf(c);
        a.setAttribute('role', 'listitem');
        a.setAttribute('title', label);
        a.setAttribute('aria-label', label);
        if (cno) a.href = '/product/detail.html?product_no=' + cno;
        dots.appendChild(a);
      });
    }

    /* 호버 착용컷: PP_PRODUCTS.hover > 템플릿의 img.back(축소이미지) > 없음 */
    var pic = $('.product-pic', li), back = $('img.back', li), front = $('img.front', li);
    /* 마우스오버 사진을 쓰지 않을 상품 번호. 템플릿 img.back(축소이미지)도 빼고 has-hover 도 끈다(폰 첫 탭도 바로 상세로). 되돌리려면 NO_HOVER 에서 번호를 지운다 */
    var NO_HOVER = { '107': 1, '108': 1, '109': 1, '110': 1 };
    if (NO_HOVER[String(no)]) {
      if (back) back.remove();
      back = null;
    } else if (P.hover) {
      /* 호버 사진은 처음 열 때 받지 않는다. 주소는 data-src 에 두고 PC 첫 마우스오버·폰 첫 탭(tap-show) 때 src 로 옮긴다 */
      if (!back) { back = document.createElement('img'); back.className = 'back'; back.alt = ''; pic && pic.appendChild(back); }
      if (back.getAttribute('src') !== P.hover && back.getAttribute('data-src') !== P.hover) { back.removeAttribute('src'); back.setAttribute('data-src', P.hover); }
      armHover(li);
    } else if (back && front && back.getAttribute('src') === front.getAttribute('src')) {
      back.remove(); back = null;
    }
    li.classList.toggle('has-hover', !!(back && (back.getAttribute('src') || back.getAttribute('data-src'))));
    setupVideo(li, no, P);
  }
  /* 호버 영상: 마우스를 올리면 한 번 재생하고 마지막 장면에서 멈춘다. 아이폰 첫 탭 재생 포함
     - PP_PRODUCTS[번호].video 가 있는 카드만. 없는 카드는 위의 사진 호버 그대로(이 함수는 아무것도 안 한다).
     - <video muted playsinline preload="none" poster>, loop 없음: 처음 열 때 영상을 받지 않고, 한 번 재생 후 마지막 장면에서 멈춘다.
     - poster: PP_PRODUCTS[번호].poster, 없으면 영상 주소의 .mp4 를 _poster.jpg 로 바꾼 주소.
     - PC(마우스): 올리면 처음부터 한 번 재생, 떠나면 멈추고 처음 장면으로. 다시 올리면 처음부터.
     - 폰(터치): 메인 스크립트의 첫 탭(카드에 tap-show)이 붙을 때 처음부터 한 번 재생, tap-show 가 빠지면 처음으로. 두 번째 탭 = 상세(그대로).
     - 재생이 실제로 시작(playing)되기 전·실패하면 영상은 투명이라 아래 hover 사진(img.back)이 보인다. */
  function loadBack(li) {
    var b = $('img.back', li), s = b && b.getAttribute('data-src');
    if (s) { b.setAttribute('src', s); b.removeAttribute('data-src'); }
  }
  function armHover(li) {
    if (li.getAttribute('data-pp-arm')) return;
    li.setAttribute('data-pp-arm', '1');
    function go() { loadBack(li); }
    li.addEventListener('mouseenter', go);
    li.addEventListener('focusin', go);
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { if (li.classList.contains('tap-show')) { go(); mo.disconnect(); } });
      mo.observe(li, { attributes: true, attributeFilter: ['class'] });
    }
  }
  var PP_VIDEO0 = {};
  (function () { var P0 = window.PP_PRODUCTS || {}; Object.keys(P0).forEach(function (k) { if (P0[k] && P0[k].video) PP_VIDEO0[k] = { video: P0[k].video, poster: P0[k].poster || '' }; }); })(); /* 다른 스크립트가 PP_PRODUCTS 를 다시 만들어도 video 를 잃지 않게 미리 적어 둔다 */
  var PP_FINE = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  function setupVideo(li, no, P) {
    var V = PP_VIDEO0[no] || {}, src = P.video || V.video;
    if (!src || li.getAttribute('data-pp-video')) return;
    var pic = $('.product-pic', li); if (!pic) return;
    li.setAttribute('data-pp-video', '1');
    var poster = P.poster || V.poster || src.replace(/\.mp4(\?.*)?$/i, '_poster.jpg');
    var v = document.createElement('video');
    v.className = 'pp-hover-video';
    v.muted = true; v.defaultMuted = true; v.setAttribute('muted', '');
    v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    v.preload = 'none'; v.setAttribute('preload', 'none');
    v.setAttribute('aria-hidden', 'true'); v.setAttribute('tabindex', '-1'); v.disablePictureInPicture = true;
    /* poster 는 처음 재생할 때 붙인다(재생 전엔 영상이 투명이라 안 보임) */
    v.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;opacity:0;z-index:4;pointer-events:none;transition:opacity .25s ease;background:transparent';
    v.setAttribute('src', src);
    pic.appendChild(v);
    var on = false;
    function show(b) { v.style.opacity = b ? '1' : '0'; }
    function start() {
      on = true;
      if (poster && !v.getAttribute('poster')) v.setAttribute('poster', poster);
      v.muted = true; v.defaultMuted = true; v.setAttribute('muted', '');
      try { if (v.currentTime) v.currentTime = 0; } catch (e) {}
      var p; try { p = v.play(); } catch (e) { on = false; show(false); return; }
      if (p && p.catch) p.catch(function () { on = false; show(false); }); /* 막히면 hover 사진 그대로 */
    }
    function stop() {
      on = false; show(false);
      try { v.pause(); if (v.currentTime) v.currentTime = 0; } catch (e) {}
    }
    v.addEventListener('playing', function () { if (on) show(true); else v.pause(); });
    v.addEventListener('error', function () { show(false); });
    /* ended: 아무것도 하지 않는다 = 마지막 장면 그대로(loop 없음, 되감지 않음) */
    if (PP_FINE) { li.addEventListener('mouseenter', start); li.addEventListener('mouseleave', stop); }
    /* 아이폰(특히 저전력 모드)은 사용자의 탭 처리 안에서 직접 부른 play()만 허용한다.
       메인 스크립트의 첫 탭 처리(document 캡처 단계)가 카드에 tap-show 를 붙인 바로 뒤, 같은 click 처리 안에서 여기서 play() 를 직접 부른다.
       첫 탭 = 보기(재생), 두 번째 탭 = 상세 이동은 메인 스크립트 그대로. */
    li.addEventListener('click', function () {
      if (!PP_FINE && li.classList.contains('tap-show') && !on) start();
    });
    if (window.MutationObserver) new MutationObserver(function () {
      var t = li.classList.contains('tap-show');
      if (t && !on) {
        if (PP_FINE) start();
        else setTimeout(function () { if (li.classList.contains('tap-show') && !on) start(); }, 0); /* 예비: 탭 처리에서 이미 시작했으면 아무것도 안 함 */
      } else if (!t && on && !PP_FINE) stop();
    }).observe(li, { attributes: true, attributeFilter: ['class'] });
  }
  function run() { $$('#grid .pp-card').forEach(setupCard); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  window.addEventListener('load', run);
  setTimeout(run, 600);
  window.PP_LIST_REFRESH = run; /* pp-products.js 를 나중에 불러오면 이걸 한 번 부르면 된다 */
})();
