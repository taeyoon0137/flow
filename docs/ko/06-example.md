# 6. 예시

생체 인증으로 결제를 승인하는 애플리케이션을 생각해 보자. 기기마다 인증 수단이 다를 때 결제 Flow는 무엇을 요청하고 어떤 결과를 처리해야 할까? 먼저 결제 코드에서 인증 과정을 따라간 뒤, 지문 인식을 마치거나 도중에 뒤로 갔을 때 사용자가 어느 화면에 이르는지 확인한다. 이어서 애플리케이션 시작과 게시글 업로드 예시에서 후속 Flow의 결과를 누가 받는지 살펴본다.

예시와 의사 코드는 모두 비규범적이다. 같은 목적을 달성하는 설계는 여러 가지가 있을 수 있다.

## 6.1 생체 인증

### 계약

결제 코드는 생체 인증을 맡은 `BiometricAuthenticateFlow`를 호출한다. 이 Flow의 계약을 지문 인증을 수행하는 `FingerprintScanFlow`의 계약과 함께 살펴보자.

```text
flow BiometricAuthenticateFlow
  input      reason: Text
  completed  credential: Credential
  failed     Unavailable

flow FingerprintScanFlow
  input      reason: Text
  completed  credential: Credential
  failed     NotEnrolled | LockedOut
```

두 Flow 모두 인증 사유를 입력으로 받고 완료 값으로 `Credential`을 낸다. 직접 내는 실패 코드는 서로 다르다. `BiometricAuthenticateFlow`는 `Unavailable`을, `FingerprintScanFlow`는 `NotEnrolled`와 `LockedOut`을 계약에 명시한다. 취소는 모든 Flow에 공통이므로 생략한다. ([FLOW-7], [FLOW-8])

호출자는 `BiometricAuthenticateFlow`의 계약과 애플리케이션이 공유하는 실패 코드에만 의존한다. 기기가 어떤 인증 수단을 지원하는지, 인증 중에 어떤 화면이 뜨는지는 계약 밖의 일이다. ([FLOW-3])

### 호출 예시

```text
flow PaymentFlow
  ...
  Screen: 결제 확인
    on "결제하기" ->
      call BiometricAuthenticateFlow(reason: "결제 승인")
        on completed(credential) -> 결제 요청으로 진행한다
        on failed(LockedOut)     -> 비밀번호 인증 Flow를 호출한다
        on failed(Cancelled)     -> 결제 확인 화면에 머문다
```

인증이 완료되면 `PaymentFlow`는 결제 요청으로 진행한다. `LockedOut`이나 취소를 받으면 생체 인증 화면은 이미 모두 해제되어 있다. `PaymentFlow`는 결제 확인 Screen에서 비밀번호 인증을 시작하거나, 취소인 경우 그 화면에 머문다. ([FLOW-13], [COMP-13])

실패를 받았을 때 이 호출부가 직접 처리하는 경우는 `LockedOut`과 취소다. 나머지 실패는 상위 Flow에 맡긴다. [5.3절](05-composition.md#53-결과별-처리기)의 결제 예시는 나머지 실패에도 처리기를 등록해 다른 인증 수단을 안내했다. 두 경우 모두 결제 코드는 생체 인증 계약에 적히지 않은 `LockedOut`을 처리한다. 이 코드가 어디서 오는지는 인증을 수행하는 Flow들의 관계에서 드러난다.

### Feature의 구성

이 예시에서는 생체 인증을 요청받는 Flow 하나와 얼굴·지문·홍채 인증을 각각 수행하는 Flow 셋, 비밀번호 인증을 수행하는 Flow 하나를 같은 Feature에 둔다.

```text
AuthenticateFeature
├── BiometricAuthenticateFlow   생체 인증을 한다
├── FacialScanFlow              얼굴로 인증한다
├── FingerprintScanFlow         지문으로 인증한다
├── IrisScanFlow                홍채로 인증한다
└── PasswordAuthenticateFlow    비밀번호로 인증한다
```

### Flow 내부

흐름도의 진입점에서는 Local Action 하나가 기기에서 지원하는 수단을 확인한다. 결과를 내는 지점은 여러 곳이다. ([FLOW-4], [FLOW-5])

```mermaid
flowchart TD
    S((진입)) --> A[/Local: 기기가 지원하는 수단 확인/]
    A -->|얼굴| B1[/Flow 호출: FacialScanFlow/]
    A -->|지문| B2[/Flow 호출: FingerprintScanFlow/]
    A -->|홍채| B3[/Flow 호출: IrisScanFlow/]
    A -->|없음| F((실패: Unavailable))
    B1 -->|완료| C((완료))
    B2 -->|완료| C
    B3 -->|완료| C
```

지원하는 수단이 없으면 `BiometricAuthenticateFlow`가 직접 `Unavailable`을 낸다. 지원하는 수단이 있으면 그 수단에 맞는 Flow를 호출한다. 그림은 호출된 Flow가 완료를 내는 경로를 보여 준다. 지문 인증을 예로 들면 다음 두 결과가 가능하다.

- **완료.** `FingerprintScanFlow`가 인증을 마치면 `BiometricAuthenticateFlow`는 받은 완료를 자신의 완료로 낸다. 얼굴·홍채 인증도 같은 방식으로 완료를 전달한다. ([COMP-4])
- **실패.** `FingerprintScanFlow`가 `NotEnrolled`, `LockedOut` 또는 취소를 내면, 실패 처리기가 없는 `BiometricAuthenticateFlow`는 코드와 값을 그대로 자신의 실패로 낸다. 이 버블링 경로를 따라 호출자는 계약에 적히지 않은 실패도 받는다. ([COMP-14], [FLOW-7])

`LockedOut`은 이렇게 `PaymentFlow`까지 올라와 비밀번호 인증 처리기에 이른다. `Unavailable`이나 `NotEnrolled`가 올라오면 버블링은 한 단계 더 이어진다. 해당 처리기가 없는 `PaymentFlow`도 자신의 Action을 모두 해제하고 실행 트리의 부모에게 같은 실패를 낸다. ([COMP-14])

`BiometricAuthenticateFlow` 자신의 Action은 인증 수단 확인과 Flow 호출뿐이다. 따라서 인증 중에 사용자가 보는 화면은 모두 `BiometricAuthenticateFlow`가 호출한 Flow에 속한다. ([ACT-11])

## 6.2 Scenario

6.1절의 결제를 사용자가 보는 순서대로 따라가 보자. 첫 번째 Scenario에서는 지문으로 결제를 승인하고, 두 번째 Scenario에서는 지문 인식 중 뒤로 간다. 각 줄의 오른쪽에는 해당 Action이 속한 Flow를 적었다.

```text
Scenario: 지문으로 결제 승인

1. Screen: 결제 확인      PaymentFlow
2. Sheet: 지문 인식       FingerprintScanFlow
3. Screen: 결제 완료      PaymentFlow
```

```text
Scenario: 지문 인식 중 뒤로 가기

1. Screen: 결제 확인      PaymentFlow
2. Sheet: 지문 인식       FingerprintScanFlow
3. Screen: 결제 확인      PaymentFlow
```

두 Scenario는 지문 인식 Sheet까지 같은 길을 따르지만, 세 번째 단계에서 사용자가 보는 화면이 다르다. 각 Scenario에는 분기가 없다. 둘을 겹치면 지문 인식에서 경로가 갈라지는 User Flow가 드러난다. ([COMP-17], [COMP-18])

인증 수단 확인과 결제 요청은 사용자에게 보이지 않아 목록에서 빠진다. 화면을 띄우지 않는 `BiometricAuthenticateFlow`도 두 Scenario에 나타나지 않는다. ([COMP-17], [ACT-11])

두 번째 Scenario의 첫 줄과 마지막 줄에는 같은 결제 확인 Screen이 있다. 지문 인식 중 뒤로 가면 `FingerprintScanFlow`가 취소를 내면서 지문 인식 Sheet를 해제하고, `BiometricAuthenticateFlow`가 그 취소를 자신의 실패로 낸다. [6.1절의 호출부](#호출-예시)에서 `PaymentFlow`는 이 취소를 처리한다. 설계가 이 Scenario와 일치하는지는 사용자가 원래의 결제 확인 Screen으로 돌아오는지로 확인할 수 있다. ([FLOW-13], [COMP-13], [COMP-14])

## 6.3 애플리케이션의 시작

생체 인증 예시에서 `PaymentFlow`는 인증 Flow를 호출하고 그 결과를 받아 결제를 이어 갔다. 애플리케이션을 시작할 때는 초기화 Flow가 설정을 읽고 세션을 확인한 뒤 주 기능을 맡은 메인 Flow에 인계한다. 메인 Flow가 나중에 실패하면 누가 받는가?

```text
flow ApplicationFlow
  call ApplicationInitFlow()
    on failed(any) -> call ErrorBoundaryFlow(error)

flow ApplicationInitFlow
  handoff    ApplicationMainFlow

  Local: 저장된 설정을 읽는다
  Networking: 세션을 확인한다
  handoff ApplicationMainFlow()
```

`ApplicationInitFlow`는 준비를 마치면서 `ApplicationMainFlow`에 인계한다. 두 Flow는 실행 순서로만 연결되므로 `ApplicationInitFlow`는 메인 Flow의 결과를 받지 않는다. 인계를 마치면 초기화 Flow 실행은 활성인 Action이 남지 않아 종료된다. 메인 Flow 실행이 활성인 동안에는 `ApplicationFlow`의 초기화 Flow 호출도 활성을 유지한다. ([COMP-5], [ACT-6])

실행 트리에서는 두 Flow 모두 `ApplicationFlow`의 자식이다. 따라서 `ApplicationMainFlow`가 실패를 내면 부모인 `ApplicationFlow`가 받는다. 예시의 `on failed(any)` 처리기는 이처럼 부모까지 도달한 실패를 `ErrorBoundaryFlow`에 넘긴다. `ApplicationFlow`가 받은 실패를 처리하지 않으면 애플리케이션은 종료된다. ([COMP-7], [COMP-11], [COMP-15])

`ApplicationMainFlow`의 실행이 종료되고 활성인 Action이 하나도 남지 않은 경우에도 `ApplicationFlow`의 실행은 활성을 유지한다. ([FLOW-10])

## 6.4 게시글 업로드

사용자가 홈에서 게시글을 올리면 홈 목록에는 새 글이 반영되고 사용자는 방금 올린 글을 본다. 이 설계에서 목록 갱신은 업로드의 완료를 받은 `HomeFlow`가 맡고, 게시글을 보여 주는 일은 업로드에 이어 실행되는 `PostViewFlow`가 맡는다.

```text
flow PostUploadFlow
  input      draft: Draft
  completed  post: Post
  failed     UploadRejected
  handoff    PostViewFlow

flow HomeFlow
  Screen: 홈
    on "글쓰기" ->
      call PostUploadFlow(draft)
        on completed(post, handedOff) -> 홈 목록을 갱신한다
        on failed(UploadRejected)   -> 거절 사유를 안내한다
        on failed(Cancelled)        -> 홈에 머문다
```

계약에서 `handoff`는 후속 Flow를 지정한다. 완료에 담긴 `handedOff`는 그 완료와 함께 인계가 일어났는지를 나타낸다. `PostUploadFlow`가 완료를 내면서 자신의 화면을 모두 해제하고 `PostViewFlow`에 인계하면, `HomeFlow`는 새 화면을 띄우지 않고 목록만 갱신한다. 인계를 마친 `PostUploadFlow`의 실행은 종료된다. ([COMP-8], [COMP-9], [COMP-5], [ACT-9], [ACT-6])

이후 `PostViewFlow`가 낸 결과는 어떻게 되는가?

- **완료.** `PostUploadFlow`가 완료 처리기를 넘기지 않았으므로 이 완료를 받는 곳은 없다. ([COMP-6])
- **실패.** `PostViewFlow`의 화면은 해제되고 사용자는 홈으로 돌아온다. 실패는 실행 트리의 부모인 `HomeFlow`가 받는다. 취소이면 등록한 처리기가 실행되어 사용자는 홈에 머문다. 해당 처리기가 없는 실패라면 전파는 거기서 끝나고 `HomeFlow`는 영향을 받지 않는다. ([COMP-7], [COMP-11])

따라서 사용자가 게시글을 보다가 취소해도 이미 완료된 업로드의 결과는 달라지지 않는다. 홈 목록에는 새 글이 남아 있다.

[다음 장 · 7. 관련 개념](07-related-concepts.md)
