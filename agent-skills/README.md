# Agent skills

Claude Code skills we wrote for our own work. Each folder has a `SKILL.md` (the instructions the agent reads) and its scripts. Keys are read only from environment variables (`XAI_API_KEY`, `GEMINI_API_KEY`); nothing is stored in the files.

| Skill | What it does |
|---|---|
| `codex-ask/` | Ask Codex (OpenAI GPT via the ChatGPT-subscription CLI) for a second opinion, a file review or a delegated task; answers are shown separately from Claude's and disagreements are tabled. |
| `grok-ask/` | Ask xAI Grok for opinions or independent drafts, show it images, or generate images with grok-imagine. |
| `hausdain-detail-copy/` | Product-page copy with three models and one job each: Claude gathers facts, GPT writes, Gemini scores SEO/GEO, Claude filters claims back to the owner. |

Install: copy a folder into `~/.claude/skills/`.

---
직접 만든 Claude Code 스킬입니다. 코덱스·그록에 두 번째 의견 묻기, 세 모델 분업 상세페이지 글쓰기. 키는 환경 변수로만 읽습니다.
