# 배당설계 — 운영·배포 안내

월배당 ETF 세후 현금흐름 **무료 웹 계산기**입니다. 판매 상품 없이 **광고(애드센스·애드핏) + 제휴(쿠팡 파트너스)** 만으로 운영합니다.
이 문서는 **사이트를 올리고, 광고·제휴를 붙이고, 다음에 무엇을 바꾸면 되는지**만 다룹니다. 수익 계획은 `launch_plan.md`에 있습니다.

---

## 1. 폴더 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 계산기 본체 (① 현금흐름 ② 목표 역산 ③ 계좌 비교 ④ 세금 체크) + 광고 2곳 + 제휴 도서 + 읽을거리 |
| `guide.html` | 세금 기준 롱폼 콘텐츠 (목차·표 4개·FAQ 11개·`FAQPage` JSON-LD·광고 3곳) |
| `about.html` | 운영자 소개 + **광고·제휴 운영 원칙**(`#operation`) |
| `privacy.html` | 개인정보처리방침 (광고·제휴 쿠키 조항) |
| `assets/style.css` | 디자인. 외부 폰트·CDN 없음 |
| `assets/app.js` | 계산 엔진. 서버·외부 API 없음 |
| `assets/og-card.png` | 공유 카드 이미지 1200×630 |
| `robots.txt`, `sitemap.xml` | 검색엔진 등록 |
| `screenshots/` | PC 1280px·모바일 390px 렌더링 캡처 |
| `content/blog_posts.md` | 네이버 블로그 초안 3편 (정호 님이 직접 발행) |

> `product/`(크몽 판매용 시트·등록 문구·썸네일)는 2026-12-12 개편에서 배포 폴더 밖 `zero_capital_startup_archive/kmong/`으로 옮겼습니다. 사이트에는 포함되지 않습니다.

---

## 2. 로컬에서 확인하기

```bash
cd zero_capital_startup
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 접속
```

파일을 직접 열어도(`index.html` 더블클릭) 계산은 되지만, 상대 경로 문제로 스타일이 깨질 수 있으니 위 방법을 권합니다.

---

## 3. 배포 (5분, 1회)

### 3-1. GitHub Pages

1. **github.com** 로그인 → 오른쪽 위 `+` → **New repository**
2. Repository name: `baedang` / **Public** → Create
3. **uploading an existing file** 클릭 → 아래 파일·폴더를 통째로 드래그
   - `index.html`, `guide.html`, `about.html`, `privacy.html`, `robots.txt`, `sitemap.xml`
   - `assets/` 폴더 (og-card.png 포함)
   - `content/`, `screenshots/`, `launch_plan.md`, `README.md`는 **올리지 않아도 됩니다** (공개하고 싶지 않다면 반드시 제외)
4. **Commit changes**
5. **Settings → Pages** → Source: `Deploy from a branch` → Branch: `main`, 폴더: `/ (root)` → **Save**
6. 1~2분 뒤 `https://<깃허브아이디>.github.io/baedang/` 접속

> 저장소 이름이 `baedang`이 아니면 `sitemap.xml`·`robots.txt`의 주소를 그에 맞게 고치세요.

### 3-2. Cloudflare Pages (GitHub 계정 없이)

1. **dash.cloudflare.com** 로그인 → Workers & Pages → Create → **Pages** → **Upload assets**
2. 사이트 파일만 드래그 → **Deploy site**
3. `https://<프로젝트명>.pages.dev` 발급

### 3-3. 배포 직후 바꿀 것 (3곳)

| 파일 | 찾을 문자열 | 바꿀 내용 |
|---|---|---|
| `index.html`, `guide.html`, `about.html`, `privacy.html` | `ttljeong010@naver.com` | 실제 문의 메일 주소 |
| 모든 `.html`의 `<link rel="canonical">`, `og:url`, `og:image` | `https://baedang-lab.github.io/baedang/` | 실제 배포 주소 |
| `sitemap.xml`, `robots.txt` | `https://baedang-lab.github.io/baedang/` | 실제 배포 주소 |

---

## 4. 광고 붙이기 (애드센스 / 애드핏)

광고 지면은 **이미 HTML에 자리와 주석이 들어가 있습니다.** 승인 전에는 "AD" 표시가 붙은 하우스 광고가 그 자리를 채워 레이아웃이 깨지지 않습니다.

### 4-1. 애드센스

1. `adsense.google.com` 가입 → 사이트 주소 입력 → **사이트 소유권 확인**(`<head>`에 스크립트 1줄 또는 ads.txt)
2. 승인 뒤 아래 두 가지를 합니다.

**① `<ins>` 코드 삽입** — 각 광고 지면 주석 안에 예시가 있습니다.

```html
<!-- 광고 지면 · 상단 (index-top) -->
<ins class="adsbygoogle" style="display:block"
     data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
     data-ad-slot="1234567890"
     data-ad-format="auto" data-full-width-responsive="true"></ins>
<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
```

**② 하우스 광고 블록 삭제** — 바로 아래 `.house-ad` 링크 한 덩어리를 지웁니다.

광고 지면 위치:

| 파일 | 지면 이름 | 위치 |
|---|---|---|
| `index.html` | `index-top` | 히어로 아래 (탭 위) |
| `index.html` | `index-bottom` | 제휴 영역 아래 |
| `guide.html` | `guide-top` | 목차 아래 |
| `guide.html` | `guide-mid` | 3번 항목(금융소득) 아래 |
| `guide.html` | `guide-bottom` | 근거 상자 아래 |

3. **`ads.txt`** 를 사이트 루트에 추가하면 수익 손실을 막을 수 있습니다(애드센스가 알려 주는 `google.com, pub-XXXX, DIRECT, f08c47fec0942fa0` 한 줄).

### 4-2. 카카오 애드핏 (선택)

```html
<ins class="kakao_ad_area" style="display:none;"
     data-ad-unit="DAN-XXXXXXXX" data-ad-width="320" data-ad-height="100"></ins>
<script src="//t1.daumcdn.net/kas/static/ba.min.js" async></script>
```

애드센스와 같은 지면에 겹쳐 넣지 말고, 지면을 나눠 배치하세요(예: 상단=애드센스, 하단=애드핏).

### 4-3. 지켜야 할 것

- **클릭 유도 문구 금지** ("광고를 눌러 주세요" 등) — 계정 정지 사유
- 광고와 본문을 시각적으로 분리 (지금 구조가 그렇습니다)
- `privacy.html`에 광고·쿠키 조항 유지 (반영됨)

---

## 5. 제휴(쿠팡 파트너스) 붙이기

> **2026-12-12 완료.** 도서 3권은 파트너스에서 발급한 실제 단축 링크로 교체되어 `index.html`·`guide.html`에 들어가 있고, GitHub에도 반영했습니다. 아래는 도서를 바꿀 때 쓰는 절차입니다.

1. `partners.coupang.com` 로그인 → **링크 생성 > 상품 링크**에서 책 검색 → 상품 선택 → **링크 생성**
2. `index.html`·`guide.html`의 `.book` 링크 3개 `href`를 파트너스 단축 링크로 교체

```html
<!-- 전 -->
<a class="book" href="https://www.coupang.com/np/search?q=..." target="_blank" rel="sponsored noopener">

<!-- 후 -->
<a class="book" href="https://link.coupang.com/a/abc123" target="_blank" rel="sponsored noopener">
```

3. `rel="sponsored noopener"`는 **그대로 두세요.** (검색엔진에 제휴 링크임을 알리는 표시)
4. 고지 문구(`.affiliate-note`)와 `about.html#operation`, `privacy.html` 4항은 지우지 마세요. **쿠팡 파트너스 약관상 필수**입니다.
5. 도서를 바꿀 때는 표지 텍스트(`.book-cover`)·제목·저자·추천 이유도 함께 고칩니다.

---

## 6. 새 SEO 페이지 추가하기

`guide.html`을 복제해 아래만 바꾸면 새 페이지가 됩니다.

1. `<title>`, `description`, `keywords`, `canonical`, `og:*` — 새 키워드에 맞게
2. `application/ld+json`의 `headline`·`description`·`mainEntityOfPage`·`FAQPage` 질문
3. 본문 (TOC → 표 → FAQ → 근거 순서 유지)
4. `sitemap.xml`에 URL 추가 + `lastmod` 갱신
5. `index.html`의 `.readmore-grid`에 카드 1장 추가(내부 링크)

**페이지당 체크리스트**

- [ ] 광고 지면 2곳 이상 (주석 예시 그대로)
- [ ] 제휴 영역 1곳 (고지 문구 포함)
- [ ] 내부 링크 3개 이상 (`index.html`, `guide.html`, 다른 글)
- [ ] `FAQPage` JSON-LD와 본문 Q&A가 일치
- [ ] 모바일 390px에서 가로 스크롤 없음

---

## 7. 유지보수

### 매년 1월 (세법 변경)

| 위치 | 상수 | 2026년 값 |
|---|---|---|
| `assets/app.js` 상단 | `TAX_KR` | 0.154 |
| | `TAX_US` | 0.15 |
| | `ISA_TAX` | 0.099 |
| | `PENSION_PAYOUT` | 0.055 |
| | `PENSION_ANNUAL_LIMIT` | 9000000 |
| | `FIN_INCOME_LIMIT` | 20000000 |
| | `HEALTH_LIMIT` | 10000000 |
| `guide.html` | 세율 표, 확인 날짜 | — |
| `guide.html`의 `dateModified` | JSON-LD | — |

### 수시

- 애드센스 정책 메일 확인 (위반 경고는 48시간 안에 조치)
- 쿠팡 파트너스 링크 만료·상품 품절 확인 (분기 1회)
- 죽은 링크 점검

---

## 8. 검증 이력

### 2026-12-12 (웹 단독 수익화 개편 후 재검증)

- **렌더링**: 헤드리스 Chromium(chromium-headless-shell 160.0.8195.19, Playwright)으로 PC 1280×900·모바일 390×844에서 `index.html`·`guide.html`·`about.html`·`privacy.html` 4쪽 확인
- **콘솔 오류 0건 / 페이지 예외 0건 / 실패한 요청 0건** (8회 렌더링 전부)
- **가로 스크롤 없음** — document scrollWidth = viewport (1280/1280, 390/390)
- **깨진 이미지 0개**, `href` 없는 링크 0개, 내부 앵커 링크 전부 존재
- **계산 교차검증**: 1억원·분배율 6%·일반계좌·재투자 해제 → 월 세후 **423,000원**, 연 세전 6,000,000원 — `guide.html` 예시 표와 일치
- **탭 4개 전환**·종목 추가/삭제·계좌 전환(일반→ISA) 모두 정상 동작
- **구조화 데이터**: `index.html` WebApplication, `guide.html` Article + BreadcrumbList + FAQPage(11문항) — JSON 파싱 통과
- 화면 캡처: `screenshots/` (desktop-01, desktop-05~07, mobile-01, mobile-05~07 + `-full` 전체 캡처)

### 이전 이력 (2026-12-12 오전, 크몽 시트 포함 버전)

- 문법 검사 통과, 13개 계산 시나리오 확인, 시트 수식 6시트 검증 — 해당 시트는 현재 아카이브로 이동
