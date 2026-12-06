# Cafe24 skin snippets

**What**: Custom pieces of the PEPETTON Cafe24 skin, written and maintained with AI agents. The full stylesheet, the main script, the config script and the list templates are not included, so these files do not run on their own; they show the behaviour.

| File | What it does |
|---|---|
| `pp-products.js` | Data: per-colour products, their group, colour hex, hover photo and hover video. Excerpt with placeholder URLs. |
| `pp-list.js` + `pp-list.css` | Product cards: cleans product names, adds the line label and colour dots linking to sibling colours, lazy-loads the hover photo on first hover/tap, plays a hover video once and freezes on the last frame (with an iPhone low-power-mode workaround). |
| `pp-subcats.js` | Sub-category chips inside a series page, and in-place list switching: fetches the next list page, swaps only the product grid and pager, updates the URL with `history.pushState`, falls back to normal navigation on any error. |
| `pp-detail.js` | Detail page helpers: fills the delivery/returns accordion, tidies colour option labels, and preselects the colour for per-colour products with one native `change` event (a jQuery trigger made Cafe24 process the option twice). |

**Where it is used**: our store (pepetton.com). Product and category numbers are example values, and image/video paths are replaced with `https://cdn.example.com/...`.

---
페페통 카페24 스킨의 커스텀 조각입니다. 색상 점·호버 사진·호버 영상 카드, 시리즈 안 하위 분류를 새로고침 없이 바꾸는 목록, 상세페이지 보조 스크립트입니다. 실제 자사몰에서 쓰고 있고, 상품·분류 번호는 예시 값, 이미지 주소는 예시 도메인으로 바꿨습니다.
