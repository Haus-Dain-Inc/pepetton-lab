#!/usr/bin/env python3
# 사용법: uv run --with pillow --with numpy python3 postprocess_background.py input.png output.png
# 레시피 (playbook 문서 '후처리' 절 기준, 근백색 스튜디오 배경 전용):
#   1) 미드톤 한정 휘도 커브 +12% (암부 바닥·하이라이트 보호, 휘도 채널만 → 채도 비침습)
#   2) 배경 클린업: 휘도+채도 이중 조건 마스크로 배경만 디노이즈
# 그레인은 넣지 않는다 (사람이 포토샵·라이트룸 마지막 단계에서 직접 적용)

import sys
import numpy as np
from PIL import Image, ImageFilter

CURVE = 0.12          # 미드톤 대비 강도
DENOISE_RADIUS = 6    # 배경 디노이즈 블러 반경
ERODE = 19            # 마스크 침식 (제품 엣지 보호)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def midtone_curve(arr, strength=CURVE):
    """휘도 0.35-0.85 구간만 대비를 준다. 암부 바닥과 하이라이트는 건드리지 않는다."""
    L = arr.mean(axis=2, keepdims=True) / 255.0
    gate = smoothstep(0.12, 0.35, L) * (1 - smoothstep(0.85, 0.97, L))
    L2 = np.clip(L + (L - 0.5) * strength * gate, 0, 1)
    return np.clip(arr + (L2 - L) * 255.0, 0, 255)


def background_mask(arr, lum_lo=0.72, lum_hi=0.99, sat_max=22):
    """테두리에서 연결된, 밝고 무채색인 영역만 배경으로 판정.
    채도 조건이 없으면 연한 유채색 제품 엣지가 배경으로 오인돼 블러가 번진다."""
    h, w = arr.shape[:2]
    small = Image.fromarray(arr.astype(np.uint8)).resize((w // 4, h // 4), Image.BILINEAR)
    s = np.asarray(small).astype(np.float32)
    lum = s.mean(axis=2) / 255.0
    sat = s.max(axis=2) - s.min(axis=2)
    ok = (lum > lum_lo) & (lum < lum_hi) & (sat < sat_max)

    mask = np.zeros_like(ok)
    mask[0, :] = ok[0, :]
    mask[-1, :] = ok[-1, :]
    mask[:, 0] = ok[:, 0]
    mask[:, -1] = ok[:, -1]
    for _ in range(400):
        grown = mask.copy()
        grown[1:, :] |= mask[:-1, :]
        grown[:-1, :] |= mask[1:, :]
        grown[:, 1:] |= mask[:, :-1]
        grown[:, :-1] |= mask[:, 1:]
        grown &= ok
        if (grown == mask).all():
            break
        mask = grown

    m = Image.fromarray((mask * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)
    m = m.filter(ImageFilter.MinFilter(ERODE)).filter(ImageFilter.GaussianBlur(6))
    return (np.asarray(m).astype(np.float32) / 255.0)[..., None]


def main():
    src, dst = sys.argv[1], sys.argv[2]
    arr = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)

    arr = midtone_curve(arr)

    bg = background_mask(arr)
    smooth = np.asarray(
        Image.fromarray(arr.astype(np.uint8)).filter(ImageFilter.GaussianBlur(DENOISE_RADIUS))
    ).astype(np.float32)
    arr = arr * (1 - bg) + smooth * bg

    out = np.clip(arr, 0, 255).astype(np.uint8)
    Image.fromarray(out).save(dst)

    # 검증: 배경 고주파 잔차 (기준 1.0 이하)
    im = Image.fromarray(out).convert("L")
    g = np.asarray(im).astype(np.float32)
    b = np.asarray(im.filter(ImageFilter.GaussianBlur(4))).astype(np.float32)
    resid = np.abs(g - b)
    h, w = resid.shape
    patch = resid[60:420, 40:300]
    print(f"저장: {dst} | 배경 고주파 잔차 {patch.std():.2f} (기준 1.0 이하) | 마스크 커버리지 {bg.mean()*100:.0f}%")


if __name__ == "__main__":
    main()
