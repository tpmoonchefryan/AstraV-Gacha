<!-- synced-to: ../../CONTRIBUTING.md sha256:b7694e43ddbec229f11cce20f18a511e66acaa1b39586c4a41271928fe6295a3 -->

> 이 문서는 [영문 원본](../../CONTRIBUTING.md)의 한국어 번역본입니다. 차이가 있을 경우 영문본을 기준으로 합니다.

# 기여 가이드

[English](../../CONTRIBUTING.md) · [简体中文](../zh-CN/CONTRIBUTING.md) · [日本語](../ja/CONTRIBUTING.md) · **한국어** · [Français](../fr/CONTRIBUTING.md)

**AstraV Gacha**에 기여해 주셔서 감사합니다! Issue나 Pull Request를 열기 전에 아래 안내를 확인해 주세요.

## 행동 강령

이 저장소의 모든 참여 활동은 [행동 강령](./CODE_OF_CONDUCT.md)을 따릅니다.

## 기여할 수 있는 영역

- **버그 수정 및 모바일 UX 개선** (Chromium, Safari/WebKit, 터치 조작감, 접근성)
- **픽셀 렌더러 개선** (`src/render/pixel-diorama-core.ts`)
- **UI 및 문서 현지화** (앱 UI는 `zh`, `en`, `ja`, `ko` 지원; 루트 문서는 `en`, `zh-CN`, `ja`, `ko`, `fr` 5개 언어 지원)
- **테스트 및 성능 개선** (Vitest 단위 테스트, Playwright 브라우저 회귀 테스트)
- **콘텐츠 피드백** (픽셀 스프라이트 정확도, 표기 또는 번역 수정은 [Content Feedback](../../.github/ISSUE_TEMPLATE/content_feedback.yml) 템플릿 사용)

## 개발 환경 설정

1. 이 저장소를 포크하고 `main`에서 작업 브랜치를 생성합니다.
2. **Node.js 24.16+** 및 **pnpm 10.12.1**이 설치되어 있는지 확인합니다.
3. 의존성을 설치하고 개발 서버를 실행합니다:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

최초 실행 시 `pnpm dev`는 `release/content.lock.json`에 지정된 공개 런타임 콘텐츠 아카이브를 자동으로 다운로드 및 검증합니다.

## Pull Request 제출 전 검증

로컬에서 아래 검사를 모두 통과시켜 주세요:

```sh
pnpm run typecheck
pnpm test
pnpm build
pnpm exec playwright-core install chromium webkit
pnpm run test:mobile
```

## 5개 언어 문서 동기화 정책

사람이 읽는 루트 문서(`README`, `CONTRIBUTING`, `CODE_OF_CONDUCT`, `SECURITY`, `PRIVACY`, `ROSTER`)는 5개 언어로 유지 관리됩니다:

- 영문판(`*.md`)이 공식 기준 문서입니다.
- 각 언어 번역본은 `translations/zh-CN/`, `translations/ja/`, `translations/ko/`, `translations/fr/` 디렉터리에 동일한 파일명으로 배치되며, 상단에 영문 원본과 일치하는 `<!-- synced-to: ../../<FILE> sha256:<HEX> -->` 다이제스트가 포함됩니다.

영문 루트 문서를 수정할 경우 동일한 Pull Request에서 4개 번역본과 `synced-to` SHA-256을 함께 갱신해 주세요.

## 콘텐츠·라이선스·개인정보 규칙

- **순수 창작물만 제출**: 제3자 저작권 일러스트, 공식 원화, 웹 스크래핑 아카이브 또는 비공개 참조 메모를 절대 커밋하지 마세요.
- **민감 메타데이터 금지**: 코드, 테스트, 데이터, 커밋 메시지에 논란 사유 설명, 개인정보, 로컬 절대 경로, 인증 정보 또는 내부 추적 ID를 포함하지 마세요.
- **분리 라이선스**: Pull Request를 제출하면 소스 코드·설정·문서 텍스트는 [MIT License](../../LICENSE), 창작 시각·오디오·게임 콘텐츠 에셋은 [CC BY-NC-SA 4.0](../../LICENSE-ASSETS.md)로 배포하는 데 동의하게 됩니다.

## Pull Request 절차

1. 하나의 Pull Request는 하나의 명확한 변경 사항에 집중해 주세요.
2. PR 템플릿을 작성하고 실행한 검증 항목을 표시해 주세요.
3. GitHub Actions의 `Verify` 워크플로가 통과하는지 확인해 주세요.
