# AI image generation & retouching tips

**English summary**
- 22 tips from generating PEPETTON product and campaign images with Nano Banana, GPT Image, Seedream and Midjourney.
- Write light as an effect, not as equipment, and put a product-colour protection sentence in every prompt.
- Pick from several takes per shot, keep references small and clean, and never edit an edit.
- Post-process in order: 2K generation, mid-tone luminance curve, optional background clean-up, upscale last, grain by hand.
- Includes a Midjourney recipe called "Diagonal Overlap". Scripts are in `scripts/`.

페페통이 AI로 제품 컷과 캠페인 이미지를 만들면서 실제로 효과를 본 팁이다. 각 팁은 **왜 / 어떻게 / 우리 예시** 순서다. [가설]은 표본이 작아 운용 권장 수준인 것.

> 두 가지 기준을 나눠 쓴다. **제품 정확도**(실제 색·무늬·형태)와 **메타포 극사실**(인스타·릴스: 제품의 물성이 세계로 바뀌는 장면). 어느 쪽이든 제품의 실제 색·무늬와 로고 원본은 지킨다.

스크립트 실행 예(키는 환경 변수로만):
```bash
export GEMINI_API_KEY=YOUR_KEY
export FAL_KEY=YOUR_KEY
uv run --with pillow --with requests python3 scripts/generate_runner.py \
  --prompt <prompt.txt> --refs <ref1.png>,<ref2.png> --models nano21,seedream --ar 4:5 --project <name> --dry-run
uv run --with pillow --with numpy python3 scripts/postprocess_background.py <in.png> <out.png>
```

---

## A. 프롬프트 쓰기

### Tip 1. 제품 색 보호 문장을 항상 넣는다
- **왜**: 가장 큰 변수였다. "보정하지 않은 RAW 느낌"이나 필름 그레이드 지시가 제품 색까지 흐트러뜨린다. 같은 장면 비교에서 이 문장을 뺀 안이 제품 색 오차가 가장 컸다.
- **어떻게**: 실내 `Product colors stay exact. Any roughness goes into texture and shape only.` / 실외 `Do not shift the real colors of the product.`

### Tip 2. 조명은 장비가 아니라 효과로 쓴다
- **왜**: "large softbox positioned close to the subject"라고 쓰면 화면 안에 소프트박스를 그린다(두 번 그렇게 나왔다).
- **어떻게**: `lit by broad diffused soft light`, `crisp hard-edged cast shadows`처럼 효과만. 그리고 항상 `ALL light sources are OUTSIDE the frame`.

### Tip 3. 품질 단어와 필름 문구는 뺀다
- **왜**: hyperrealistic·sharp·4K·upscale은 효과가 없고, analog film·Kodak Portra·film stock·lifted blacks·lens softness는 색을 끌고 간다. 필름 문구를 뺀 컷이 눈으로 더 나았다.
- **어떻게**: 필름 느낌은 마지막에 사람이 그레인으로 낸다(Camera Raw 그레인 25 / 크기 25 / 거칠음 50).

### Tip 4. 실내 제품 컷 표준 블록
- **왜**: 단색 배경 위에 제품·개가 선명한 그림자와 함께 서는, 광고 같은 사진이 목표다.
- **어떻게**: Leica 50mm f/6, 작은 하드 스트로보 1등(디퓨저 없음, 높고 카메라 왼쪽), 앰비언트 필 -1.5스톱, 5200-5600K.

### Tip 5. 크기는 글이 아니라 그림으로 잡는다
- **왜**: 프롬프트의 cm·비율 지시는 거의 무시됐다(결과 폭 0.98-1.08배).
- **어떻게**: 기준 사진을 레퍼로 넣거나, 목표 크기의 회색 자리를 칠해 그 안에 그리게 하고 분할 마스크(SAM)로 그 부분만 되붙인다.
- **우리 예시**: 소형견 스카프를 "작게"라고 써도 안 줄어들어서, 목에 회색 띠를 칠한 사진을 넣었더니 맞았다.

## B. 생성·편집 운영

### Tip 6. 컷당 3장 이상 뽑아 고른다
- **왜**: 같은 프롬프트 안의 시드 차이가 조리개·문구·해상도 같은 변수 효과보다 컸다.
- **어떻게**: 변수 비교는 한 번에 하나, 조건당 4장. 운용은 컷당 3-4장 뽑아 고르기.

### Tip 7. 기본은 2K, 4K는 업스케일로
- **왜**: 4K 생성은 털 낱가닥 선명도를 뚜렷이 늘리지 못했고, 폭 1000px 실사용에서 차이가 없었다. 재생성은 확정 컷을 재현하지 못한다.
- **어떻게**: 2K로 생성 → 확정 컷만 2배 업스케일. 4K는 인쇄·확대 크롭용.

### Tip 8. 편집의 편집은 하지 않는다
- **왜**: AI 생성물을 거듭 편집하면 경계가 뭉개진다(세대 손실).
- **어떻게**: 가장 좋은 원본에서 한 번에. 수정이 쌓이면 지시를 합쳐 원본에서 다시 한 번. 색·조명 변경이 두 번 넘으면 새로 생성.
- **우리 예시**: 스카프만 고칠 때는 전체 재생성보다 "수정 대상 외 전부 유지" 단일 편집이 안정적이었다. 승인된 사진은 마스크 편집으로만 고친다.

### Tip 9. 레퍼는 줄여서 넣는다
- **어떻게**: 장변 1536px(원본 그대로 넣었다가 타임아웃이 났다). 재질·프린트 미세 편집이면 베이스만 2048px.

### Tip 10. 레퍼의 배경은 결과로 샌다
- **왜**: 회색 스튜디오 마네킹 사진을 넣으면 회색 기와 플랫 조명이 따라온다.
- **어떻게**: 제품 레퍼는 흰 바탕 누끼로 넣고, 구조 레퍼는 컷과 **같은 각도 1장**. 제품 단독 누끼 1장을 더하면 무늬 정확도가 올라간다.

## C. 후처리

### Tip 11. 후처리 순서를 고정한다
1. 2K 생성(`scripts/generate_runner.py`로 여러 모델을 한 번에 돌려 나란히 비교, 먼저 `--dry-run`)
2. 미드톤 커브(Tip 12)
3. 배경 정리 - 근백색 스튜디오 배경일 때만(Tip 13)
4. 업스케일 - 마지막에 한 번. 디테일을 지어내는 업스케일은 얼굴이 바뀌니 사람이 확인한 뒤에
5. 사람 마감: 그레인

### Tip 12. 대비는 미드톤에만 준다
- **왜**: 선형 대비(×1.10)는 암부를 뭉개고 채도를 15% 밀었다.
- **어떻게**: 휘도 0.35-0.85 구간에만 +12%, 휘도 채널에만 적용해 채도를 건드리지 않는다. `scripts/postprocess_background.py`에 들어 있다.

### Tip 13. 배경 마스크는 휘도 + 채도 두 조건으로
- **왜**: 휘도만 보면 연한 유채색 제품의 가장자리가 배경으로 오인돼 블러가 번진다.
- **어떻게**: 휘도 0.72-0.99 AND 채도 22 미만, 테두리에서 연결된 영역만, 19px 침식. 검증은 배경 패치 고주파 잔차 표준편차 1.0 이하.
- **우리 예시**: 유채색 배경과 실외 컷에는 쓰지 않는다(하늘·모래 하이라이트가 뭉개진다). 하드 섀도가 지워지지 않았는지 꼭 본다.

### Tip 14. 인쇄로 넘길 때는 '모드'가 아니라 '프로필로 변환'
- **왜**: '이미지 > 모드 > CMYK'로 바꾸면 sRGB가 넓게 읽혀 주황·노랑이 과하게 쨍해진다.
- **어떻게**: sRGB 확인 → '편집 > 프로필로 변환'(인쇄소 CMYK, 의도 '지각', 검정점 보정) → TIFF·PSD에 ICC 프로필 포함 저장. 인쇄용 최종 PDF는 사람이 직접 뽑는다.

## D. 메타포 극사실 (AI 콘텐츠 주 컨셉)

### Tip 15. 'sun'과 'sky'를 쓰지 않는다
- **왜**: 'sun'을 쓰면 화면에 해가 그려져 바로 야외 사진이 된다. 우리가 원한 건 야외도 스튜디오도 아닌 비현실적인 공간이다. "주변을 어둡게"라고 쓰면 반대로 어두운 스튜디오 배경이 깔린다.
- **어떻게**: `hard direct light from the front-top`처럼 빛으로만. 화면은 물질(가닥·잎·천)로 채우고 코발트 같은 단색은 그 틈의 평평한 색면으로. 원근이 필요한 컷(수면·물가선)은 컷마다 따로 고른다.

### Tip 16. 카메라를 기울이고, 가운데에 두지 않는다
- **왜**: 정면·대칭·전신 가운데 배치는 '반려견 초상화'가 된다.
- **어떻게**: 땅에서 올려다보거나 위에서 내려다보는 기운 화면, 몸이 사선으로 가로지르고 가장자리에서 잘림, 렌즈 바로 앞 큰 전경이 주인공을 가림(앞·중간·뒤 세 겹). 렌즈는 접사 90-150mm, 옆얼굴 85-135mm, 올려다보기 20-28mm.
- **우리 예시**: plane·flat·parallel·lying·overhead·top view·backdrop은 배경지 위 플랫레이를 부른다. 쓰지 않는다.

### Tip 17. 캐릭터 견은 실사 사진만 참고로
- **왜**: AI가 만든 그림을 참고로 넣으면 그 질감이 옮겨 와 털이 뭉친다. 여러 생성 모델이 같은 방향으로 틀리면 모델이 아니라 입력 문제다.
- **어떻게**: 실사 2-3장(한 장에 한 마리, 얼굴이 크게, 누끼 안 딴 원본). AI 결과물을 다시 참고나 학습 자료로 넣지 않는다.
- **우리 예시**: 털 묘사 `near-white scruffy coat: a soft dense undercoat with long, fine, slightly coarse guard hairs that stick out loosely in every direction, never combed or grouped into bundles`. 모델들은 '솜털'이라 했지만 실사 접사를 보니 겉털이 거칠었다. 최종 판정은 실물 사진으로.

### Tip 18. 실이 몸을 감지 않게 한다
- **왜**: 묶인 개로 읽힌다.
- **어떻게**: 실은 옷만 꿰거나 공중에 흐르게. `--no rope, tied, wrapped`. 포즈는 고개를 젖힘·대각선으로 기움·돌아봄처럼 개가 실제로 하는 몸짓. 네 발로 가만히 선 개, 뒷발로 선 개는 쓰지 않는다.

### Tip 19. 변신은 생성 모델에 맡기지 않는다
- **왜**: 모프를 시키면 재료가 마법 빛·가루로 바뀐다.
- **어떻게**: 정지 키 프레임 + 매치컷. 변신 재료는 실제 실·원단처럼. 서로 다른 재료를 같은 곡선으로 잇는다(털의 S자 = 실의 S자 = 옷 주름).
- **우리 예시**: 영상 프롬프트는 해부 묘사(혀·입·손) 대신 상황 한 문장. 첫·끝 프레임에 배경 물체를 같은 자리에 두면 멈춘 듯 보여서 끝 프레임에서 옮기고 물체마다 움직임을 한 줄씩 적었다. 초안은 저해상도로 동작만 보고, 고른 것만 고해상도로 다시.

### Tip 20. 사양형 프롬프트 틀 (괄호만 바꾼다)
```
[The attached photos show the real dog (same dog in all photos). Keep this exact dog: face shape, eyes, nose, real coat texture and near-white color. Ignore the background, collar and hand in the photos.]
[Extreme close-up / macro / low-angle ...] of [털 묘사], [동작·표정]. [사물·변신 장치 하나]. Background: no open sky; [물질: scarlet strands, leaves, linen ...] fill the frame, [색면: cobalt blue] only in small flat gaps between them, no horizon, no clouds. Light: a single small, hard, high light from the front-top, crisp shadow edges, small point catchlight, grazing the fur tips so they glow. [short telephoto 100mm, f/2.8]: [초점 부위] tack sharp, the rest softly out of focus. Tone: rich, fairly dark saturated midtones; warm cream-gold highlights that never clip to pure white; strong [주색] vs [배경색] contrast; smooth clean finish, no grain, no haze. Tight crop: [채울 부위] fill the vertical frame, cropped by the edges. No text.
```

## E. Midjourney

### Tip 21. 「사선 겹침」 레시피
- **이름 뜻**: **사선**(카메라를 땅이나 머리 위에 두고 기울여 몸이 화면을 사선으로 가로지르고 가장자리에서 잘림) + **겹침**(렌즈 앞 전경 - 주인공 - 빽빽한 뒤 물질, 세 겹이 서로 가리고 색면은 틈으로만).
- **세팅**: `--ar 9:16 --raw --s 90 --chaos 8`, 스타일 참조 없음. `--s 250`에 구도 낱말이 겹치면 일러스트·아르누보로 샌다. 모델견 실사 3장 + 제품 실촬영 2장을 '프롬프트에 첨부'로.
- **순서**: ① 머리 `Create a completely new real fine art fashion editorial photograph of this exact dog: …` ② **카메라 위치 한 문장을 맨 앞에**(뒤로 가면 정면 초상이 된다) ③ 몸짓 하나 + 상대 물체 ④ 옷·제품 물성 ⑤ 렌즈 앞 전경 `right in front of the lens, huge and blurred` ⑥ 뒤 물질 + 틈의 색면 ⑦ 빛 `Hard direct light from the front-top, strong contrast, bright cream-white fur, crisp dark shadows, rich dark [주색] midtones, medium format` ⑧ --no.
- **--no 고정**: `text, logo, leash, harness, rope, tied, people, pavement, floor, wall, empty space, centered, symmetrical, flat lay, lying down, sun, sky, horizon, grass, studio, backdrop, illustration, painting, CGI, anime`.
- **잘 통한 카메라 문장**: `Extreme close-up from a low side angle, 100mm macro, tilted frame: half of its face emerges between enormous … petals` / `Telephoto 135mm, shot through a gap in glossy … leaves that blur across most of the frame` / `Low angle from below and to the side, 24mm: rears up with both front paws resting on a thick branch`.
- **우리 예시**: 글이 길면(파라미터 포함 약 1,150자 이상) 미드저니가 줄여 쓰며 `this exact dog`을 `a shaggy dog`으로 바꿨다.

### Tip 22. 정물은 사물의 '볼거리'부터 찾는다
- **왜**: 사물마다 빛을 받았을 때의 볼거리가 다르다(예: 유리는 통과한 빛이 바닥에 만드는 무늬).
- **어떻게**: ① 후보마다 '왜 이 사물인가' 한 줄 ② 빛을 받으면 무엇이 보이는지 → 배경·빛·구도를 거기에 맞춤 ③ 실물 사진 첨부 ④ 배경 → 빛 → 구도 순으로 한 번에 하나만 바꿔 4장씩 ⑤ 1번 컷이 정해지면 `--sref <url> --sw 60`으로 캐러셀 나머지. 4:5, `--raw --s 100`, 900자 안쪽.
- **우리 예시**: 미드저니는 브랜드 색을 정확히 내지 못할 때가 있어 색은 사람이 보정한다.
