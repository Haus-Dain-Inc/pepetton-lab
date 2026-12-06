#!/bin/bash
# 상세페이지 글 SEO·GEO 평가 (Gemini). 사용: gemini-eval.sh <글.txt|상세.html> [모델, 기본 gemini-4-neon]
# 키: 환경 변수 GEMINI_API_KEY. 값은 출력하지 않는다.
set -e
IN="$1"; MODEL="${2:-gemini-4-neon}"; HERE="$(cd "$(dirname "$0")/.." && pwd)"
[ -z "${GEMINI_API_KEY:-}" ] && { echo "GEMINI_API_KEY 없음(환경 변수로 넣어 주세요)"; exit 1; }
TMP="$(mktemp -d)"
python3 -I - "$IN" "$HERE/references/eval_prompt.md" > "$TMP/req.json" <<'PY'
import sys,re,html,json
src,tpl=sys.argv[1],sys.argv[2]
s=open(src,encoding='utf-8').read()
if src.endswith('.html'):
    s=re.sub(r'<img[^>]*alt="([^"]*)"[^>]*>',lambda m:'\n[사진: '+m.group(1)+']\n',s)
    s=re.sub(r'<video[^>]*aria-label="([^"]*)"[^>]*>',lambda m:'\n[영상: '+m.group(1)+']\n',s)
    s=re.sub(r'<span[^>]*>Q</span>','Q. ',s)
    s=re.sub(r'</(p|h\d|div|tr|li)>','\n',s); s=re.sub(r'<t[dh][^>]*>',' | ',s); s=re.sub(r'<[^>]+>','',s)
    s=html.unescape(s); s=re.sub(r'\n\s*\n+','\n',s).strip()
p=open(tpl,encoding='utf-8').read().split('---TEMPLATE---',1)[1].replace('{{PAGE}}',s)
print(json.dumps({'contents':[{'parts':[{'text':p}]}]}))
PY
curl -s -m 290 -o "$TMP/res.json" "https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent" \
  -H "x-goog-api-key: $GEMINI_API_KEY" -H "Content-Type: application/json" -d @"$TMP/req.json"
python3 -I -c "
import json,sys;d=json.load(open(sys.argv[1]))
if 'error' in d: print('오류:',d['error'].get('message')); sys.exit(1)
print('모델:',d.get('modelVersion'),'| 토큰:',d.get('usageMetadata',{}).get('totalTokenCount'))
print(''.join(p.get('text','') for p in d['candidates'][0]['content']['parts']))" "$TMP/res.json"
rm -rf "$TMP"
