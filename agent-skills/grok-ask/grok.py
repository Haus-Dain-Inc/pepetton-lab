#!/usr/bin/env python3
# grok-ask: xAI Grok 호출(글 답변·이미지 생성). 키는 환경 변수 XAI_API_KEY에서 읽는다.
# 글:    python3 grok.py -f prompt.md [-m grok-4.7] [-s "시스템 지시"]
#        python3 grok.py "질문"
#        python3 grok.py -f prompt.md -i ref1.jpg -i ref2.jpg   (이미지를 보여 주고 묻기)
# 이미지: python3 grok.py --image -f prompt.md -o 저장폴더 [-n 2]
# 키 값은 출력하지 않는다.
import argparse, base64, json, os, sys, time, urllib.error, urllib.request


def load_key():
    key = os.environ.get("XAI_API_KEY", "").strip()
    if not key:
        sys.exit("XAI_API_KEY가 없어요. 환경 변수로 넣어 주세요.")
    return key


def post(path, body, key, timeout):
    req = urllib.request.Request("https://api.x.ai/v1" + path, data=json.dumps(body).encode(),
                                 headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"xAI 오류 HTTP {e.code}: {e.read().decode(errors='replace')[:500]}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("prompt", nargs="?")
    ap.add_argument("-f", "--file")
    ap.add_argument("-m", "--model")
    ap.add_argument("-s", "--system")
    ap.add_argument("--image", action="store_true")
    ap.add_argument("-o", "--out", default=".")
    ap.add_argument("-n", type=int, default=1)
    ap.add_argument("-i", "--img", action="append", default=[], help="글 질문에 첨부할 이미지(jpg·png·webp), 여러 번 쓸 수 있다")
    a = ap.parse_args()
    text = open(a.file, encoding="utf-8").read() if a.file else a.prompt
    if not text:
        sys.exit("질문(또는 -f 파일)이 필요해요.")
    key = load_key()

    if a.image:
        model = a.model or "grok-imagine-image"
        res = post("/images/generations", {"model": model, "prompt": text, "n": a.n, "response_format": "b64_json"}, key, 300)
        os.makedirs(a.out, exist_ok=True)
        stamp = time.strftime("%Y%m%d_%H%M%S")
        for i, d in enumerate(res.get("data", []), 1):
            path = os.path.join(a.out, f"grok_{stamp}_{i}.jpg")
            with open(path, "wb") as f:
                f.write(base64.b64decode(d["b64_json"]))
            print(path)
        return

    model = a.model or "grok-4.7"
    content = text
    if a.img:  # 이미지 첨부: 글 뒤에 붙인 순서대로 보낸다. 큰 파일은 미리 줄여서 넣는다
        mime = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}
        content = [{"type": "text", "text": text}]
        for p in a.img:
            ext = os.path.splitext(p)[1].lower()
            if ext not in mime:
                sys.exit(f"첨부할 수 없는 형식이에요: {p}")
            with open(p, "rb") as f:
                b64 = base64.b64encode(f.read()).decode()
            content.append({"type": "image_url", "image_url": {"url": f"data:{mime[ext]};base64,{b64}", "detail": "high"}})
    msgs = ([{"role": "system", "content": a.system}] if a.system else []) + [{"role": "user", "content": content}]
    res = post("/chat/completions", {"model": model, "messages": msgs}, key, 600)
    print(f"=== GROK ANSWER ({model}) ===")
    print(res["choices"][0]["message"]["content"])


if __name__ == "__main__":
    main()
