# Flow

[English](README.en.md)

**Flow 기반 설계**는 디지털 애플리케이션의 기능을 목적에 따라 나누고, 각 Flow가 받는 입력과 직접 내는 결과를 계약으로 정한다. 예를 들어 결제 코드는 생체 인증을 요청하고 그 결과에 따라 결제를 진행한다. 어떤 화면을 띄우고 어떤 인증 수단을 쓸지는 호출된 Flow가 맡는다.

이 개념서는 하나의 Flow가 완료를 낸 뒤에도 실행을 이어 가는 조건과, 여러 Flow를 결합했을 때 완료와 실패를 전달하는 규칙을 설명한다.

## 읽기

1. [서론](docs/ko/01-introduction.md)
2. [Flow의 계약과 소속](docs/ko/02-flow.md)
3. [Action](docs/ko/03-action.md)
4. [Flow 실행의 수명과 상태](docs/ko/04-execution.md)
5. [Flow의 결합](docs/ko/05-composition.md)
6. [예시](docs/ko/06-example.md)
7. [관련 개념](docs/ko/07-related-concepts.md)
8. [용어집](docs/ko/glossary.md)

React Native 앱에 적용하려면 [앱에서 선언할 것](packages/react-navigation/README.md#앱에서-선언할-것)부터 읽는다. [여백 샘플 앱](examples/journal/README.md)에서 기록 작성·저장·열람을 따라가며 [Core](packages/core/README.md)와 [React Navigation](packages/react-navigation/README.md)의 구현을 살펴볼 수 있다.

## 버전

배포된 문서는 `main` 브랜치에 있으며 `vX.Y.Z` 태그로 버전을 구분한다. `develop` 브랜치는 작업 중인 내용이다.

## 라이선스

[MIT](LICENSE)

## 기여

작성 절차와 규약은 [AGENTS.md](AGENTS.md)에 있다. 변경 전후로 정합성 검사를 실행한다.

```bash
pnpm check
```
