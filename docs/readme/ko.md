# DSH Customizer · dsh-customizer

**DeepSeek Harness를 위한 시각적 설정 센터 플러그인입니다. CRM 이름, Logo, 계정 진입점, 선택적 로그인/동기화 엔드포인트로 DSH에 브랜드를 적용할 수 있습니다. 서버 자동 설정, 로컬 수동 설정, 플러그인이 관리하는 로컬 이미지, 서버 에이전트가 바로 읽을 수 있는 공개 연동 문서를 지원합니다.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · **한국어** · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.1.2 · DSH `^0.4.0-rc.1` · MIT

## 미리보기

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## 해결하는 문제

조직이 DSH를 배포할 때 브랜드, 로그인 진입점, 동기화 엔드포인트는 보통 CRM 서버가 통합 관리하며, 직원이나 기기마다 같은 내용을 입력하게 해서는 안 됩니다. DSH Customizer는 **플러그인 → DSH Customizer → 설정**에 설정 센터를 추가합니다. 배포 관리자는 서버 bootstrap URL을 입력하고 설정을 미리 볼 수 있으며, 서버가 없으면 브랜드와 UI를 직접 설정할 수 있습니다. 두 소스는 상호 배타적이며 절대 병합되지 않습니다.

## 기능

- **서버 자동 설정**: 전체 bootstrap URL을 입력하면 플러그인이 계약 1.x 응답을 가져와 검증하고 미리 보기를 표시한 후 확인했을 때만 저장합니다. 실패 시 이유를 명확히 표시하며 수동 설정으로 조용히 전환하지 않습니다.
- **수동 설정**: 브랜드 이름, 페이지 제목, Logo/Favicon, 왼쪽 아래 계정 진입점, 공식 '계정 및 잔액' 설정 표시 여부, 동기화 주기, 선택적 OAuth/권한 동기화 엔드포인트. 로그인 및 동기화 엔드포인트가 완전하지 않아도 브랜드와 UI 설정은 저장할 수 있습니다.
- **플러그인이 관리하는 로컬 이미지**: PNG/JPEG/WebP Logo와 PNG/ICO/정적 SVG Favicon을 지원합니다. Host가 형식, 이미지 크기, 파일 크기를 검증하고 콘텐츠 해시를 기준으로 플러그인 데이터 디렉터리에 저장합니다. 설정에는 `asset:<id>` 참조만 저장하며 원래 로컬 경로는 기록하지 않습니다.
- **공개 연동 문서 URL**: '서버 연동 문서' 섹션에는 공개된 문서 URL 하나만 표시하며 **문서 URL 복사**와 **문서 열기**를 제공합니다. 서버 에이전트는 이 URL을 읽어 연동 안내, 전체 계약, OpenAPI를 확인할 수 있습니다. 페이지는 더 이상 프롬프트 전문이나 플러그인 설치 디렉터리의 상대 경로를 복사하지 않습니다.
- **테마 및 모션**: 페이지는 DSH의 `--dsw-alias-*` 테마 토큰을 사용하며 DSH의 라이트/다크 테마를 따릅니다. 탭은 명확한 선택 상태와 슬라이드/페이드 전환을 제공하며 시스템의 '동작 줄이기' 설정을 따릅니다.
- **19개 UI 언어**: 현재 DSH UI 언어를 따르며 `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`를 지원합니다. 아랍어는 RTL 레이아웃을 사용합니다.
- **프로젝트 후원**: 하단 진입점을 펼치면 버전, 프로젝트 홈, npm 패키지, QQ 그룹, 후원 QR 코드를 확인할 수 있습니다.
- **안전한 저장**: 설정은 DSH `configEditor`를 통해서만 저장됩니다. Host API 라우트는 루프백 전용이며 요청 출처를 검사합니다.

## 설치

배포 후 DSH 플러그인 마켓에서 `DSH Customizer` 또는 `@laraveladmin/dsh-customizer`를 검색하세요. 이 저장소의 `market/index.json`을 사용자 지정 인덱스 소스로 추가한 뒤 검색하여 설치할 수도 있습니다.

에이전트에게 설치를 요청하려면:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

개발 중 로컬 소스 디렉터리를 사용하려면 **플러그인 → 플러그인 추가**에서 이 디렉터리를 선택하거나 `plugin_manager`의 `install_bundle`에 디렉터리 절대 경로를 지정하세요. 설치 후 **플러그인 → DSH Customizer → 설정**을 여세요. 프로필의 `package.json`이나 `cordis.patch.yml`을 직접 편집하지 마세요.

## 사용

1. **서버 설정**에서 CRM 서버가 제공한 전체 bootstrap URL을 붙여 넣고 **확인 및 불러오기**를 클릭한 다음 미리 보기를 확인하고 **설정 적용**을 클릭합니다.
2. 서버가 없으면 **수동 설정**으로 전환하여 브랜드 이름을 입력하고 저장합니다. 필요에 따라 Logo, Favicon, 계정 진입점, 동기화 주기, 전체 로그인/동기화 엔드포인트를 입력하세요.
3. **서버 연동 문서**에서 공개 문서 URL을 복사하여 서버 에이전트에 보내세요. 해당 문서에서 전체 계약과 OpenAPI로 이동할 수 있습니다.
4. 설정을 제거하려면 현재 적용된 설정 섹션에서 **설정 제거**를 선택하고 확인하세요. 제거하면 플러그인 캐시, 관리되는 이미지, 이후 플러그인 상태가 정리되며 DSH 기본 계정에는 영향을 주지 않습니다.

## 서버 연동

공개 연동 가이드(`@laraveladmin/dsh-customizer@0.1.2` 게시 후 사용 가능):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.2/lib/SERVER_AGENT_GUIDE.md`

이 가이드에는 버전이 고정된 전체 계약과 OpenAPI 공개 링크가 포함되어 있습니다. 서버 구현은 플러그인 설치 디렉터리의 로컬 경로에 의존하지 말고, 공개 계약과 OpenAPI를 유일한 정보 소스로 삼아야 합니다.

## 현재 범위(0.1.x)

이 릴리스는 설정 센터, 서버 bootstrap 검증/미리 보기, 수동 설정, 관리되는 로컬 이미지, 설정 제거, 공개 문서 URL, 후원 진입점, 전체 다국어 UI를 구현합니다. **아직 구현되지 않음**: OAuth 로그인 및 토큰 저장, 권한 동기화, 모델 라우팅 및 기본 모델, MCP 동적 마운트, 스킬 전달, 계정 UI 표시/숨김 적용. 이러한 예정된 기능을 이 릴리스에서 이미 제공되는 기능으로 간주하지 마세요. DSH 기본 인터페이스 브랜딩이 적용됩니다: 사이드바 로고와 이름, 새 세션 첫 화면 표시가 활성 설정을 따르며, 설정을 제거하면 DSH 공식 브랜드로 복원됩니다.

## 개발

```bash
pnpm install
pnpm run build       # lib/client.js 및 공개 가이드 lib/SERVER_AGENT_GUIDE.md 빌드
pnpm run check:lines # 수기 작성 코드 파일은 800줄 이하
pnpm test            # Node 기본 테스트 러너
pnpm run verify      # 빌드 + 줄 수 검사 + 테스트
pnpm run index       # market/index.json 생성
pnpm run docs:check  # 게시 후 공개 문서 URL 접근 가능 여부 확인
```

프로젝트 규칙은 [AGENTS.md](../../AGENTS.md), 아키텍처와 마일스톤은 [docs/code-structure.md](../code-structure.md), 릴리스 절차는 [docs/RELEASE.md](../RELEASE.md)를 참고하세요. 전체 서버 계약은 [docs/server-api-contract.md](../server-api-contract.md)와 [docs/server-api-openapi.yaml](../server-api-openapi.yaml)에 있으며, 가이드 원본은 [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md)입니다.

## 프로젝트 후원

DSH Customizer가 도움이 되었다면 작성자에게 커피 한 잔을 대접할 수 있습니다. 후원은 전적으로 자발적이며 오픈 소스 라이선스, 기능, 업데이트에 영향을 주지 않습니다.

- QQ 그룹: **391528810**
- [Alipay QR 코드](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [WeChat Pay QR 코드](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- 플러그인 내 진입점: 설정 페이지 하단의 **프로젝트 후원**

## 라이선스

MIT © 2026 zhangshiping
