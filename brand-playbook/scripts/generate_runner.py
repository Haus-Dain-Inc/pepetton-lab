#!/usr/bin/env python3
# 여러 이미지 모델에 같은 프롬프트·레퍼를 한 번에 보내고 결과를 나란히 저장하는 러너.
# 사용법: uv run --with pillow --with requests python3 generate_runner.py \
#   --prompt prompt.txt --refs REF1.png,REF2.png --models nano21,seedream,grok \
#   --ar 2:3 --project scarf_outdoor [--outdir out] [--size 2K] [--dry-run]
#   모델: nano(Pro) · nano21(Nano Banana 2.1) 은 Google 직접 호출, 나머지는 fal
#
# 키: 환경 변수만 읽는다. GEMINI_API_KEY = Google 직접 호출, FAL_KEY = fal 모델 전부
# 규칙(playbook 문서의 운영 수칙 반영):
#   - 레퍼는 장변 1536px로 축소 후 첨부 (미세 디테일 편집이면 --ref-long-edge 2048)
#   - 기본 2K. 4K는 재생성이 아니라 확정 2K를 업스케일해서 만든다. --size 4K는 인쇄·확대 크롭용
#   - Seedream은 fal 최대 면적 4,194,304px(2048²) 안에서 비율 맞춰 최대 크기(8의 배수)로 자동 계산
#   - --refs 순서가 프롬프트의 {REF1},{REF2}... 순서다
#   - 결과: {YYMMDD}_{project}_{model}.png + _manifest.json

import argparse, base64, concurrent.futures as cf, datetime, io, json, pathlib, sys, time
import requests
from PIL import Image

FAL_ENDPOINTS = {
    "reve":     "reve/2.1/remix",
    "qwen":     "alibaba/qwen-image-3/edit",
    "seedream": "bytedance/seedream/v5/pro/edit",
    "gpt":      "fal-ai/gpt-image-1.5/edit",
    "gpt1":     "fal-ai/gpt-image-1/edit-image",   # 구형 모델(비교용)
    "grok":     "xai/grok-imagine/edit",
}
# Google 직접 호출(GEMINI_API_KEY). nano = Pro, nano21 = 2.1
GEMINI_MODELS = {"nano": "gemini-3-pro-image", "nano21": "gemini-nano-banana-2.1"}
ALL_MODELS = list(GEMINI_MODELS) + list(FAL_ENDPOINTS)

# 검증된 2K 장변 픽셀
LONG_EDGE = {"qwen": 1728}
SEEDREAM_MAX_AREA = 2048 * 2048  # fal Seedream v5 Pro 최대 면적


def load_env():
    """키는 환경 변수에서만 읽는다."""
    import os
    env = {k: os.environ[k] for k in ("GEMINI_API_KEY", "FAL_KEY") if os.environ.get(k)}
    if "FAL_KEY" not in env and os.environ.get("FAL_API_KEY"):
        env["FAL_KEY"] = os.environ["FAL_API_KEY"]
    return env


def prep_refs(paths, long_edge):
    refs = []
    for p in paths:
        im = Image.open(p)
        if im.mode != "RGB":
            im = im.convert("RGB")
        w, h = im.size
        if max(w, h) > long_edge:
            r = long_edge / max(w, h)
            im = im.resize((round(w * r), round(h * r)), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "PNG")
        refs.append({"name": pathlib.Path(p).name, "size": im.size, "bytes": buf.getvalue()})
    return refs


def data_uri(b):
    return "data:image/png;base64," + base64.b64encode(b).decode()


def ar_to_wh(ar, long_edge, mult=8):
    a, b = (float(x) for x in ar.split(":"))
    if a >= b:  # 가로형
        w, h = long_edge, int(long_edge * b / a / mult) * mult
    else:       # 세로형
        h, w = long_edge, int(long_edge * a / b / mult) * mult
    return int(w), int(h)


def ar_to_wh_area(ar, max_area, mult=8):
    """최대 면적 안에서 비율을 맞춘 최대 크기(8의 배수)."""
    a, b = (float(x) for x in ar.split(":"))
    w = int((max_area * a / b) ** 0.5 // mult) * mult
    h = int(w * b / a // mult) * mult
    while w * h > max_area:
        w -= mult
        h = int(w * b / a // mult) * mult
    return w, h


def build_payload(model, prompt, refs, ar, size):
    uris = [data_uri(r["bytes"]) for r in refs]
    if model in GEMINI_MODELS:
        return {
            "contents": [{"parts": [{"text": prompt}] + [
                {"inline_data": {"mime_type": "image/png",
                                 "data": base64.b64encode(r["bytes"]).decode()}} for r in refs]}],
            "generationConfig": {"imageConfig": {"aspectRatio": ar, "imageSize": size}},
        }, {"imageSize": size, "aspectRatio": ar}
    if model == "reve":
        p = {"prompt": prompt, "image_urls": uris, "aspect_ratio": ar,
             "num_images": 1, "output_format": "png"}
    elif model in ("qwen", "seedream"):
        if model == "seedream":
            w, h = ar_to_wh_area(ar, SEEDREAM_MAX_AREA)
        else:
            w, h = ar_to_wh(ar, LONG_EDGE[model])
        p = {"prompt": prompt, "image_urls": uris, "num_images": 1,
             "output_format": "png", "image_size": {"width": w, "height": h}}
    elif model in ("gpt", "gpt1"):
        a, b = (float(x) for x in ar.split(":"))
        gsize = "1024x1024" if a == b else ("1536x1024" if a > b else "1024x1536")
        p = {"prompt": prompt, "image_urls": uris, "num_images": 1,
             "output_format": "png", "image_size": gsize}
    elif model == "grok":
        p = {"prompt": prompt, "num_images": 1, "output_format": "png",
             "resolution": "2k", "aspect_ratio": ar}
        if uris:
            p["image_urls"] = uris
    args = {k: v for k, v in p.items() if k not in ("prompt", "image_urls")}
    return p, args


def run_nano(payload, key, model_id="gemini-3-pro-image"):
    r = requests.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent",
        headers={"x-goog-api-key": key, "Content-Type": "application/json"},
        json=payload, timeout=300)
    r.raise_for_status()
    parts = r.json()["candidates"][0]["content"]["parts"]
    for part in parts:
        blob = part.get("inlineData") or part.get("inline_data")
        if blob:
            return base64.b64decode(blob["data"])
    raise RuntimeError("응답에 이미지가 없음: " + json.dumps(parts)[:300])


def run_fal(endpoint, payload, key):
    auth = {"Authorization": f"Key {key}"}
    r = requests.post(f"https://queue.fal.run/{endpoint}", headers=auth, json=payload, timeout=120)
    r.raise_for_status()
    job = r.json()
    status_url, response_url = job["status_url"], job["response_url"]
    deadline = time.time() + 480
    while time.time() < deadline:
        s = requests.get(status_url, headers=auth, timeout=30).json()
        if s["status"] == "COMPLETED":
            break
        if s["status"] in ("FAILED", "ERROR"):
            raise RuntimeError(f"fal 실패: {json.dumps(s)[:300]}")
        time.sleep(3)
    else:
        raise RuntimeError("fal 타임아웃(480초)")
    out = requests.get(response_url, headers=auth, timeout=60).json()
    url = out["images"][0]["url"]
    img = requests.get(url, timeout=120)
    img.raise_for_status()
    return img.content


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--prompt", required=True, help="프롬프트 텍스트 파일 경로 (또는 문자열)")
    ap.add_argument("--refs", default="", help="레퍼 이미지 경로들, 쉼표 구분. 순서={REF1},{REF2}..")
    ap.add_argument("--models", default="nano", help=f"쉼표 구분: {','.join(ALL_MODELS)}")
    ap.add_argument("--ar", default="2:3", help="종횡비 (기본 2:3)")
    ap.add_argument("--size", default="2K", choices=["1K", "2K", "4K"], help="nano·nano21 전용 (기본 2K)")
    ap.add_argument("--project", required=True, help="파일명에 들어갈 프로젝트명")
    ap.add_argument("--outdir", default=".", help="저장 폴더 (기본: 현재 폴더)")
    ap.add_argument("--ref-long-edge", type=int, default=1536)
    ap.add_argument("--dry-run", action="store_true", help="호출 없이 페이로드 검증만")
    a = ap.parse_args()

    models = [m.strip() for m in a.models.split(",") if m.strip()]
    bad = [m for m in models if m not in ALL_MODELS]
    if bad:
        sys.exit(f"모르는 모델: {bad} / 가능: {ALL_MODELS}")

    prompt_path = pathlib.Path(a.prompt)
    prompt = prompt_path.read_text() if prompt_path.is_file() else a.prompt

    ref_paths = [p.strip() for p in a.refs.split(",") if p.strip()]
    refs = prep_refs(ref_paths, a.ref_long_edge)
    need_refs = [m for m in models if m not in GEMINI_MODELS and m != "grok"]
    if need_refs and not refs:
        sys.exit(f"{need_refs} 는 레퍼 이미지(--refs)가 필수입니다")

    outdir = pathlib.Path(a.outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    env = load_env()
    if any(m in GEMINI_MODELS for m in models) and not env.get("GEMINI_API_KEY"):
        sys.exit("GEMINI_API_KEY 환경 변수가 없습니다")
    if any(m in FAL_ENDPOINTS for m in models) and not env.get("FAL_KEY"):
        sys.exit("FAL_KEY 환경 변수가 없습니다")

    date = datetime.date.today().strftime("%y%m%d")
    for r in refs:
        print(f"레퍼 준비: {r['name']} → {r['size'][0]}x{r['size'][1]}")

    jobs = {}
    for m in models:
        payload, args = build_payload(m, prompt, refs, a.ar, a.size)
        endpoint = GEMINI_MODELS[m] if m in GEMINI_MODELS else FAL_ENDPOINTS[m]
        jobs[m] = {"payload": payload, "args": args, "endpoint": endpoint}
        if a.dry_run:
            size_mb = len(json.dumps(payload)) / 1e6
            print(f"[dry] {m:9s} → {endpoint}  args={args}  레퍼={len(refs)}장  요청 {size_mb:.1f}MB")
    if a.dry_run:
        print("dry-run 완료 — 호출 없음, 과금 없음")
        return

    results = []
    def work(m):
        j = jobs[m]
        t0 = time.time()
        data = run_nano(j["payload"], env["GEMINI_API_KEY"], j["endpoint"]) if m in GEMINI_MODELS \
            else run_fal(j["endpoint"], j["payload"], env["FAL_KEY"])
        path = outdir / f"{date}_{a.project}_{m}.png"
        n = 2
        while path.exists():
            path = outdir / f"{date}_{a.project}_{m}_v{n}.png"
            n += 1
        path.write_bytes(data)
        return {"model": m, "endpoint": j["endpoint"], "output": path.name,
                "seconds": round(time.time() - t0, 1), "refs_used": len(refs),
                "refs_dropped": [], "args": j["args"]}

    with cf.ThreadPoolExecutor(max_workers=len(models)) as ex:
        futs = {ex.submit(work, m): m for m in models}
        for f in cf.as_completed(futs):
            m = futs[f]
            try:
                res = f.result()
                results.append(res)
                print(f"완료: {m} → {res['output']} ({res['seconds']}초)")
            except Exception as e:
                print(f"실패: {m} → {e}")
                results.append({"model": m, "endpoint": jobs[m]["endpoint"], "error": str(e)[:500]})

    mpath = outdir / "_manifest.json"
    if mpath.exists():
        old = json.loads(mpath.read_text())
        if old.get("prompt") != prompt:
            mpath = outdir / f"_manifest_{datetime.datetime.now():%H%M%S}.json"
            manifest = {"prompt": prompt, "results": results}
        else:
            old["results"].extend(results)
            manifest = old
    else:
        manifest = {"prompt": prompt, "results": results}
    mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
    ok = [r for r in results if "error" not in r]
    print(f"\n{len(ok)}/{len(models)} 성공 | 매니페스트: {mpath}")
    if len(ok) < len(models):
        sys.exit(1)


if __name__ == "__main__":
    main()
