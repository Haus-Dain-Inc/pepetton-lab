/*
 * PEPETTON 상품 상세 3단 보조 스크립트
 * 하는 일: 아코디언 채우기, 색상 옵션 줄 표시(색 점), 색상별 상품의 색 미리 고르기.
 * 옵션 칩 만들기·담기 잠금·옵션 선택 실행은 스킨의 메인 스크립트가 한다. 여기서는 옵션 선택상자를 직접 바꾸지 않는다.
 * (예외: 색상별 상품의 색 미리 고르기. 이때도 native change 이벤트 한 번만 보낸다. jQuery trigger 를 겹치면
 *  카페24가 같은 옵션을 두 번 처리해 "이미 선택된 옵션" 경고가 뜬다)
 */
(function () {
  'use strict';

  /* ---------- 0. 색 점 색상표 보강 (메인 스크립트가 그리기 전에 같은 객체에 더한다) ---------- */
  var EXTRA_SW = {
    'Red': '#D7332A', 'RED': '#D7332A', 'GREEN': '#1E6B45', 'BLUE': '#3C6FD1', 'Yellow': '#F2B52B', 'YELLOW': '#F2B52B',
    '옐로우 그린': '#C9D76A', 'Yellow Green': '#C9D76A', '네이비': '#2B3A67', 'Navy': '#2B3A67', '그레이': '#B9B7B2', 'Gray': '#B9B7B2',
    '브라운': '#7A4F32', '베이지': '#E6D6BC', 'Beige': '#E6D6BC', '퍼플': '#C9B6E4', '민트': '#A8DCCB', '오렌지': '#F08A3C', 'Orange': '#F08A3C',
    '아이보리': '#F4EEDF', 'Ivory': '#F4EEDF', '크림': '#F3E9CF', '카키': '#6B6B3A', 'Khaki': '#6B6B3A', '라이트블루': '#A9C4E8', '라이트핑크': '#F3C9D4'
  };
  function swatchMap() {
    var CFG = window.PEPETTON = window.PEPETTON || {};
    var SW = CFG.SWATCH = CFG.SWATCH || {};
    Object.keys(EXTRA_SW).forEach(function (k) { if (!SW[k]) SW[k] = EXTRA_SW[k]; });
    // pp-products.js 가 색 hex 를 주면 그것을 우선한다. 형태를 몰라도 {c|color, hex} 쌍을 모두 찾아 넣는다.
    [window.PP_PRODUCTS, window.PP_GROUPS].forEach(function (src) {
      if (!src || typeof src !== 'object') return;
      (function walk(o, depth) {
        if (!o || typeof o !== 'object' || depth > 4) return;
        var name = o.c || o.color || o.name, hex = o.hex || o.h;
        if (typeof name === 'string' && typeof hex === 'string' && /^#?[0-9a-f]{3,8}$/i.test(hex)) SW[name] = hex.charAt(0) === '#' ? hex : '#' + hex;
        Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') walk(o[k], depth + 1); });
      })(src, 0);
    });
    return SW;
  }
  swatchMap();

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var COLOR_RE = /색상|컬러|색깔|color|colour/i;

  /* ---------- 1. 아코디언: 아래 구매 안내(#prdInfo)의 배송·교환 내용을 옮겨 온다 ---------- */
  function setupAccordion(root) {
    var info = $('#prdInfo');
    if (info) {
      var dlv = $('ul.delivery', info), dTarget = $('#ppAccDelivery');
      if (dlv && dTarget && dlv.textContent.replace(/\s|배송 (방법|지역|비용|기간|안내)\s*:/g, '').length > 5) { dTarget.innerHTML = ''; dTarget.appendChild(dlv); }
      var ret = info.querySelectorAll('details')[1], rTarget = $('#ppAccReturn');
      var rBody = ret ? $('div', ret) : null;
      if (rBody && rTarget && rBody.textContent.trim().length > 10) { rTarget.innerHTML = ''; rTarget.appendChild(rBody); }
      $$('details', info).forEach(function (d) { if (!$('ul,div', d) || !d.textContent.replace(/DELIVERY|RETURNS|PAYMENT/g, '').trim()) d.hidden = true; });
    }
    var mat = $('[data-acc="material"] .pp-acc-body', root);
    if (mat) {
      var desc = $$('p', mat).filter(function (p) { return !p.classList.contains('pp-acc-fallback') && !p.classList.contains('pp-origin') && !p.classList.contains('displaynone') && p.textContent.trim(); });
      var fb = $('.pp-acc-fallback', mat); if (fb) fb.hidden = desc.length > 0;
      var org = $('.pp-origin', mat); if (org && !org.textContent.replace('원산지 :', '').trim()) org.hidden = true;
    }
    $$('.pp-acc-link', root).forEach(function (a) {
      a.addEventListener('click', function (e) { var t = $('#prdDetail'); if (!t) return; e.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    });
  }

  /* ---------- 2. 색상 옵션 줄 표시 ---------- */
  function optionRows(root) { return $$('.pp-options tr', root).filter(function (tr) { return $('select', tr); }); }
  function rowLabel(tr) { var th = $('th', tr); return th ? th.textContent.trim() : ''; }
  function markColorRows(root) {
    optionRows(root).forEach(function (tr) { tr.classList.toggle('pp-opt-color', COLOR_RE.test(rowLabel(tr))); tr.classList.add('pp-opt-row'); });
  }
  // 색 점 아래 이름에서 '[품절]'·'(+금액)' 글자를 걷어 낸다(품절은 취소선·흐림으로 보인다). 메인 스크립트가 칩을 다시 그리면 다시 맞춘다.
  function tidyColorLabels(root) {
    $$('tr.pp-opt-color .chip', root).forEach(function (b) {
      Array.prototype.forEach.call(b.childNodes, function (n) {
        if (n.nodeType !== 3) return;
        var t = n.nodeValue, c = t.replace(/\s*\[품절\]\s*/g, '').replace(/\s*·\s*품절\s*/g, '').replace(/\s*\([+-]?[\d,]+원\)\s*$/, '');
        if (c !== t) { if (!b.title) b.title = t.trim(); n.nodeValue = c; }
      });
      if (b.disabled) b.setAttribute('aria-label', (b.textContent.trim() || '') + ' 품절');
    });
  }
  function watchColorRows(root) {
    if (!window.MutationObserver) return;
    $$('tr.pp-opt-color td', root).forEach(function (td) {
      if (td.getAttribute('data-pp-watch')) return; td.setAttribute('data-pp-watch', '1');
      var busy = false;
      new MutationObserver(function () { if (busy) return; busy = true; setTimeout(function () { tidyColorLabels(root); busy = false; }, 0); })
        .observe(td, { childList: true, subtree: true, characterData: true });
    });
    tidyColorLabels(root);
  }

  /* ---------- 3. 색상별 상품: 그 색을 미리 고른다 (다른 옵션이 남아 있는 상품만) ---------- */
  var KO_EN = { '레드': 'red', '그린': 'green', '블루': 'blue', '옐로우': 'yellow', '핑크': 'pink', '화이트': 'white', '블랙': 'black', '옐로우그린': 'yellowgreen', '네이비': 'navy', '브라운': 'brown', '그레이': 'gray' };
  function norm(s) {
    s = String(s || '').replace(/\[품절\]|\(.*?원\)/g, '').trim();
    var k = s.replace(/\s+/g, ''); if (KO_EN[k]) return KO_EN[k];
    return k.toLowerCase();
  }
  function productNo() {
    var m = location.search.match(/product_no=(\d+)/); if (m) return m[1];
    m = location.pathname.match(/\/product\/[^/]+\/(\d+)\//); if (m) return m[1];
    var s = $('select[option_product_no]'); return s ? s.getAttribute('option_product_no') : '';
  }
  function presetColor(root) {
    var P = window.PP_PRODUCTS; if (!P) return;
    var no = productNo(), e = P[no] || P[Number(no)]; if (!e) return;
    var want = e.c || e.color; if (!want) return;
    var rows = optionRows(root); if (rows.length < 2) return; // 색상만 있는 상품은 바로 줄이 생기므로 미리 고르지 않는다
    var row = rows.filter(function (tr) { return tr.classList.contains('pp-opt-color'); })[0]; if (!row || row === rows[rows.length - 1]) return;
    var sel = $('select', row); if (!sel || (sel.value && sel.value !== '*' && sel.value !== '**')) return;
    var opt = Array.prototype.filter.call(sel.options, function (o) { return o.value && o.value !== '*' && o.value !== '**' && !o.disabled && norm(o.text) === norm(want); })[0];
    if (!opt) return;
    sel.value = opt.value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    root.setAttribute('data-preset-color', want);
  }

  function init() {
    var root = $('#ppDetail.pp-dx'); if (!root) return;
    swatchMap();
    setupAccordion(root);
    markColorRows(root);
    watchColorRows(root);
    // 메인 스크립트가 칩을 그린 뒤(800ms·2000ms 재그림) 한 번 더 표시를 맞춘다
    setTimeout(function () { markColorRows(root); watchColorRows(root); }, 900);
    setTimeout(function () { watchColorRows(root); }, 2100);
    setTimeout(function () { presetColor(root); }, 1200);
    root.classList.add('pp-dx-ready');
    // 점검용: 콘솔에서 PP_DETAIL.preset() 으로 색 미리 고르기를 다시 실행할 수 있다
    window.PP_DETAIL = { preset: function () { presetColor(root); }, tidy: function () { markColorRows(root); watchColorRows(root); } };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
