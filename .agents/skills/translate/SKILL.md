---
name: translate
description: Flow 개념서의 번역 단계. 확정된 한국어 본문(docs/ko)을 영문(docs/en)으로 옮기거나 한국어 변경분을 영문판에 반영할 때 사용한다. (주 담당: Codex)
---

# 번역 (ko → en)

1. `docs/ko/<file>.md`를 같은 파일명으로 `docs/en/`에 옮긴다. `README.md` ↔ `README.en.md`도 같은 방식이다.
2. 다음은 한국어판과 정확히 대응해야 한다.
   - 제목의 수와 수준 순서
   - 규칙 ID와 그 순서
   - 코드 블록의 수 (의사 코드의 식별자는 그대로, 주석과 다이어그램 라벨만 번역)
3. 용어는 `docs/en/glossary.md`에서 `docs/ko/glossary.md`의 같은 위치에 있는 표기를 쓴다. 개념어(Feature, Flow, Action 등)는 항상 대문자로 시작해 일반 명사와 구분한다.
4. 직역하지 않는다. 영어로 처음 쓴 기술 문서처럼 읽혀야 한다. 다만 규칙 문장은 의미를 더하거나 빼지 않는다.
5. 문서 간 링크는 `docs/en/` 안의 대응 파일을 가리키게 한다.
6. `pnpm check`를 실행한다.
