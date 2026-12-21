# AGENTS.md

이 파일은 이 레포에서 일하는 모든 에이전트(Claude, Codex 등)의 공통 지침이다. `CLAUDE.md`는 이 파일의 심볼릭 링크이므로 **`AGENTS.md`만 수정한다.**

## 이 레포는 무엇인가

디지털 애플리케이션을 위한 **Flow 기반 설계**의 개념서다. 본문은 논문 성격의 마크다운 문서이며, 누구나 읽고 응용할 수 있도록 공개한다. `packages/`에는 개념의 예시 구현체(TypeScript 패키지)를 둔다.

- 기본 언어는 한국어(`docs/ko/`), 영문 번역은 `docs/en/`에 같은 파일명으로 둔다.
- 개념의 원저자는 레포 소유자다. 에이전트의 역할은 소유자가 설명한 정의와 설계를 일반 문서로 공식화하는 것이다.
- 예시 구현체는 본문의 규칙을 코드로 옮긴 것이다. npm에 배포하지만 테스트 목적의 사용만 권장하고, 실사용은 포크를 권장한다.

## 에이전트의 태도

- 작업을 시작하기 전에 [루트 README](README.md)에서 관련 개념서 본문을 찾아 읽고, 작업 대상 패키지와 샘플 앱의 README도 코드 예시까지 읽는다. 구현과 검토 모두에서 문서의 규칙과 예시를 기준으로 삼고, 작업을 마치기 전에 실제 사용 코드를 문서와 대조한다.
- 소유자의 설명을 그대로 받아 적지 않는다. 정의의 빈틈, 용어 충돌, 모순, 반례를 찾아 지적하고 보완안을 제시한다.
- 소유자가 말하지 않은 내용을 에이전트가 채워 넣었다면 "잠정 결정"으로 소유자에게 직접 보고해 확인을 받는다. 미결 사항을 파일로 남기지 않는다.
- **미결 사항은 커밋하지 않는다.** 확정된 내용만 본문에 반영한다. 결정 내용과 날짜는 git 이력이 기록이므로 따로 적지 않는다.
- 확정되지 않은 내용을 확정된 것처럼 쓰지 않는다.

## 레포 구조

```
docs/ko/              한국어 본문 (원본)
docs/en/              영문 번역 (ko와 파일명·구조 동일)
scripts/check/        정합성 검사 (pnpm check)
commitlint.config.mts  커밋 메시지 규칙
.husky/               Git 훅 (commit-msg)
.agents/skills/       에이전트 스킬 (.claude/skills는 이 디렉터리의 심볼릭 링크)
.github/workflows/    check, commitlint, release (개념서)
                      packages, packages-version, packages-publish (패키지)
packages/core/        @taeyoon0137/flow-core: 라우터와 무관한 실행 의미론
packages/react-navigation/
                      @taeyoon0137/flow-react-navigation: react-navigation 결합
.changeset/           패키지 버전과 변경 기록 (changesets)
package.json, pnpm-workspace.yaml, pnpm-lock.yaml
                      pnpm 워크스페이스
biome.json            린트·포맷 (값은 eslint-config-taeyoon 기준, 마크다운 제외)
tsconfig.json         TypeScript 공통 설정 (scripts/tsconfig.json은 검사 스크립트용)
```

## 작성 파이프라인

문서 하나가 바뀔 때는 아래 순서를 따른다. 자신이 어느 에이전트인지에 따라 맡는 단계가 다르다.

1. **설계·초안 — Claude** (`.agents/skills/design-draft`)
   개념의 논리 구조, 정의, 규칙(규칙 ID), 예시, 다이어그램을 한국어로 작성한다. 문장의 매끄러움보다 정확성과 완결성이 우선이다.
2. **첨삭·재작성 — Codex** (`.agents/skills/prose-edit`)
   1단계 초안의 산문을 다시 쓴다. **의미는 바꾸지 않는다.** 규칙 ID, 용어, 제목 구조, 코드 블록·다이어그램의 내용은 그대로 둔다. 논리적 문제를 발견하면 고치지 말고 PR 코멘트로 남기거나 소유자에게 알린다.
3. **번역 — Codex** (`.agents/skills/translate`)
   확정된 한국어 본문을 `docs/en/`으로 옮긴다. 제목 구조와 규칙 ID가 한국어판과 정확히 대응해야 한다.
4. **검사 — 누구나**
   `pnpm check`가 통과해야 PR을 올린다.

한 PR 안에서 1→2→3을 모두 마치는 것이 기본이다. 한국어 본문만 바꾸고 영문을 남겨 두면 검사가 실패한다.

## 문서 규약

- **용어**: 핵심 개념은 한국어 본문에서도 영문 표기를 쓴다(Feature, Flow, Action, Scenario 등). 음차 표기(플로우, 액션, 피처, 시나리오)는 쓰지 않는다. 용어의 원본은 양쪽 언어의 `glossary.md`다. 용어를 추가·변경하면 두 용어집의 같은 위치에 함께 고친다. 비권장 표기의 목록은 `scripts/check/constants/discouragedSpellings.ts`에 둔다.
- **규칙 ID**: 규범적 문장은 `**[FLOW-3]**`처럼 굵은 ID로 시작한다. 접두사는 `FEAT`, `FLOW`, `ACT`, `COMP`. ID는 한 번 부여하면 **재사용하거나 번호를 다시 매기지 않는다.** 규칙을 없애면 번호를 비워 둔다. 다른 곳에서 인용할 때는 `[FLOW-3]`처럼 쓴다.
- **규범 표현**: 규칙 문장은 단정형("~한다", "~할 수 없다")으로 쓴다. 설명·근거·예시는 규칙과 문단을 분리한다.
- **예시 코드**: 특정 언어에 종속되지 않는 의사 코드로 쓰고, 비규범적임을 밝힌다.
- **다이어그램**: Mermaid를 쓴다.
- **파일명**: `NN-topic.md`(영문 소문자, 하이픈). ko/en이 같은 이름을 쓴다.

## 정합성 검사

`pnpm check`(`scripts/check/`)가 마크다운을 문법 트리로 읽어 검사하는 것:

- `CLAUDE.md`가 `AGENTS.md`의, `.claude/skills`가 `.agents/skills`의 심볼릭 링크인지
- `docs/ko`와 `docs/en`의 파일 집합이 같은지, 각 쌍의 제목 수준 순서·코드 블록 수·규칙 ID 순서가 같은지
- 규칙 ID가 언어별로 유일하게 정의되는지, 인용된 ID가 모두 정의되어 있는지
- 루트 `README.md`와 `README.en.md`의 제목 수준 순서·코드 블록 수·규칙 ID 순서가 같은지
- 두 `glossary.md`의 표와 행 수가 같고 모든 행에 굵은 용어가 있는지, 한글이 없는 용어가 같은 위치에서 같은 표기인지
- 비권장 표기가 본문과 루트 README에 쓰이지 않았는지 (조사가 붙은 경우까지, 다른 낱말 안의 일치는 제외)
- 모든 마크다운의 상대 링크와 앵커가 유효한지 (remark-validate-links)

기계 검사는 형식적 정합성만 본다. 정의 간 모순, 반례, 번역의 의미 일치는 에이전트가 직접 읽고 검토한다.

## 패키지 작업

`packages/`의 예시 구현체는 pnpm 워크스페이스다. 디렉터리 이름에는 `flow-` 접두사를 붙이지 않고, npm 패키지 이름은 `@taeyoon0137/flow-<디렉터리 이름>`으로 한다. 도구 버전은 `mise.toml`이 정한다(node, pnpm). 의존성은 정확한 버전으로 고정한다.

```bash
mise install          # node, pnpm 설치
pnpm install          # 의존성 설치
pnpm lint             # Biome 린트·포맷 검사 (자동 수정은 pnpm lint --write)
pnpm typecheck        # 타입 검사 (packages/core를 먼저 빌드함)
pnpm build            # 패키지 빌드
pnpm check            # 문서 정합성 검사
```

- 실행 의미론은 `packages/core`(`@taeyoon0137/flow-core`)에 두고 React와 라우터에 의존하지 않는다. 라우터 결합은 라우터별 패키지가 맡는다.
- 소스 구성: `scripts/`도 같은 규칙을 따른다.
  - `src` 바로 아래에는 종류 폴더와 `index.ts`만 둔다. 폴더는 코드 요소의 종류로 나눈다(`classes`, `functions`, React 패키지에서는 `components`, `hooks`, `contexts`). 개념, 책임, 공개 여부를 폴더 이름으로 쓰지 않는다.
  - 클래스, 컴포넌트, 훅은 단위마다 폴더 하나를 가진다. 폴더 이름은 단위 이름과 같고, 구현(`이름.ts`), 그 단위의 타입(`이름.type.ts`), 배럴(`index.ts`)을 둔다. 함수와 컨텍스트 객체는 종류 폴더에 파일로 바로 둔다.
  - 같은 계통의 클래스는 계통 이름의 복수형 폴더에 모은다(`Failures`, `Errors`).
  - 한 단위에서만 쓰는 단위는 그 단위 폴더 아래에 같은 종류 이름의 폴더를 두고 넣는다(`Execution/classes/Invocation`).
  - 타입은 그것을 정의하는 단위의 타입 파일에 둔다. 어느 단위에도 딸리지 않은 타입만 `types/`에 둔다.
  - 클래스는 자기 인터페이스를 타입 파일에 두고 `implements`한다. 내용이 없는 인터페이스는 만들지 않는다.
  - 가져올 때는 같은 단위 폴더 안은 `./`, 같은 종류 폴더 안의 이웃은 `../이름`, 그보다 먼 단위는 별칭(`@/classes/Execution`), 다른 종류 폴더는 그 폴더의 배럴(`@/classes`)을 쓴다.
  - `src/index.ts`는 공개하는 이름만 하나씩 적어 내보낸다. 개념에 필요하지 않은 편의 도구나 같은 일을 하는 두 번째 방법은 공개 API에 두지 않는다.
- 주석: 모든 소스 파일 머리에 저작권 주석을 둔다. 선언의 문서 주석은 `### 이름` 제목 아래에 설명을 적는다. 공개와 비공개를 가리지 않고 모든 함수·메서드·생성자·접근자에 TSDoc 태그를 단다. 순서는 설명, `@typeParam`, `@param`, `@returns`, `@throws`, `@example`이다. 내부 주석에는 코드가 말하지 못하는 이유와 대응 규칙 ID만 적는다.
- 애플리케이션은 라우터 구현체 하나만 설치하고 그 패키지에서만 가져온다. 라우터 구현체의 문서와 타입, 오류 메시지에 `flow-core`가 드러나지 않게 한다.
- 새 테스트는 소유자의 확인을 받고 만든다.
- 규칙을 구현한 코드에는 규칙 ID를 주석으로 남기고, 식별자에는 `docs/en/glossary.md`의 영문 표기를 쓴다.
- 본문의 규칙이 바뀌면 패키지 README의 규칙 대응 표도 함께 고친다.
- 패키지를 바꾸는 PR에는 `pnpm changeset`으로 만든 changeset을 넣는다. changeset 설명은 **영어로** 쓴다(버전 PR 본문이 되어 commitlint를 거친다). 두 패키지는 항상 같은 버전이다(`.changeset/config.json`의 `fixed`).
- 패키지 버전: 공개 API가 호환되지 않게 바뀌면 major, 기능이 추가되면 minor, 수정이면 patch. 개념서 버전과는 별개다.

## Git 워크플로

- 브랜치: `main`(배포본), `develop`(작업 기준), 보조 브랜치 `add/<feature-name>` 또는 `update/<feature-name>`.
- 보조 브랜치는 `develop`에서 분기하고, **`develop`을 대상으로 PR**을 올려 **squash**로 머지한다. 머지된 브랜치는 자동 삭제된다. (`gh pr create --base develop`)
- `main`과 `develop`에는 직접 커밋·푸시하지 않는다. `main`을 대상으로 PR을 올리지 않는다.
- 개념서 배포는 `Release` 워크플로(수동 실행)가 한다. `develop`의 현재 커밋으로 `main`을 fast-forward하고 `vX.Y.Z` 태그와 GitHub Release를 만든다. 개념서 배포는 배포용 커밋을 만들지 않으므로 `main`은 항상 `develop` 이력의 한 지점이다.
- 개념서 버전: 정의·규칙이 호환되지 않게 바뀌면 major, 개념·규칙이 추가되면 minor, 표현·오탈자·번역 수정이면 patch.
- 패키지 배포는 개념서 배포와 따로 한다. 버전 커밋을 만드는 것은 패키지뿐이며, 이 커밋도 `develop` 대상 PR로만 들어간다.
  1. changeset이 `develop`에 들어가면 `Packages: Version` 워크플로가 버전 PR(`chore(packages): version example implementations`)을 열거나 갱신한다. 이 PR이 `package.json` 버전과 `CHANGELOG.md`를 고친다.
  2. 버전 PR을 다른 PR처럼 검토하고 squash로 머지한다.
  3. 같은 저장소의 `changeset-release/develop` 또는 `update/package-versions`에서 `develop`으로 버전 PR을 머지하면 `Packages: Publish`가 해당 머지 커밋을 검사·빌드한 뒤 npm에 자동으로 공개하고 `<패키지 이름>@<버전>` 태그를 붙인다. 처리하지 않은 changeset이 남아 있으면 배포하지 않고 버전 PR을 갱신한다.
  4. 각 패키지의 npm Trusted Publisher에 `packages-publish.yml`과 직접 공개 권한을 등록한다. 수동 실행의 기본값인 `verify`는 게시 없이 OIDC 토큰 교환만 확인한다. [npm이 요구하는 최초 배포 기한](https://docs.npmjs.com/trusted-publishers/#trusted-publisher-configuration-expiry)은 별도로 확인한다. 실패한 배포는 `develop`에서 `publish`를 선택해 재시도할 수 있다.
- 커밋 메시지는 **영어로** 쓴다. 형식은 [Conventional Commits](https://www.conventionalcommits.org/)를 따른다(`docs: ...`, `feat: ...`, `fix: ...`, `ci: ...` 등). 개념서 본문의 변경은 `docs`를 쓴다.
- PR 제목과 본문은 squash 커밋 메시지가 되므로 같은 규칙을 따른다.
- commitlint가 로컬 커밋(Husky의 `commit-msg` 훅)과 CI에서 이를 검사한다. 클론한 뒤 저장소 루트에서 `mise trust`, `mise install`, `mise exec -- husky`를 차례로 실행하면 훅이 켜진다.
