# DSH Customizer

사용자 지정 시스템 브랜딩과 배포 설정으로 DeepSeek Harness를 사용자 지정합니다. 플러그인 설정 페이지에서 서버 자동 설정이나 로컬 수동 설정을 관리하고, 공개 연동 문서 URL을 서버 에이전트에 바로 전달할 수 있습니다.

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · **한국어** · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

## 기능

- **설정 센터**: 한 페이지에서 **서버 설정**과 **수동 설정**을 전환하며 명확한 선택 상태, 슬라이딩 마커, 콘텐츠 페이드 전환을 제공합니다.
- **서버 설정**: 전체 bootstrap URL을 입력하고 검증 및 미리 보기를 거친 뒤 적용합니다. 실패 시 안정적인 현지화 오류 코드로 이유를 설명합니다.
- **수동 설정**: 브랜드 이름, 페이지 제목, 새 세션 헤드라인, Logo/Favicon, 계정 인터페이스 모드(DSH 기본 계정 또는 사용자 지정 시스템 계정; 사용자 지정 시스템 계정을 선택하려면 로그인/동기화 설정을 모두 올바르게 입력해야 함), 동기화 주기, 선택적 OAuth/권한 동기화 엔드포인트. 브랜드와 UI만 적용할 때는 로그인 설정을 비워 둘 수 있습니다.
- **로컬 이미지**: Host가 PNG/JPEG/WebP Logo와 PNG/ICO/정적 SVG Favicon을 검증하고 콘텐츠 주소를 기준으로 플러그인 데이터 디렉터리에 저장합니다. 설정에는 관리되는 참조 또는 HTTPS URL만 유지합니다.
- **공개 연동 문서**: 공개된 '서버 연동 문서' URL 하나와 복사 및 열기 작업을 제공합니다. 문서는 전체 계약과 OpenAPI로 연결되며, 페이지는 프롬프트 본문이나 로컬 상대 경로를 복사하지 않습니다.
- **테마, 언어, 모션**: DSH 테마와 언어를 따르며 19개 언어(아랍어 RTL 포함)와 '동작 줄이기' 기본 설정을 지원합니다.
- **프로젝트 후원**: 하단 진입점에 버전, 프로젝트 홈, npm 패키지, QQ 그룹, 후원 QR 코드가 표시됩니다.

## 두 가지 설정 소스

- **서버 설정**: `serviceUrl`이 비어 있지 않을 때 적용됩니다. 플러그인은 bootstrap 계약 버전, 필드, URL 출처, 엔드포인트 허용 목록을 검증하고 설정을 쓰기 전에 요약을 표시합니다.
- **수동 설정**: `serviceUrl`이 비어 있을 때 적용됩니다. 브랜드와 UI 설정만 저장할 수 있으며, 로그인과 동기화 엔드포인트가 모두 있을 때만 로그인이 활성화됩니다.
- 소스는 절대 병합되지 않습니다. 소스를 전환하면 이전 캐시, 관리되는 이미지, 이전 세션 상태가 정리됩니다. 저장은 DSH `configEditor`를 통해 이루어집니다.

## 서버 개발 리소스

'서버 연동 문서' 섹션에는 버전이 지정된 공개 가이드 URL이 표시됩니다. 이를 서버 에이전트에 복사하여 전달하세요. 플러그인 설치 디렉터리 내부의 경로를 보내지 마세요. 가이드는 동일한 릴리스 버전의 계약 및 OpenAPI 문서를 가리킵니다.

## 언어 및 테마

지원 로케일: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. 일부 로케일은 DSH에 내장되어 있고 나머지는 DSH 언어 팩에서 제공됩니다. 플러그인은 모든 사전을 등록합니다. 자체 테마 또는 언어 선택기는 없습니다.

## 현재 범위

최신 구현 기능, 호환성 참고 사항 및 검증 상태는 저장소 루트의 `CHANGELOG.md`를 참조하세요. 계정 화면은 이제 별도의 계정 설정 스위치가 아니라 단일 계정 모드로 선택합니다.

## 데이터 및 권한

- 설정은 현재 DSH 프로필에 저장되며 `configEditor`를 통해 기록됩니다.
- 로컬 이미지와 bootstrap 캐시는 플러그인 데이터 디렉터리에 있으며 인증된 루프백 라우트를 통해 제공됩니다. 요청은 Host/Origin 출처 검사를 통과해야 합니다.
- 이 릴리스는 직원 토큰이나 모델/MCP 자격 증명을 요청하거나 저장하지 않습니다.

## 라이선스

MIT
