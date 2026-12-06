/*
 * PEPETTON 시리즈 하위 분류 칩 - pp-subcats.js
 * 시리즈 목록 안에 하위 분류(하네스·목줄 ...)로 거를 수 있는 칩 줄을 넣는다.
 * - 카페24 관리자에서 바우(201)·무월(202) 아래에 하위 분류를 만들고, 그 번호를 아래 PP_SUBCATS 에 적는다(번호 0 = 아직 없음, 칩 안 보임).
 * - 시리즈 목록 제목 아래 '• SHOP' 자리를 칩 줄로 바꾼다: 전체(=시리즈 분류) · 하네스 · 목줄 ...  지금 보는 분류 앞에 라인 색 점.
 * - 하위 분류 화면에서도 시리즈로 보이게(배경·라인 로고·헤더·진입 모션): 이 파일이 스킨의 메인 스크립트보다 먼저 실려,
 *   지금 주소의 하위 분류 번호를 그 시리즈 번호로 잠깐 알려 준다(PEPETTON.CATE_NO). 화면이 다 그려진 뒤 메뉴 링크는 시리즈 번호로 되돌린다.
 *   그래서 레이아웃에서 반드시 설정 스크립트 바로 다음, 메인 스크립트보다 위에 둔다.
 * - JS 로 지금 화면의 상품만 거르는 방식은 쓰지 않는다(쪽 나눔이 있으면 다른 쪽 상품이 빠진다). 칩은 카페24 하위 분류 화면으로 이동한다.
 * 카페24가 사용자 JS 를 한 묶음으로 합치므로 전체를 try 로 감쌌다.
 *
 * 그 자리에서 목록 바꾸기: 하위 분류를 눌러도 새로고침 없이 상품 목록만 바꾼다(맨 위로 올라가지 않게).
 * - 같은 무리(시리즈 = 전체+하위 분류, 카테고리 = WALK·HOME·ACCESSORIES) 안의 분류 링크를 누르면 그 목록 화면 HTML 을 fetch 로 받아
 *   상품 묶음(.xans-product-normalpackage)·쪽 번호(.xans-product-normalpaging)·상품 수만 바꿔 끼우고 history.pushState 로 주소를 바꾼다.
 *   뒤로·앞으로(popstate)도 같은 방식. 화면은 그 자리(분류 줄이 화면 위로 지나갔으면 분류 줄이 헤더 바로 아래 오게).
 *   받기 실패·이상한 응답이면 원래대로 그 주소로 이동한다. 쪽 번호·정렬 링크는 새 목록 것으로 바뀌어 원래대로 카페24 화면 이동.
 *   새 카드는 메인 스크립트의 카드 정리(가격 '원'·할인 숨김·라인 표기)를 여기서 같은 규칙으로 하고, 카드 v2(PP_LIST_REFRESH)를 다시 부른다.
 * - 카테고리 화면(WALK·HOME·ACCESSORIES)에도 '• SHOP' 자리에 분류 줄(ALL · WALK · HOME · ACCESSORIES, 지금 위치에 점)을 넣고 PC 에서는 헤더 아래 붙어 있게(sticky).
 *   폰·태블릿(1024px 이하)은 헤더 둘째 줄(m-cats)이 같은 줄이라 본문 줄은 숨기고 헤더 줄에 지금 위치 표시(aria-current)만 한다.
 * - 끄기: 맨 아래 PP_INPLACE 블록을 지우면 일반 이동(누르면 화면 이동)으로 돌아간다.
 */
window.PP_SUBCATS = window.PP_SUBCATS || {
  /* 순서 = 칩 순서. 이름은 카페24 하위 분류 이름과 같게. no 는 카페24 '상품 분류 관리'의 분류 번호 */
  /* 상품 없는 분류는 만들지 않음 = 줄 없음 */
  bau: [
    { name: '하네스', no: 203 },
    { name: '목줄', no: 204 },
    { name: '기타', no: 205 },
    { name: '악세사리', no: 206 },
    { name: '홈', no: 207 }
  ],
  muwol: [
    { name: '하네스', no: 208 },
    { name: '목줄', no: 209 },
    { name: '악세사리', no: 210 }
  ]
};
(function () {
  'use strict';
  try {
    var CFG = window.PEPETTON = window.PEPETTON || {};
    var CATE = CFG.CATE_NO = CFG.CATE_NO || {};
    var SUB = window.PP_SUBCATS || {};
    var LINES = ['bau', 'muwol'];
    function curNo() {
      var m = location.search.match(/[?&]cate_no=(\d+)/) || location.pathname.match(/\/category\/(?:[^/]+\/)?(\d+)/);
      return m ? +m[1] : 0;
    }
    var cur = curNo(), line = '', parent = 0, subHere = null;
    LINES.forEach(function (k) {
      if (+CATE[k] === cur && cur) { line = k; parent = cur; }
      (SUB[k] || []).forEach(function (s) { if (+s.no && +s.no === cur) { line = k; parent = +CATE[k]; subHere = s; } });
    });
    // 하위 분류 화면이면 다른 스킨 스크립트가 시리즈로 알아보게 번호를 잠깐 바꿔 둔다
    if (subHere && parent) { CFG.CATE_NO_PARENT = CFG.CATE_NO_PARENT || {}; CFG.CATE_NO_PARENT[line] = parent; CATE[line] = cur; }

    var prefix = ''; // 링크 앞 경로 접두(기본은 비움)
    function listUrl(no) { return prefix + '/product/list.html?cate_no=' + no; }

    function afterInit() {
      if (subHere && parent) {
        CATE[line] = parent; // 되돌림
        // 메뉴·푸터의 시리즈 링크가 하위 분류로 걸렸으면 시리즈 분류로 고친다
        Array.prototype.forEach.call(document.querySelectorAll('a[href*="cate_no=' + cur + '"]'), function (a) {
          if (a.closest('.pp-subnav')) return;
          a.setAttribute('href', a.getAttribute('href').replace('cate_no=' + cur, 'cate_no=' + parent));
        });
        // 예비: 메인 스크립트가 먼저 실려 시리즈로 못 알아봤으면 배경이라도 맞춘다
        if (!document.documentElement.getAttribute('data-line')) document.documentElement.setAttribute('data-line', line);
      }
      if (!line) return;
      var subs = (SUB[line] || []).filter(function (s) { return +s.no > 0 && s.name; });
      var page = document.getElementById('linePage'); if (!page || !subs.length || document.querySelector('.pp-subnav')) return;
      var nav = document.createElement('nav'); nav.className = 'pp-subnav'; nav.setAttribute('aria-label', '분류');
      var html = '<a href="' + listUrl(parent) + '"' + (subHere ? '' : ' aria-current="page"') + '>전체</a>';
      subs.forEach(function (s) {
        html += '<a href="' + listUrl(s.no) + '"' + (subHere && +s.no === cur ? ' aria-current="page"' : '') + '>' + String(s.name).replace(/</g, '&lt;') + '</a>';
      });
      nav.innerHTML = html;
      var head = page.querySelector('#shop .sectionhead');
      if (head) { head.parentNode.insertBefore(nav, head); head.classList.add('pp-subnav-replaced'); }
      else { var cap = page.querySelector('.line-caption'); if (cap) cap.parentNode.insertBefore(nav, cap.nextSibling); }
      var on = nav.querySelector('[aria-current]'); if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, on.offsetLeft - 20);
    }
    /* ---------- 카테고리 화면 분류 줄 + 그 자리에서 목록 바꾸기 (PP_INPLACE) ---------- */
    var CATS = ['walk', 'home', 'accessories'], CAT_LABEL = { walk: 'WALK', home: 'HOME', accessories: 'ACCESSORIES' };
    var catKey = '';
    CATS.forEach(function (k) { if (cur && +CATE[k] === cur) catKey = k; });
    function group() {   /* 지금 화면과 같은 무리의 분류 번호들 */
      if (line) return [parent].concat((SUB[line] || []).map(function (s) { return +s.no; })).filter(Boolean);
      if (catKey) return CATS.map(function (k) { return +CATE[k]; }).filter(Boolean);
      return [];
    }
    function catNav() {   /* 카테고리 화면: '• SHOP' 자리에 ALL · WALK · HOME · ACCESSORIES */
      if (!catKey || document.querySelector('.pp-subnav')) return;
      var page = document.getElementById('linePage'); if (!page) return;
      var nav = document.createElement('nav'); nav.className = 'pp-subnav pp-catnav'; nav.setAttribute('aria-label', '카테고리');
      var html = '<a href="/#shop" data-pp-all="1">ALL</a>';
      CATS.forEach(function (k) { if (+CATE[k]) html += '<a href="' + listUrl(CATE[k]) + '"' + (k === catKey ? ' aria-current="page"' : '') + '>' + CAT_LABEL[k] + '</a>'; });
      nav.innerHTML = html;
      var head = page.querySelector('#shop .sectionhead');
      if (head) { head.parentNode.insertBefore(nav, head); head.classList.add('pp-subnav-replaced'); }
    }
    function noOf(href) { var m = String(href || '').match(/[?&]cate_no=(\d+)/); return m ? +m[1] : 0; }
    function isPlainList(u) {   /* /product/list.html?cate_no=N 만(쪽·정렬 붙은 링크는 원래대로 이동) */
      return /\/product\/list\.html$/.test(u.pathname) && /^\?cate_no=\d+$/.test(u.search) && u.origin === location.origin;
    }
    function markCurrent(no) {
      Array.prototype.forEach.call(document.querySelectorAll('.pp-subnav a, .top .m-cats a'), function (a) {
        var n = noOf(a.getAttribute('href'));
        if (!a.closest('.pp-subnav') && !catKey) return;   /* 헤더 줄 표시는 카테고리 화면에서만 */
        if (n && n === no) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      /* 시리즈 '전체' 링크(시리즈 번호) */
      if (line) { var all = document.querySelector('.pp-subnav a'); if (all && noOf(all.getAttribute('href')) === parent && no === parent) all.setAttribute('aria-current', 'page'); }
    }
    var LINE_WORDS = CFG.LINE_WORDS || {};
    function lineFromName(name) {
      name = String(name || '');
      for (var i = 0; i < LINES.length; i++) { var w = LINE_WORDS[LINES[i]] || []; for (var j = 0; j < w.length; j++) if (name.indexOf(w[j]) > -1) return LINES[i]; }
      return '';
    }
    function won(t) { var n = parseInt(String(t || '').replace(/[^\d]/g, ''), 10); return isNaN(n) ? '' : n.toLocaleString('ko-KR') + '원'; }
    function prepCards(box, slotHtml) {   /* 메인 스크립트의 카드 정리와 같은 규칙(가격 '원', 할인 숨김, 라인 표기, 같은 사진이면 호버 없음) */
      Array.prototype.forEach.call(box.querySelectorAll('.product'), function (li) {
        var nm = li.querySelector('.product-name'), ln = lineFromName(nm ? nm.textContent : '');
        li.setAttribute('data-line', ln || 'other');
        var slot = li.querySelector('.product-line-slot'); if (slot && ln && slotHtml[ln]) slot.innerHTML = slotHtml[ln];
        Array.prototype.forEach.call(li.querySelectorAll('.pp-price-org, .pp-price-sale, .pp-price'), function (el) { var s = el.textContent.trim(); if (/^[\d,]+$/.test(s)) el.textContent = won(s); });
        var sale = li.querySelector('.pp-price-sale'), plain = li.querySelector('.pp-price'), org = li.querySelector('.pp-price-org');
        var d = function (e) { return parseInt(String(e && e.textContent || '').replace(/[^\d]/g, ''), 10) || 0; };
        var hasSale = sale && !sale.classList.contains('displaynone') && d(sale) > 0 && (!plain || d(sale) !== d(plain));
        if (sale) sale.hidden = !hasSale; if (org) org.hidden = !hasSale; if (plain) plain.hidden = !!hasSale;
        var back = li.querySelector('img.back'), front = li.querySelector('img.front');
        if (back && front && back.getAttribute('src') === front.getAttribute('src')) back.remove();
      });
    }
    var seq = 0;
    function swapTo(url, push) {
      var my = ++seq, shop = document.getElementById('shop');
      var oldPack = shop && shop.querySelector('.xans-product-normalpackage');
      if (!oldPack || !window.fetch || !window.DOMParser) { location.href = url; return; }
      var slotHtml = {};   /* 지금 화면 카드의 라인 표기 마크업을 그대로 다시 쓴다 */
      Array.prototype.forEach.call(document.querySelectorAll('#grid .product[data-line]'), function (li) { var s = li.querySelector('.product-line-slot'); var k = li.getAttribute('data-line'); if (s && s.innerHTML && !slotHtml[k]) slotHtml[k] = s.innerHTML; });
      shop.setAttribute('aria-busy', 'true'); shop.classList.add('pp-swapping');
      fetch(url, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); }).then(function (html) {
        if (my !== seq) return;
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var np = doc.querySelector('#shop .xans-product-normalpackage'); if (!np) throw new Error('no list');
        var ng = doc.querySelector('#shop .xans-product-normalpaging'), og = shop.querySelector('.xans-product-normalpaging');
        var pack = document.importNode(np, true); oldPack.parentNode.replaceChild(pack, oldPack);
        if (og && ng) og.parentNode.replaceChild(document.importNode(ng, true), og); else if (og) og.remove(); else if (ng) pack.parentNode.insertBefore(document.importNode(ng, true), pack.nextSibling);
        var no = noOf(url), nt = doc.getElementById('ppTotalCount'), tc = document.getElementById('ppTotalCount');
        var total = nt ? String(parseInt(nt.textContent.replace(/[^\d]/g, ''), 10) || 0) : String(pack.querySelectorAll('#grid .product').length);
        if (tc) tc.textContent = nt ? nt.textContent : total;
        var lc = document.getElementById('lineCount'); if (lc) lc.textContent = total;
        var gc = document.getElementById('gridcount');
        var key = catKey ? (CATS.filter(function (k) { return +CATE[k] === no; })[0] || catKey) : '';
        if (catKey && key !== catKey) {   /* 카테고리끼리 옮기면 제목·라벨도 */
          catKey = key;
          var page = document.getElementById('linePage'); if (page) page.setAttribute('data-category', key);
          var tt = document.querySelector('#lineTitle .category-title'); if (tt) tt.textContent = CAT_LABEL[key];
          var lb = document.getElementById('lineMetaLabel'); if (lb) lb.textContent = CAT_LABEL[key];
          document.title = CAT_LABEL[key] + ' — PEPETTON';
        }
        if (gc) gc.textContent = (catKey ? CAT_LABEL[catKey] : line ? (line === 'muwol' ? 'MUWOL' : line.toUpperCase()) : 'SHOP') + ' / ' + String(pack.querySelectorAll('#grid .product').length).padStart(2, '0') + ' ITEMS';
        prepCards(pack, slotHtml);
        try { if (window.PP_LIST_REFRESH) window.PP_LIST_REFRESH(); } catch (e) {}
        cur = no; subHere = null; (SUB[line] || []).forEach(function (s) { if (+s.no === no) subHere = s; });
        if (window.PP_SUBNAV) { window.PP_SUBNAV.current = no; window.PP_SUBNAV.isSub = !!subHere; }
        if (push) history.pushState({ ppList: 1 }, '', url);
        markCurrent(no);
        /* 자리: 분류 줄이 헤더 밑으로 지나갔으면 분류 줄을 헤더 바로 아래로, 아니면 그대로 */
        var anchor = document.querySelector('.pp-subnav'); if (!anchor || !anchor.offsetHeight) anchor = shop;
        var hh = (document.querySelector('.top') || { offsetHeight: 0 }).offsetHeight;
        var y = anchor.getBoundingClientRect().top + window.pageYOffset - hh - 8;
        if (window.pageYOffset > y) window.scrollTo(0, Math.max(0, y));
      }).catch(function () { if (my === seq) location.href = url; }).then(function () {
        if (my === seq) { shop.removeAttribute('aria-busy'); shop.classList.remove('pp-swapping'); }
      });
    }
    function inplace() {
      if (!group().length || !document.getElementById('shop') || !window.history || !history.pushState) return;
      try { history.replaceState({ ppList: 1 }, '', location.href); } catch (e) { return; }
      markCurrent(cur);
      document.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank') return;
        if (!a.closest('.pp-subnav, .top .m-cats')) return;   /* 분류 줄과 폰 헤더 분류 줄만(메뉴판·드롭다운은 원래대로 이동) */
        var u; try { u = new URL(a.href, location.href); } catch (er) { return; }
        if (!isPlainList(u) || group().indexOf(noOf(u.search)) < 0) return;
        e.preventDefault();
        if (u.href === location.href) return;
        swapTo(u.href, true);
      });
      window.addEventListener('popstate', function (e) {
        if (!e.state || !e.state.ppList) return;
        var u = new URL(location.href);
        if (isPlainList(u) && group().indexOf(noOf(u.search)) > -1) swapTo(u.href, false); else location.reload();
      });
    }

    function boot() { setTimeout(function () { try { afterInit(); catNav(); inplace(); } catch (e) { if (window.console) console.warn('[pp-subcats]', e); } }, 0); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
    window.PP_SUBNAV = { line: line, parent: parent, current: cur, isSub: !!subHere, refresh: afterInit, swapTo: swapTo };
  } catch (e) { if (window.console) console.warn('[pp-subcats]', e); }
})();
