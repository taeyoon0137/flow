# @taeyoon0137/flow-core

[English](README.en.md)

[Flow 기반 설계](../../README.md)의 실행 의미론을 라우터와 무관하게 구현한 **예시**다. React에도 라우터에도 의존하지 않는다. 화면을 그리고 화면 사이를 이동하는 일은 라우터 구현체가 맡는다.

> [!WARNING]
> 이 패키지는 개념서의 규칙이 실제 코드에서 어떻게 동작하는지 보여 주기 위한 예시 구현이다. npm에 배포하지만 **테스트 목적의 사용만 권장한다.**
>
> Flow는 추상화를 다루므로 운용 환경마다 맞춰야 할 부분이 많다. 오류 처리, 상태 관리, 화면과 실행을 잇는 방식이 모두 그렇다. 이 구현은 작성자의 취향에 맞춘 선택을 담고 있다. 실제 서비스에 쓰려면 **포크해서 고쳐 쓰기를 권장한다.** API는 예고 없이 바뀔 수 있다.

## 누가 쓰는가

애플리케이션은 이 패키지를 직접 쓰지 않는다. 라우터 구현체 하나만 설치하고, 그 패키지에서만 가져온다. 라우터 구현체는 이 패키지를 빌드에 포함하므로 애플리케이션이 이 패키지를 따로 설치하거나 버전을 맞출 일이 없다.

이 패키지의 독자는 라우터 구현체를 만드는 사람이다.

| 라우터 구현체 | 라우터 |
| --- | --- |
| [`@taeyoon0137/flow-react-navigation`](../react-navigation) | React Native의 react-navigation |

다른 라우터에 붙이려면 [라우터 구현체 만들기](#라우터-구현체-만들기)를 따른다.

## 폴더 구성

```text
src/
├── index.ts                  공개 API
└── classes/
    ├── Errors/               ApplicationTerminatedError, FlowContractError, ReleasedError
    ├── Failures/             Failure, Cancelled, Crashed
    ├── Feature/              Feature
    ├── Flow/                 Flow와 그 하위 단위 Invocation
    └── FlowRuntime/          FlowRuntime
```

- `src` 바로 아래에는 종류 폴더 `classes`와 `index.ts`만 둔다.
- 클래스 하나가 단위 폴더 하나를 가진다. 폴더에는 구현(`이름.ts`), 그 단위의 타입(`이름.type.ts`), 배럴(`index.ts`)을 둔다. 타입은 그것을 정의하는 단위에 둔다. Flow와 그 호출에 딸린 타입은 `Flow`와 `Invocation`의 타입 파일에 있다.
- 한 단위에서만 쓰는 클래스는 그 단위 아래(`classes/`)에 둔다. `Flow`의 `Invocation`이 그렇다.
- 실행 하나의 규칙(본문과 처리기의 실행, 결과의 전달과 버블링, 호출과 인계, 종료 판정과 해제)은 `Flow`의 비공개 멤버에 있다. `FlowRuntime`은 애플리케이션 전체에 관한 것(ApplicationFlow의 시작, 재실행, 애플리케이션의 끝, 화면 붙이기·떼기, 오류 알림)만 맡는다.
- 같은 계통의 클래스는 계통 이름의 복수형 폴더에 모은다(`Errors`, `Failures`).
- 같은 폴더 안의 이웃 단위는 상대 경로(`../Failures`)로, 그보다 먼 단위는 별칭(`@/classes/Flow`)으로 가져온다.
- `index.ts`는 공개하는 이름만 하나씩 적어 내보낸다.

## 공개 API

공개된 값은 클래스뿐이다. 타입은 라우터 구현체가 쓰는 것만 이름으로 내보낸다.

### Flow

Flow 하나는 `Flow`를 상속한 클래스 하나다. 인스턴스 하나가 Flow 실행 하나이며, 런타임이 호출될 때마다 만든다([FLOW-9]). 생성자는 protected이고, 런타임 밖에서 `new`로 만들면 `FlowContractError`가 난다. 클래스의 필드가 Flow 상태다([FLOW-15]).

| 멤버 | 뜻 | 규칙 |
| --- | --- | --- |
| `name` | 기본값은 클래스 이름이다. 압축 후에도 일정한 이름으로 오류를 보고하려면 명시한다. | — |
| `input` | 호출자가 넘긴 입력. 형식은 첫째 타입 인자다. | [FLOW-2] |
| `failures` | 직접 내는 실패 클래스. 없으면 생략한다. | [FLOW-2], [FLOW-7] |
| `successors` | 인계할 수 있는 후속 Flow. | [COMP-8] |
| `run()` (protected) | 유일한 진입점. 일반 코드다. | [FLOW-4] |
| `action(work)` (protected) | 화면이나 외부 사건에서 시작하는 작업을 실행에 연결해 콜백을 만든다. | [ACT-6], [FLOW-20] |
| `complete(value, { release, handoff })` | 완료를 낸다. 형식은 둘째 타입 인자다. `release`는 Action을 모두 해제하고, `handoff`는 후속 Flow로 인계한다. | [FLOW-6], [FLOW-12], [ACT-9], [COMP-5], [COMP-6] |
| `fail(failure)` | 실패를 낸다. `failures`에 있는 클래스, `Failure.Cancelled`, `Failure.Crashed`만 받는다. | [FLOW-7], [FLOW-13] |
| `invoke(flow, { input, onCompleted, onFailed })` | 다른 Flow를 호출한다. 돌려받은 핸들의 `release()`가 그 호출을 해제한다. | [COMP-1], [COMP-2], [COMP-3], [ACT-10] |
| `restart()` | 재실행을 요청한다. | [COMP-10] |
| `signal` | 실행이 끝나면 중단되는 `AbortSignal`. 기다리는 작업과 외부 구독을 멈추는 데 쓴다. | [ACT-10], [COMP-16] |

메서드는 떼어 넘겨도 `this`를 잃지 않는다. `fail`의 인자 타입은 `failures`에서 정해지므로 계약 밖 실패는 타입 오류다.

```ts
class SessionCheckFlow extends Flow<void, Session> {
  readonly name = "SessionCheckFlow";
  readonly failures = [SessionExpired];

  protected async run() {
    const session = await fetchSession({ signal: this.signal });
    if (session) this.complete(session);
    else this.fail(new SessionExpired());
  }
}

export default SessionCheckFlow;
```

ApplicationFlow는 따로 있는 클래스가 아니다. 런타임을 시작할 때 넘긴 Flow 클래스가 ApplicationFlow다([FLOW-18]). 그 실행은 입력 없이 시작하고, 활성인 Action이 없어도 활성을 유지하며, 처리하지 않은 실패를 내면 애플리케이션이 끝난다([FLOW-10], [FLOW-19], [COMP-15]).

입력과 처리기가 모두 없으면 `this.invoke(HomeFlow)`로 호출한다. 처리기만 필요한 경우 `this.invoke(EditorFlow, { onCompleted: this.showEntry })`처럼 쓴다. 입력이 있는 Flow에는 같은 객체에 `input`을 넣는다. `onFailed`는 실패 클래스에 `.handle()`로 붙인 처리기를 배열 순서대로 검사하고, 처음 일치한 하나만 실행한다.

필드 초기화에서는 `this.action`으로 콜백을 정의할 수 있다. 실제 작업은 `run()`부터 시작한다. 하위 클래스의 필드 초기화가 실패하면 런타임은 그 실행이 `Failure.Crashed`를 낸 것으로 처리한다([FLOW-20]). 호출자는 `run()`이 실패한 경우와 같은 처리기로 받는다.

### 화면에서 시작한 작업

`run`과 결과 처리기는 런타임이 직접 실행한다. 그 밖의 콜백은 Flow 안에서 `this.action`으로 만든다. 화면에는 `upload(draft)`만 전달하면 된다. 런타임은 작업 함수의 첫 인자에 이 작업의 중단 신호를 넣고, 화면이 넘긴 인자를 이어서 전달한다.

```ts
upload = this.action(async (signal, draft: Draft) => {
  const post = await uploadPost(draft, signal);
  this.complete(post, { release: true });
});
```

콜백이 반환한 Promise가 끝날 때까지 화면이 사라져도 실행을 유지한다. 다른 JavaScript 실행 환경에서 만든 Promise도 같은 규칙을 따른다. 콜백이 던진 오류와 거부된 Promise는 장애로 처리한다. 반환하지 않은 별도 작업은 추적할 수 없다. 명시적으로 Action을 해제하면 기다리던 작업의 신호가 중단된다. 실제 통신을 중단하려면 통신 함수가 이 신호를 사용해야 한다. `this.signal`은 실행 전체가 종료될 때 중단된다.

화면은 `await upload(draft)`로 비동기 콜백의 반환값을 받을 수 있다. 종료 후 무시된 호출과 런타임이 장애로 처리한 오류에서는 `undefined`를 받는다. 이 반환값은 호출자에게 완료를 전달하지 않는다. [기록 작성 예시](../../examples/journal/src/features/JournalFeature/flows/ComposeFlow/ComposeFlow.ts)는 저장 실패 시 편집기에 `"retry"`를 돌려주고 저장이 성공해야 `complete`를 호출한다.

### 완료와 자식 호출 정리

`complete`는 완료 처리기를 호출한다. 실행이 활성인 동안에는 다시 완료할 수 있으며, 그 뒤의 실패도 기존 실패 처리 규칙을 따른다([FLOW-12], [COMP-2]).

이 구현은 인계할 때 먼저 후속 실행을 만들어 같은 호출에 등록한다. 그 뒤 완료 처리기를 호출하고, `release: true`이면 기존 Action을 정리한 다음 후속 실행의 `run`을 시작한다. 처리기가 전체 호출을 해제하거나 재실행을 요청하면 함께 해제된 후속 실행은 시작하지 않는다.

완료와 함께 자식 호출을 정리해 생긴 취소에는 이 구현이 기본 처리기를 제공한다. 해당 호출의 명시적 취소 처리기가 우선하며, 일치하는 처리기가 없으면 정리만 마친다. 사용자가 뒤로 가거나 호출자가 직접 `release()`를 부른 경우에는 이 기본 처리기가 적용되지 않는다. 자식이 끝까지 진행해야 한다면 호출을 유지하고 필요한 화면만 닫는다([ACT-9]).

### Failure

실패 종류 하나는 `Failure`를 상속한 클래스 하나다([FLOW-7]). 타입 인자가 값의 형식이고, `code`가 로그와 오류 메시지에 쓰는 이름이다. 처리기는 클래스로 등록하고 그 클래스를 상속한 실패까지 받는다. 그래서 중간 클래스가 코드 범위가 된다([COMP-3]).

| 멤버 | 뜻 | 규칙 |
| --- | --- | --- |
| `code` (필수) | 실패 종류의 이름. | [FLOW-7] |
| `value` | 실패에 담긴 값. | [FLOW-7] |
| `Failure.Cancelled` | 취소. 결과 없이 끝난 실행도 취소를 낸 것으로 본다. | [FLOW-8], [FLOW-14] |
| `Failure.Crashed` | 장애. 본문이나 처리기가 던진 오류가 그 실행의 장애가 되고, 값은 그 오류다. | [FLOW-20] |

### Feature

Feature 하나는 `Feature`를 상속한 클래스 하나이고, 모든 Flow를 static 멤버로 공개한다. Feature는 인스턴스를 만들 수 없고 실행되지 않는다([FEAT-1]). 런타임은 Feature를 읽지 않는다([FEAT-4]). 라우터 구현체는 이 집합을 라우터에 맞는 형태로 제공할 수 있다. [React Navigation 구현체](../react-navigation/README.md#앱에서-선언할-것)에서는 `Feature.from(flows)`가 배럴에서 공개 Flow와 화면을 모아 그룹 객체를 만든다.

호출자는 목적에 맞는 Flow를 선택한다. Flow 클래스의 `@remarks`에 직접 호출하기 적합한 상황을 설명하고 `@see`로 관련 Flow를 연결한다. `@deprecated`는 실제로 사용 중단을 권고할 때만 쓴다.

### FlowRuntime

Flow들을 실행한다. 라우터 구현체가 만들고 애플리케이션에는 드러내지 않는다.

| 멤버 | 뜻 | 규칙 |
| --- | --- | --- |
| `new FlowRuntime({ host, onError, onApplicationTerminated })` | `host`는 라우터 쪽 경계다. `onError`는 Flow 코드가 던진 오류를 알린다. `onApplicationTerminated`는 처리되지 않은 실패로 애플리케이션이 끝날 때 불린다. 런타임은 넘긴 객체를 보관하고 콜백을 필요할 때마다 그 객체에서 읽으므로, 구현체가 그 객체의 콜백을 바꾸면 그다음부터 바뀐 콜백이 불린다. | [FLOW-19], [FLOW-20] |
| `start(application)` | 입력이 없는 Flow 클래스만 받아 ApplicationFlow를 한 번 호출한다. | [FLOW-18] |
| `dispose()` | 실행 환경이 사라질 때 트리 전체를 해제한다. 재실행 도중에도 `dispose()` 이후에는 결과를 전달하거나 새 실행을 시작하지 않는다. | [FLOW-10] |
| `attachView(flow, key)` | 화면 하나를 그 Flow 실행에 붙인다. 붙어 있는 동안 실행은 활성이다. | [ACT-6] |
| `detachView(flow, key)` | 화면이 사라졌음을 알린다. 붙잡는 것이 없어진 실행은 끝나고, 결과를 낸 적이 없으면 취소를 낸다. | [ACT-7], [FLOW-10], [FLOW-14] |
| `rootFlow` | ApplicationFlow 실행. `start` 전과 `dispose` 후에는 `null`이다. 라우터 구현체가 실행 환경으로서 시작하는 Flow를 이 실행으로 호출한다. | [FLOW-18] |
| `reportError(error, flow)` | 라우터가 미뤄 둔 작업의 오류를 `onError`에 보고한다. 해당 실행의 장애 처리는 라우터 구현체가 이어서 수행한다. | [FLOW-20] |
| `FlowRuntime.of(flow)` | 그 Flow를 만든 런타임. `Flow`를 확장해 라우터 기능을 더할 때 쓴다. | — |

`onError`를 주지 않아도 장애로 바뀐 오류는 다시 던지지 않는다. 호출된 Flow의 장애는 처리기가 없으면 버블링된다([COMP-14]). 후속 Flow의 장애는 그 부모에서 멈춘다([COMP-7]). ApplicationFlow가 받은 장애를 처리하지 않으면 앱이 끝난다([COMP-15]). `onError`가 던지거나 반환한 Promise가 거부되면 보고 오류를 콘솔에 남기고 원래 장애를 처리한다. `onApplicationTerminated`가 없으면 `ApplicationTerminatedError`를 런타임의 호출 스택 밖에서 던진다.

### 오류

| 클래스 | 뜻 |
| --- | --- |
| `FlowContractError` | 계약이나 규칙을 어긴 사용. 메시지에 무엇이 틀렸는지 적는다. |
| `ReleasedError` | 끝난 실행에서 결과를 내거나 호출하려 했다. 런타임은 본문과 처리기에서 빠져나온 이 오류를 무시한다. |
| `ApplicationTerminatedError` | 처리되지 않은 실패로 애플리케이션이 끝났고 `onApplicationTerminated`가 없다. |

## 라우터 구현체 만들기

라우터 구현체는 세 가지를 한다. 화면을 Flow 실행에 붙이고 떼는 것, 런타임이 해제한 화면을 지우는 것, `Flow`를 확장해 라우터 기능을 더하는 것이다. 아래 순서대로 만든다.

### 1. 지켜야 할 것

화면은 사용자가 보거나 돌아갈 수 있는 동안 그 Flow 실행의 활성 Action이다([ACT-6]). 그래서 구현체는 다음을 지킨다.

- Flow가 연 화면은 그 Flow 실행에 붙인다(`attachView`).
- 라우터에서 화면이 사라지면, 사용자가 뒤로 갔든 코드가 지웠든 알린다(`detachView`).
- 런타임이 해제하라고 한 실행의 화면은 모두 지운다(`ViewHost.releaseViews`).
- 재실행 때는 라우터를 처음 상태로 되돌린다(`ViewHost.reset`).

### 2. ViewHost 구현

```ts
class MyHost implements ViewHost {
  readonly runtime: FlowRuntime;

  constructor() {
    this.runtime = new FlowRuntime({ host: this });
  }

  releaseViews(flow: AnyFlow): void {
    // Remove the views flow has now, before returning: the handlers that run next see the router
    // without them.
  }

  reset(): void {
    // Return the router to its initial state; a new ApplicationFlow Execution starts right after.
  }
}
```

`releaseViews`는 실패([FLOW-13]), `complete`의 `release`([ACT-9]), 호출 해제([ACT-10])에서 불린다. 실패 처리기는 화면 해제 뒤에 실행된다. 반면 완료 처리기는 `release`로 화면을 지우기 전에 호출되며, 비동기 처리기의 종료까지 기다리지는 않는다. `releaseViews`는 반환하기 전에 화면을 지운다. 지우는 것은 그때 그 실행에 붙어 있던 화면뿐이고, 그 뒤에 같은 실행이 연 화면은 남긴다. 런타임은 부르기 전에 그 화면들을 실행에서 이미 떼었으므로 `detachView`로 다시 알리지 않아도 된다.

### 3. 런타임 시작

```ts
const host = new MyHost();
host.runtime.start(ApplicationFlow);
```

애플리케이션 루트의 설정 한 번에서 런타임을 만들고 시작한다. 시작은 한 번만 한다.

### 4. 화면 붙이고 떼기

```ts
// right after a Flow opens a view
host.runtime.attachView(flow, routeKey);

// when that view leaves the router
host.runtime.detachView(flow, routeKey);
```

화면을 연 코드가 끝나기 전에 붙여야 한다. 본문이 화면을 열고 바로 끝나면, 붙어 있는 화면이 없는 실행은 그 자리에서 끝나기 때문이다. 라우터가 화면을 늦게 그린다면 그 사이에는 임시 키로 붙여 둔다.

### 5. Flow 확장

```ts
export abstract class Flow<Input = void, Completed = void> extends CoreFlow<Input, Completed> {
  get navigation(): MyNavigation {
    const host = hostOf(FlowRuntime.of(this));
    return host.navigationFor(this);
  }
}
```

라우터 기능은 `Flow`를 상속한 클래스에 더한다. `FlowRuntime.of(this)`로 그 실행의 런타임을 찾고, 거기서 구현체의 상태에 닿는다. 애플리케이션에는 이 `Flow`와 `Failure`, `Feature`, 오류 클래스, 화면에서 Flow를 받는 수단을 다시 내보낸다. 이 패키지를 빌드에 포함하면 애플리케이션은 구현체 하나만 설치한다.

## 규칙 대응

| 규칙 | 구현 위치 | 구현 |
| --- | --- | --- |
| [FEAT-1] | `classes/Feature/` | Flow들을 static 멤버로 담는 클래스다. 인스턴스를 만들 수 없고 실행·호출되지 않는다. |
| [FEAT-2] | — | 같은 Flow를 두 Feature 클래스에 두는 것을 막는 검사는 없다. 클래스 선언에는 기반 클래스가 개입할 지점이 없다. |
| [FEAT-3] | — | Feature 클래스에 다른 Feature를 두는 것을 막는 검사는 없다. 같은 이유다. |
| [FEAT-4] | `classes/` | 런타임은 Feature를 읽지 않는다. |
| [FLOW-1] | `classes/Flow/` | 클래스 하나가 Flow 하나다. |
| [FLOW-2] | `classes/Flow/` | 입력·완료 형식(타입 인자), 실패 클래스(`failures`), 후속 Flow(`successors`). |
| [FLOW-3] | `classes/Flow/` | 호출자는 대상 클래스의 타입 인자와 `failures`로 정해진 계약만 쓴다. |
| [FLOW-4] | `classes/Flow/` | `run`이 유일한 진입점이다. |
| [FLOW-5] | `classes/Flow/` | `failures`에 없는 실패는 타입 오류이자 `FlowContractError`다. |
| [FLOW-6] | `classes/Flow/` | 결과는 `complete` 또는 `fail`이다. |
| [FLOW-7] | `classes/Failures/Failure/` | 실패 종류마다 클래스 하나. 값의 형식은 타입 인자로, 코드는 `code`로 정한다. |
| [FLOW-8] | `classes/Failures/Cancelled/` | 모든 Flow가 계약 없이 낼 수 있다(`fail(new Failure.Cancelled())`). |
| [FLOW-9] | `classes/Flow/` | Flow 호출과 인계마다 인스턴스를 새로 만든다. 런타임 밖에서는 `new`로 만들 수 없다. |
| [FLOW-10] | `classes/Flow/` | 실행 중인 코드, 붙은 화면, 활성 Flow 호출이 없으면 종료한다. ApplicationFlow는 예외다. |
| [FLOW-11] | `classes/Flow/` | 실행을 종료시키는 메서드가 없다. |
| [FLOW-12] | `classes/Flow/` | 활성인 동안 여러 번 완료를 낼 수 있다. |
| [FLOW-13] | `classes/Flow/` | 실패를 내면 Action을 모두 해제하고 종료한 뒤 전달한다. 이후 처리기를 실행하지 않는다. |
| [FLOW-14] | `classes/Flow/` | 결과 없이 종료되면 취소를 전달한다. |
| [FLOW-15] | `classes/Flow/` | 인스턴스의 필드가 Flow 상태다. |
| [FLOW-16] | — | 호출자의 Flow 상태를 참조하는 수단은 제공하지 않는다. 규칙은 이 참조를 허용할 뿐 요구하지 않는다. |
| [FLOW-17] | — | 전역 정보는 일반 모듈 상태로 충분해 API를 두지 않았다. |
| [FLOW-18] | `classes/FlowRuntime/`, `classes/Flow/` | 앱 루트에서 시작한 Flow 클래스가 ApplicationFlow다. 실행 환경만 그것을 호출하고, Flow가 호출하면 `FlowContractError`다. |
| [FLOW-19] | `classes/FlowRuntime/` | `onApplicationTerminated`. 재실행 때는 끝나지 않는다. |
| [FLOW-20] | `classes/Failures/Crashed/`, `classes/Flow/` | `run`, 결과 처리기, `action` 콜백이 던진 오류는 그 코드가 속한 실행의 `Failure.Crashed`가 되고, 값은 던져진 오류다. `onError`가 있으면 알리고, 오류를 다시 던지지는 않는다. |
| [ACT-1] | `classes/Flow/` | 화면과 Flow 호출은 하나의 Flow 실행에 속한다. |
| [ACT-2] | `classes/Flow/` | Flow 호출은 Flow 인스턴스로만 시작한다. |
| [ACT-3] | `classes/FlowRuntime/`, `classes/Flow/classes/Invocation/` | View는 라우터 구현체가 붙이는 화면, Flow 호출은 `Invocation`이다. System Action은 `run`, 처리기, `action` 콜백 안에서 시작한다. 반환한 Promise가 수행 중인 동안 활성이다. |
| [ACT-4] | `classes/Flow/classes/Invocation/` | Flow 호출도 Action이다. |
| [ACT-5] | `classes/Flow/` | 흐름도는 진입점과 처리기의 코드로 표현한다. |
| [ACT-6] | `classes/Flow/`, `classes/Flow/classes/Invocation/`, `classes/FlowRuntime/` | 화면은 붙어 있는 동안, 코드는 실행 중인 동안, Flow 호출은 호출된 Flow나 그 후속 Flow 중 하나가 활성인 동안. |
| [ACT-7] | `classes/Flow/classes/Invocation/`, `classes/FlowRuntime/` | `invoke`가 돌려준 핸들의 `release()`, `ViewHost.releaseViews`. |
| [ACT-8] | `classes/Flow/` | `release: true`일 때만 해제한다. |
| [ACT-9] | `classes/Flow/` | `complete(value, { release: true })`. 화면 일부는 라우터의 내비게이션 코드로 닫는다. |
| [ACT-10] | `classes/Flow/classes/Invocation/`, `classes/Flow/` | 호출된 Flow와 후속 Flow를 모두 해제하고 자식부터 종료한다. |
| [ACT-11] | `classes/Flow/` | 화면을 요구하지 않는다. |
| [COMP-1] | `classes/Flow/` | `invoke`. |
| [COMP-2] | `classes/Flow/` | 처리기는 활성 Action이 없어도 실행하고, 끝난 뒤(Promise면 끝난 뒤) 종료를 판단한다. 버블링도 처리 안에서 일어난다. |
| [COMP-3] | `classes/Flow/` | `onFailed`에 등록한 `Failure.handle` 처리기 중 첫 일치 하나만 실행한다. |
| [COMP-4] | `classes/Flow/` | 대상은 호출자의 자식이 된다. |
| [COMP-5] | `classes/Flow/` | 후속 실행을 등록한 뒤 완료를 전달하고, 해제되지 않은 후속 실행의 진입점을 실행한다. |
| [COMP-6] | `classes/Flow/` | `forwardCompletion`. 형식이 다르면 변환 함수를 요구하는 타입 오류다. 넘겨받은 처리기는 다음 인계에서 다시 넘길 수 있다. |
| [COMP-7] | `classes/Flow/` | 후속 Flow의 실패는 그 인계가 이어진 Flow 호출의 처리기만 본다. 없으면 버블링하지 않는다. |
| [COMP-8] | `classes/Flow/` | `successors`에 없는 대상에 인계하면 `FlowContractError`다. `successors`를 생략한 경우에도 타입 검사에서 거부한다. |
| [COMP-9] | `classes/Flow/classes/Invocation/` | `handedOff`. |
| [COMP-10] | `classes/FlowRuntime/` | 트리를 닫고 해제한 뒤 host를 초기화하고 새 ApplicationFlow를 시작한다. 새 ApplicationFlow 실행은 본문이 돌기 전에 현재 트리가 되므로, 그 본문이 요청한 재실행도 새 트리를 버린다. |
| [COMP-11] | `classes/Flow/` | 후속 Flow는 인계한 Flow와 같은 부모를 둔다. |
| [COMP-12] | `classes/FlowRuntime/` | 현재 Flow를 지정하지 않는다. |
| [COMP-13] | `classes/Flow/` | 처리기가 있으면 그 Flow가 처리한다. |
| [COMP-14] | `classes/Flow/` | 일치하는 처리기가 없으면 같은 실패 인스턴스로 버블링한다. 완료 시 정리로 생긴 취소에는 기본 처리기가 있다. |
| [COMP-15] | `classes/Flow/` | ApplicationFlow가 처리하지 않으면 애플리케이션이 종료된다. |
| [COMP-16] | `classes/Flow/` | 외부 사건은 Flow 본문이 일반 코드로 구독한다. 본문이 끝나지 않는 동안 그 Flow는 활성이고, 실행이 끝나면 `signal`이 중단된다. |
| [COMP-17] | — | Scenario는 설계 산출물이라 구현 대상이 아니다. |
| [COMP-18] | — | User Flow도 같다. |
| [COMP-19] | — | 둘 다 실행되지 않는다. |
| [COMP-20] | `classes/Flow/` | ApplicationFlow의 인계는 `FlowContractError`다. 완료를 받을 곳은 없으며, `release: true`를 주면 Action을 해제하고 루트는 유지한다. |
| [COMP-21] | `classes/Flow/` | 넘겨받지 않은 완료는 어디에도 전달하지 않는다. |

경로는 `src/` 기준이다.

## 구현하지 않은 범위

- Scenario와 User Flow([COMP-17]~[COMP-19]). 실행되지 않는 설계 산출물이다.
- 호출 범위 강제. 런타임은 소속 Feature에 따라 호출을 막지 않는다([2.4절](../../docs/ko/02-flow.md#공개-범위)).
- 화면 표시와 화면 사이의 이동. 라우터 구현체가 맡는다.

## 검증

저장소 루트에서 `pnpm build` 후 `pnpm test`를 실행한다. 화면이 사라진 뒤의 비동기 작업과 인계 시 자식 호출의 정리를 확인한다.

## 라이선스

[MIT](../../LICENSE)
