---
name: codex-ask
description: Claude Code 안에서 Codex(OpenAI GPT)에 질문·검토·작업을 위임하고 답을 받아온다. ChatGPT 구독 로그인(codex exec)을 쓰므로 API 키가 필요 없다. /codex-ask, "코덱스에 물어봐", "GPT 의견", "지피티한테 확인", "세컨드 오피니언", "교차검증" 요청에 사용한다.
---

# Codex Ask

Claude Code에서 Codex CLI(`codex exec`)를 호출해 GPT의 답을 받아오는 스킬. 호출은 ChatGPT 구독 로그인으로 한다(API 키 불필요).

## 구성

- 래퍼: `~/.claude/skills/codex-ask/codex-ask.sh`
- 바이너리: `/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex` (ChatGPT 앱 번들, 앱 업데이트 때 같이 갱신). 래퍼가 구 경로·PATH 순으로 자동 탐색. `CODEX_BIN` 환경변수로 교체 가능
- 모델 기본값은 `~/.codex/config.toml`의 `model`(현재 `gpt-6.1-sol`). 새 모델이 400 "not supported"로 막히면 CLI 버전이 낮은 것 - `--version`부터 본다
- 비대화형 셸에는 `codex` alias가 없다. 래퍼 또는 절대경로만 쓴다
- `/codex-ask` 호출 자체가 GPT 호출 승인이다. 단 `-w`(파일 수정)는 별도 확인을 받는다

## 모드

| 모드 | 언제 | 옵션 |
|---|---|---|
| 질문 / 세컨드 오피니언 | 결론·계산·판단을 GPT에게도 물어 비교 | 기본 (read-only) |
| 파일 검토 | 특정 폴더의 파일을 GPT가 읽고 검토 | `-C "폴더"` |
| 작업 위임 | GPT가 파일을 만들거나 고침 | `-C "폴더" -w` — **사용자 확인 후에만** |

## 절차

1. 질문 확정
   - `/codex-ask <질문>`이면 그 질문. 인자가 없으면 직전 대화의 핵심 결론(숫자·판단)을 교차검증 질문으로 만든다
   - 프롬프트에 필요한 맥락(수치, 전제, 파일 경로)을 직접 넣는다. Codex는 이 대화를 모른다
   - 자격증명·토큰·계좌번호·주민번호·개인정보·내부 재무 수치는 절대 넣지 않는다
   - 답변 형식을 지정한다 (예: "결론 먼저, 근거는 표, 300자 이내, 한국어")
2. 프롬프트를 세션 스크래치패드에 `codex-prompt.md`로 저장한다
3. 실행 (Bash timeout: 질문 120초, 파일 검토·작업 위임 600초)
   ```bash
   ~/.claude/skills/codex-ask/codex-ask.sh -f "<scratchpad>/codex-prompt.md" [-C "폴더"] [-w]
   ```
4. 결과 보고
   - `=== CODEX ANSWER ===` 내용을 **"Codex(모델명) 답변"**으로 구분해 보여준다. Claude 의견과 섞지 않는다
   - 교차검증이면 마지막에 Claude 의견과 **일치·불일치 항목을 표**로 정리한다. 불일치는 근거로 누가 맞는지 판정하고, 판정 못 하면 못 한다고 말한다
   - META의 모델·토큰을 한 줄로 덧붙인다

## 실패 처리

- `exit`가 0이 아니면 `=== LOG TAIL ===`을 읽고 원인을 보고한다. 재시도는 1회까지
- 로그인 만료(401 등)면 ChatGPT 앱 재로그인 또는 `codex login`을 안내한다. auth.json의 토큰을 직접 읽거나 출력하지 않는다
- 사용량 한도 초과면 그렇게 보고하고 대기 시간을 알린다

## 하지 않는 것

- `-w` 없이 파일 수정을 기대하기 (기본은 read-only)
- `danger-full-access` 사용
- Codex 답을 검증 없이 확정 수치로 쓰기 — 회사 원본 자료의 수치가 우선
