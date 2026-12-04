<!-- synced-to: ../../SECURITY.md sha256:c93c9b9ff465723b40b9d5055a61de9032dc3222ab25022f27ac09b017a2ba4c -->

> 이 문서는 [영문 원본](../../SECURITY.md)의 한국어 번역본입니다. 차이가 있을 경우 영문본을 기준으로 합니다.

# 보안 정책 및 권리자 문의

[English](../../SECURITY.md) · [简体中文](../zh-CN/SECURITY.md) · [日本語](../ja/SECURITY.md) · **한국어** · [Français](../fr/SECURITY.md)

## 보안 아키텍처

AstraV Gacha는 정적 클라이언트 전용 프로그레시브 웹 앱(PWA)입니다:

- **백엔드 데이터베이스**, **사용자 계정 시스템**, **서버 측 플레이어 데이터 저장소**가 전혀 없습니다.
- 세이브 데이터, 즐겨찾기, 환경설정은 오직 사용자의 브라우저 내부(`localStorage`, IndexedDB, Cache Storage)에만 저장됩니다.
- 런타임 콘텐츠 팩은 `release/content.lock.json`과 `public/content/index.json`에 고정된 SHA-256 다이제스트로 무결성을 검증합니다.

이 프로젝트와 관련된 주요 보안 영역:

- 크로스 사이트 스크립팅(XSS) 또는 가져온 세이브 문자열·기프트 코드의 안전하지 않은 처리
- Service Worker 캐시 오염 또는 무결성 검증 우회
- 빌드, 의존성 또는 CI/CD 공급망 취약점

## 지원 버전

보안 수정은 `main` 브랜치의 최신 릴리스에 적용됩니다.

| 버전 | 지원 여부 |
| --- | --- |
| 최신 (`main`) | 지원 |
| 이전 스냅샷 | 미지원 |

## 취약점 제보

**보안 취약점을 공개 GitHub Issue에 게시하지 마세요.**

저장소의 **Security** 탭에 있는 GitHub **Private Vulnerability Reporting** 기능(`Security → Advisories → Report a vulnerability`)을 통해 비공개로 제보해 주세요.

제보 시 다음 내용을 포함해 주시면 도움이 됩니다:

- 취약점에 대한 명확한 설명과 잠재적 영향
- 최소 재현 단계 또는 개념 증명(PoC) 입력
- 해당 시 브라우저 및 환경 버전

관리자는 유효한 제보에 대해 **7일 이내** 확인 응답을 드리는 것을 목표로 하며, 수정 검증 완료 후 공개 일정을 조율합니다.

## 권리자 문의 및 콘텐츠 조정 요청

VTuber 본인, 소속사 관계자 또는 정당한 권리자로서 AstraV Gacha 내 표기, 픽셀 스프라이트 또는 문구와 관련해 우려 사항이 있으신 경우, 저장소의 GitHub **Security Advisory** 비공개 채널 또는 [Content Feedback](../../.github/ISSUE_TEMPLATE/content_feedback.yml) 템플릿으로 연락해 주세요. 정당한 요청은 최우선으로 신속히 처리합니다.
