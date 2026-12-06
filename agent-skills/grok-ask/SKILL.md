---
name: grok-ask
description: xAI Grok에 질문·아이디어·독립 시안을 받아오거나 Grok 이미지(grok-imagine)를 만든다. 키는 환경 변수 XAI_API_KEY에서 읽는다. "그록에 물어봐", "그록 의견", "그록 시안", "그록 이미지", "Grok" 요청에 사용한다. 종량 과금이다.
---

# Grok Ask

## 구성
- 스크립트: 이 폴더의 `grok.py` (python3 표준 라이브러리만, 추가 설치 없음)
- 키: 환경 변수 `XAI_API_KEY`. 키 값은 읽기만 하고 출력·기록하지 않는다
- 모델 기본값: 글 `grok-4.7`, 이미지 `grok-imagine-image`. 목록은 `https://api.x.ai/v1/models`
- 윈도우: 아래 명령의 `python3`를 `python -X utf8`로 바꿔 실행한다

## 절차
1. 질문을 정한다. Grok은 이 대화를 모르므로 필요한 맥락·숫자·형식("결론 먼저, 한국어, 300자")을 프롬프트에 넣는다. 자격증명·개인정보·내부 재무 수치는 넣지 않는다
2. 독립 시안을 받을 때는 결과를 몰아가는 조건(위치·색 순서·다른 모델의 안)을 빼고 "자유"를 적는다
3. 프롬프트를 세션 스크래치패드 `grok-prompt.md`로 저장하고 실행한다(Bash timeout 600초)
   ```bash
   python3 ~/.claude/skills/grok-ask/grok.py -f "<scratchpad>/grok-prompt.md"
   python3 ~/.claude/skills/grok-ask/grok.py --image -f "<scratchpad>/grok-prompt.md" -o "<작업 폴더>" -n 2
   python3 ~/.claude/skills/grok-ask/grok.py -f "<scratchpad>/grok-prompt.md" -i ref1.jpg -i board.jpg
   ```
   레퍼·시안에 대한 의견을 물을 때는 말로 풀어 쓰지 말고 `-i`로 이미지를 직접 보여 준다. grok-4.7은 이미지 입력을 받는다. 보내기 전에 긴 변 1,100-1,400px JPEG로 줄인다. 프롬프트에 몇 번째 이미지가 무엇인지 적는다
4. `=== GROK ANSWER ===` 내용은 "Grok(모델명) 답변"으로 구분해 보여 주고 Claude 의견과 섞지 않는다. 이미지는 저장 경로를 알려 준다

## 오류
- `HTTP 401/403`: 키가 폐기·교체됨 → 새 키를 `XAI_API_KEY`에 넣는다
- `XAI_API_KEY가 없어요`: 셸 환경 변수 설정을 확인한다
