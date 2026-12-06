# Brand playbook (field tips)

Tips our AI agents read before they write or generate anything. Each tip is written as **why / how / our example**, so you can copy the move directly.

| File | Tips |
|---|---|
| `instagram-tone-and-ops.md` | 20 tips: caption modes, polite-form prose, the 12-post grid, Reels in three seconds, the anti-reference list. |
| `photo-shooting-guide.md` | 15 tips: make a product page look like one shoot, three distances in one spot, one photo per feature, line backgrounds. |
| `retouch-and-ai-generation.md` | 22 tips: colour-protection sentence, light as effect, several takes per shot, post-processing order, the "Diagonal Overlap" Midjourney recipe. |
| `scripts/generate_runner.py` | Send one prompt and reference set to several image models at once (Google direct + fal) and save results side by side. `--dry-run` checks payloads without calling anything. |
| `scripts/postprocess_background.py` | Mid-tone-only contrast curve and a luminance + saturation background mask for near-white studio shots. |

Keys come only from environment variables: `GEMINI_API_KEY=YOUR_KEY`, `FAL_KEY=YOUR_KEY`.

---
에이전트가 글을 쓰거나 이미지를 만들기 전에 읽는 실전 팁 모음입니다. 각 팁은 왜 / 어떻게 / 우리 예시 순서라 바로 따라 할 수 있습니다. 스크립트 키는 환경 변수로만 읽습니다.
