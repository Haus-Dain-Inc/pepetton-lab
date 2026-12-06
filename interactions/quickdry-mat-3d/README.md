# Quick-dry dish mat: real-time 3D scroll banner

**What**: A main-banner prototype for a quick-dry dish mat. As you scroll, rain falls on the mat, flowers bloom where the water lands, the sun comes out and the mat dries. You can also touch the mat to wet it and make flowers grow.

**How it works**
- three.js with `postprocessing` (bloom, lens blur, tone), N8AO contact shadows and Lenis smooth scroll, all loaded from a CDN via an import map.
- Flowers are built from top-down flower photos turned into curved 3D petals (texture atlases + normal maps).
- Sunlight through a window is a gobo texture; the scroll position drives a single timeline for rain, bloom, light and copy.
- The flower and leaf photos are our own AI-generated images. Tone mapping follows the neutral tone mapping in three.js; the base scroll CSS is from Lenis.
- Debug views: `?dbg` shows stats, `?noao` / `?nobloom` turn off effects.

**Note**: The texture images (flower and leaf atlases, mat pattern, window gobo) are not included, so the code does not run as-is. See `screenshots/` for how it looks.

**Screenshots** (`screenshots/`)
- `01-start.jpg`: first frame, close-up of the mat before scrolling
- `02-bloom.jpg`: mid-scroll, flowers blooming where the water landed
- `03-bloom-turned.jpg`: a little further on, the mat turning in window light

---
식기매트 메인 배너용 실시간 3D 시제품입니다. 스크롤하면 매트에 비가 내리고, 물이 닿은 자리에 꽃이 피고, 해가 나며 매트가 마릅니다. 텍스처 이미지는 포함하지 않아 그대로는 실행되지 않으니, 화면은 screenshots 폴더를 참고해 주세요.
