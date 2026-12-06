# pepetton-lab

**PEPETTON** is a small Korean brand of dog-walking gear and home goods for life with dogs, run by HAUSDAIN Inc.
We are a small team, and most of our store, content and design work is now built **together with AI agents** (Claude Code, Codex, plus Gemini, Grok and image/video models as specialists).

This repository is a showcase of that real work: code from our own online store, interaction prototypes, the agent skills we wrote for ourselves, and the playbooks our agents read before they write a caption or generate a photo.

## What is inside

| Folder | What it is |
|---|---|
| [`storefront/skin-snippets/`](storefront/skin-snippets/) | Custom JS/CSS pieces of our Cafe24 skin: product cards with colour dots and hover video, in-place category switching, detail-page helpers. |
| [`interactions/quickdry-mat-3d/`](interactions/quickdry-mat-3d/) | Real-time three.js scroll banner for our quick-dry dish mat: water drops, flowers bloom, the mat dries. Code only: the image assets are not included, so it does not run as is. See `screenshots/`. |
| [`interactions/runway-concept/`](interactions/runway-concept/) | A design concept for a scroll-driven store landing page. Notes and `screenshots/` only. |
| [`agent-skills/`](agent-skills/) | Claude Code skills we built (`SKILL.md` and scripts): `codex-ask` and `grok-ask` for second opinions, `hausdain-detail-copy` for a three-model product-copy pipeline. |
| [`brand-playbook/`](brand-playbook/) | Field tips our agents follow: Instagram tone and ops, photo shooting, AI image generation and retouching (with scripts). |
| [`system/`](system/) | How we organise our company file server and AI operations so many agent sessions can share one source of truth (tips). |

## How we work with agents

- People decide direction, money and anything sent outside; agents draft, build, test and report.
- One source of truth per topic (a "now" file per department), so every agent session starts from the same facts.
- Different models get different jobs: one gathers facts, another writes, another evaluates; independent opinions are compared before we choose.
- Every change to the live store is staged as a folder with the new file, the old file and a screenshot check.

## License

- **Code** (HTML, CSS, JS, Python, shell): MIT for the code logic only, see [LICENSE](LICENSE). `SKILL.md` files and other documents are not code.
- **Documents, brand guides, product names, logos, photographs, images and screenshots**: © 2026 HAUSDAIN Inc. All rights reserved. They are here so you can see the work, not for reuse.
- Product numbers, category numbers and media URLs in the storefront code are placeholders.

---

## 한국어 요약

페페통(PEPETTON)은 주식회사 하우스다인이 만드는 반려견 산책용품·홈 브랜드입니다. 작은 팀이라 자사몰·콘텐츠·디자인 일의 대부분을 **AI 에이전트(Claude Code, Codex 등)와 함께** 만들고 운영합니다. 이 저장소는 그 실제 작업물을 모은 것입니다.

| 폴더 | 내용 |
|---|---|
| `storefront/skin-snippets/` | 카페24 스킨 커스텀 조각: 색상 점·호버 영상 카드, 분류 제자리 전환, 상세 보조 |
| `interactions/quickdry-mat-3d/` | 식기매트 실시간 3D 스크롤 배너(three.js). 코드만 있고 이미지 재료는 빠져 그대로는 실행되지 않습니다. 화면은 `screenshots/`에서 |
| `interactions/runway-concept/` | 스크롤로 진행되는 쇼핑몰 첫 화면 디자인 시안. 설명과 `screenshots/`만 |
| `agent-skills/` | 직접 만든 Claude Code 스킬(SKILL.md와 스크립트): codex-ask, grok-ask, hausdain-detail-copy |
| `brand-playbook/` | 에이전트가 따르는 실전 팁: 인스타 톤·운영, 촬영, AI 생성·보정 |
| `system/` | NAS·AI 운영 구조 팁: 여러 에이전트 세션이 한 원본을 같이 쓰는 법 |

코드(로직)는 MIT, 문서(SKILL.md 포함)·이미지·스크린샷·로고·상품명은 All rights reserved입니다. 스킨 코드의 상품·분류 번호와 이미지 주소는 예시 값입니다.
