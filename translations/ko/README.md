<!-- synced-to: ../../README.md sha256:8ef9cd7be667c46ffdd95f5ee9f614314fb5b8f4b3e90f52e1187f52042f7ffa -->

> 이 문서는 [영문 원본](../../README.md)의 한국어 번역본입니다. 차이가 있을 경우 영문본을 기준으로 합니다.

<div align="center">

<img src="../../public/icons/brand-mark.svg" width="88" alt="AstraV Gacha 엠블럼">

# AstraV Gacha

**모바일 우선 오픈소스 VTuber 픽셀 아트 가챠 & 카드 컬렉션 웹 게임**

[English](../../README.md) · [简体中文](../zh-CN/README.md) · [日本語](../ja/README.md) · **한국어** · [Français](../fr/README.md)

[![Code License: MIT](https://img.shields.io/badge/code-MIT-3DA639?style=flat-square)](../../LICENSE)
[![Assets License: CC BY-NC-SA 4.0](https://img.shields.io/badge/assets-CC%20BY--NC--SA%204.0-EF9421?style=flat-square)](../../LICENSE-ASSETS.md)
[![Live](https://img.shields.io/badge/play-vgacha.tcrn--platform.com-0b6b65?style=flat-square)](https://vgacha.tcrn-platform.com/)
[![CI](https://img.shields.io/github/actions/workflow/status/tpmoonchefryan/AstraV-Gacha/verify.yml?style=flat-square&label=verify)](https://github.com/tpmoonchefryan/AstraV-Gacha/actions/workflows/verify.yml)

[바로 플레이](https://vgacha.tcrn-platform.com/) · [스크린샷](#screenshots) · [플레이 방법](#how-to-play) · [수록 버튜버 목록](./ROSTER.md) · [로컬 개발](#local-development) · [셀프 호스팅](#self-hosting) · [라이선스](#license)

</div>

---

## 소개

**AstraV Gacha**는 [Einzbern](https://github.com/tpmoonchefryan/einzbern) + [Mana Orchestrate](https://github.com/tpmoonchefryan/mana-orchestrate) 프레임워크 아래 전 과정을 LLM이 개발한 비영리·무료·모바일 우선 VTuber 픽셀 아트 가챠 및 카드 컬렉션 웹 게임입니다.

React, TypeScript, Vite, HTML5 Canvas, Web Audio로 제작되었으며 오프라인 플레이가 가능한 정적 PWA로 브라우저에서 완전히 동작합니다. 모든 진행 상황과 도감, 설정은 사용자의 기기에만 저장되며 계정 가입, 유료 결제, 추적 스크립트가 전혀 없습니다.

| 수록 버튜버 | 의상 수 | 진영 풀 | 게임 내 언어 | 실행 방식 |
| :---: | :---: | :---: | :---: | :---: |
| `649`명 | `1,652`벌 | `5`개 진영 | `zh · en · ja · ko` | `100% 클라이언트 PWA` |

> [!IMPORTANT]
> **비공식·비영리 팬 프로젝트입니다.** AstraV Gacha는 어떠한 VTuber 본인, 소속사, 운영사 또는 플랫폼과도 공식 제휴·후원·승인 관계가 없습니다. 모든 캐릭터 이름, 그룹명 및 상표권은 각 정당한 권리자에게 귀속됩니다. 이 저장소와 콘텐츠 릴리스에 포함된 코드, 픽셀 스프라이트, 아이콘, 합성 사운드 및 게임 문구는 모두 본 프로젝트의 창작물입니다.

---

<a id="screenshots"></a>

## 스크린샷

| 뽑기 스튜디오 (호일 팩 개봉) | 카드 공개 (UR 픽셀 디오라마) |
| :---: | :---: |
| <img src="../../screenshots/draw-studio.png" width="460" alt="AstraV Gacha 뽑기 스튜디오"> | <img src="../../screenshots/card-reveal.png" width="460" alt="AstraV Gacha UR 카드 공개"> |
| **도감 (버튜버별 / 전체 카드)** | **상점 (15분 무료 마켓 & 진영 포인트 교환)** |
| <img src="../../screenshots/collection.png" width="460" alt="AstraV Gacha 도감"> | <img src="../../screenshots/shop.png" width="460" alt="AstraV Gacha 상점"> |

---

<a id="how-to-play"></a>

## 플레이 방법

1. **무료 팩 수령**
   - **정기 보급**: **5분마다** 무료 기본 팩이 충전됩니다(최대 **30팩** 누적).
   - **15분 무료 마켓**: **15분마다** 무작위 무료 팩 **6칸**(기본·고급·희귀 등급, 진영·소속·전체 풀)이 새로고침됩니다.
2. **팩 개봉 및 카드 감상**
   - **뽑기** 화면에서 팩을 고르고 필요 시 성별 필터를 적용해 **1회** 또는 **10연속**으로 개봉합니다.
   - 드래그 또는 탭으로 호일 팩을 뜯고, 3D 틸트(모바일 자이로 시차 선택 가능)와 희귀도별(`N` / `R` / `SR` / `SSR` / `UR`) 연출 및 Web Audio 효과음을 감상할 수 있습니다.
   - 모든 카드는 실시간 48×48 픽셀 디오라마, 의상 변형(SR 이상 70% 확률로 추가 의상 등장), 나이·데뷔 시기, 활동, 배경, 6대 능력치 레이더 차트, 1인칭 소원, 무작위 재능을 담아 생성됩니다.
3. **진영 포인트 획득·교환 및 오시 지정 뽑기**
   - 카드를 뽑을 때마다 희귀도에 따라 **XP**와 해당 **진영 포인트**(`N: 1`, `R: 2`, `SR: 4`, `SSR: 8`, `UR: 16`)가 적립됩니다.
   - **상점**에서 진영·소속·**오시 지정 팩**(최고 스페셜 등급, 대량 구매 지원)으로 교환하거나 두 진영 간 포인트를 **2:1**로 전환할 수 있습니다.
   - **업적** 달성 시 XP가 자동 지급되며, 레벨업마다 보상 팩이 주어지고 **SR / SSR / UR** 행운 보너스가 점진적으로 올라갑니다.
4. **도감 관리·공유·오프라인 플레이**
   - **도감**에서 **버튜버별** 또는 **전체 카드** 보기(페이지당 20개)를 전환하고, 4개 언어로 검색하거나 즐겨찾기, 고해상도 PNG 공유 카드 저장, 친구에게 보낼 **기프트 코드** 생성 및 수령이 가능합니다.
   - 방송 중에는 **프로필**에서 **스트리머 모드**를 켤 수 있으며, 압축 세이브 내보내기/가져오기로 기기 간 이동을 하거나 전체 진영 샤드를 내려받아 완전히 오프라인으로 플레이할 수 있습니다.

---

## 수록 버튜버 목록

AstraV Gacha에는 5개 기본 진영 풀에 걸쳐 **649명의 VTuber**와 **1,652벌의 의상**이 수록되어 있습니다:

| 진영 | 수록 인원 | 의상 수 |
| --- | ---: | ---: |
| 니지산지 (NIJISANJI / VirtuaReal) | 431 | 932 |
| 홀로라이브 프로덕션 (hololive production) | 120 | 414 |
| 브이스포! (VSPO!) | 37 | 129 |
| psplive | 39 | 104 |
| Stardust (번성) | 22 | 73 |

진영별 전체 수록 목록(스트리머 모드 비표시 항목 안내 포함)은 [**translations/ko/ROSTER.md**](./ROSTER.md)에서 확인할 수 있습니다.

---

<a id="local-development"></a>

## 로컬 개발

### 사전 요구 사항

- **Node.js** `24.16+`
- **pnpm** `10.12.1`

### 로컬 실행

```sh
pnpm install --frozen-lockfile
pnpm dev
```

최초 `pnpm dev`, `pnpm test`, `pnpm build` 실행 시 [`release/content.lock.json`](../../release/content.lock.json)에 고정된 공개 런타임 콘텐츠 아카이브를 자동으로 다운로드하고 SHA-256 무결성을 검증한 뒤 로컬 캐시를 재사용합니다.

오프라인 환경에서는 `ASTRAV_CONTENT_ARCHIVE` 환경 변수에 로컬 `runtime-content.json.gz` 경로를 지정하세요:

```sh
ASTRAV_CONTENT_ARCHIVE=/path/to/runtime-content.json.gz pnpm build
```

### 검증 및 테스트

```sh
# TypeScript 타입 검사
pnpm run typecheck

# 단위 테스트 (Vitest)
pnpm test

# 프로덕션 빌드 및 Service Worker 매니페스트 생성
pnpm build

# 모바일·크로스 브라우저 회귀 테스트 (Playwright: Chromium + WebKit)
pnpm exec playwright-core install chromium webkit
pnpm run test:mobile
```

---

<a id="self-hosting"></a>

## 셀프 호스팅

`pnpm build` 실행 시 `dist/`에 독립 실행 가능한 정적 사이트가 생성되며 Cloudflare Workers / Pages, Nginx, Caddy 등 모든 정적 호스팅에 바로 배포할 수 있습니다.

### Docker (Nginx)

저장소에 포함된 [`deploy/Dockerfile`](../../deploy/Dockerfile)과 [`deploy/nginx.conf`](../../deploy/nginx.conf)를 사용할 수 있습니다:

```sh
pnpm build
docker build -f deploy/Dockerfile -t astrav-gacha .
docker run --rm -p 8080:80 astrav-gacha
```

권장 캐시 헤더([`public/_headers`](../../public/_headers) 및 [`deploy/nginx.conf`](../../deploy/nginx.conf)에 반영됨):

- `/assets/*`, `/content/v*/**`: `public, max-age=31536000, immutable`
- `/index.html`, `/sw.js`, `/sw-manifest.json`, `/manifest.webmanifest`, `/content/index.json`: `no-cache, must-revalidate`

---

## 프로젝트 구조

```text
.
├── public/           # PWA 매니페스트, 아이콘, Service Worker, 정적 헤더/리다이렉트
├── screenshots/      # 주요 화면 미리보기 이미지
├── src/
│   ├── audio/        # Web Audio 절차적 효과음 합성기
│   ├── components/   # 카드, 호일 팩, 다이얼로그, 공유 이미지 내보내기
│   ├── engine/       # 가챠 확률, 경제·업적, 필터, 세이브/기프트 코덱
│   ├── i18n/         # 4개 언어 UI 사전 및 캐릭터 이름 해석
│   ├── lib/          # 버전 관리된 진영 샤드 온디맨드 로더 및 타입 정의
│   ├── pages/        # 뽑기, 상점, 도감, 업적, 프로필 화면
│   ├── render/       # 48×48 픽셀 디오라마 렌더러, 레이아웃, PNG 내보내기
│   ├── shell/        # 앱 셸, 테마, 오디오, 자이로 컨텍스트
│   └── styles/       # 스타일시트
├── scripts/          # 런타임 콘텐츠 다운로드/검증, SW 매니페스트 생성, 테스트 러너
├── release/          # 콘텐츠 락 파일 및 Cloudflare Worker 패키징 스크립트
├── tests/            # Playwright (Chromium / WebKit) 브라우저 회귀 테스트
├── translations/     # 다국어 루트 문서 번역본 (zh-CN, ja, ko, fr)
└── deploy/           # 범용 Docker + Nginx 정적 호스팅 설정
```

---

## 개인정보 및 커뮤니티 문서

AstraV Gacha의 모든 저장 데이터는 사용자의 브라우저(`localStorage`, IndexedDB, Cache Storage)에만 보관되며 어떤 서버로도 개인정보를 전송하지 않습니다.

- [수록 버튜버 목록 (`translations/ko/ROSTER.md`)](./ROSTER.md)
- [기여 가이드 (`translations/ko/CONTRIBUTING.md`)](./CONTRIBUTING.md)
- [행동 강령 (`translations/ko/CODE_OF_CONDUCT.md`)](./CODE_OF_CONDUCT.md)
- [보안 정책 및 권리자 문의 (`translations/ko/SECURITY.md`)](./SECURITY.md)
- [개인정보 처리방침 (`translations/ko/PRIVACY.md`)](./PRIVACY.md)
- [변경 이력 (`CHANGELOG.md`)](../../CHANGELOG.md)

---

<a id="license"></a>

## 라이선스

코드와 에셋은 분리되어 라이선스가 적용됩니다:

- **소스 코드, 설정 및 문서 텍스트**: [MIT License](../../LICENSE)
- **프로젝트가 창작한 시각·오디오·패키징 게임 콘텐츠 에셋**: [CC BY-NC-SA 4.0](../../LICENSE-ASSETS.md)
- **서드파티 고지 및 상표권 경계**: [`NOTICE`](../../NOTICE) · [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md)
