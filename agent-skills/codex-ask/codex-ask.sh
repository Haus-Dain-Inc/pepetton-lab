#!/bin/zsh
# codex-ask.sh — Claude Code에서 Codex(GPT)에 질문·검토·작업을 위임하는 래퍼
# 사용: codex-ask.sh -f 프롬프트파일 [-C 작업폴더] [-w] [-m 모델]
#   -f FILE  프롬프트 파일 (필수 권장. 없으면 stdin)
#   -C DIR   Codex 작업 루트 (기본: 현재 폴더)
#   -w       파일 수정 허용 (sandbox workspace-write). 기본 read-only
#   -m MODEL 모델 지정 (기본: Codex 앱 기본값)
# 출력: === CODEX ANSWER === 답변 / === META === 모델·토큰·로그경로 / 실패 시 === LOG TAIL ===
# 로그인: ~/.codex/auth.json 의 ChatGPT 구독 로그인을 그대로 사용 (API 키 불필요)
set -u
# 기본 바이너리: ChatGPT 앱 번들(앱 업데이트와 같이 최신 모델 지원). 앱 업데이트로 경로가 codex-cli/bin/ 으로 옮겨짐
if [ -z "${CODEX_BIN:-}" ]; then
  for c in /Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex \
           /Applications/ChatGPT.app/Contents/Resources/codex \
           "$(command -v codex 2>/dev/null)"; do
    [ -n "$c" ] && [ -x "$c" ] && { CODEX_BIN="$c"; break; }
  done
fi
CODEX_BIN="${CODEX_BIN:-/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex}"
DIR=""; SANDBOX="read-only"; MODEL=""; PROMPT_FILE=""
while getopts "f:C:wm:h" opt; do
  case $opt in
    f) PROMPT_FILE="$OPTARG";;
    C) DIR="$OPTARG";;
    w) SANDBOX="workspace-write";;
    m) MODEL="$OPTARG";;
    h) sed -n '2,9p' "$0"; exit 0;;
    *) echo "usage: $0 -f promptfile [-C dir] [-w] [-m model]" >&2; exit 2;;
  esac
done
[ -x "$CODEX_BIN" ] || { echo "codex 바이너리 없음: $CODEX_BIN (ChatGPT 앱 설치 확인)" >&2; exit 127; }
[ -n "$PROMPT_FILE" ] && [ ! -s "$PROMPT_FILE" ] && { echo "프롬프트 파일이 없거나 비어 있음: $PROMPT_FILE" >&2; exit 2; }
TMPD=$(mktemp -d -t codex-ask); OUT="$TMPD/answer.md"; LOG="$TMPD/run.log"
args=(exec --skip-git-repo-check -s "$SANDBOX" -o "$OUT")
[ -n "$DIR" ] && args+=(-C "$DIR")
[ -n "$MODEL" ] && args+=(-m "$MODEL")
if [ -n "$PROMPT_FILE" ]; then
  "$CODEX_BIN" "${args[@]}" < "$PROMPT_FILE" > "$LOG" 2>&1
else
  "$CODEX_BIN" "${args[@]}" > "$LOG" 2>&1
fi
rc=$?
echo "=== CODEX ANSWER ==="
if [ -s "$OUT" ]; then cat "$OUT"; else echo "(답변 없음)"; fi
echo; echo "=== META ==="
echo "exit: $rc | sandbox: $SANDBOX | workdir: ${DIR:-$PWD}"
grep -E "^model:" "$LOG" | head -1
awk '/^tokens used/{getline; print "tokens used: " $0}' "$LOG"
echo "log: $LOG"
if [ $rc -ne 0 ]; then echo; echo "=== LOG TAIL ==="; tail -20 "$LOG"; fi
exit $rc
