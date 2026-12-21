# @taeyoon0137/flow-react-navigation

[English](README.en.md)

> [!WARNING]
> 이 패키지는 [Flow 기반 설계](../../README.md)의 규칙이 React Native 앱에서 어떻게 동작하는지 보여 주는 **예시 구현**이다. npm에 배포하지만 **테스트 목적으로만 쓰기를 권장한다.**
>
> Flow는 추상화를 다루므로 앱마다 맞춰야 할 부분이 많다. 화면 표시 방식, 오류 처리, 상태 관리, 외부 진입 방식이 모두 그렇다. 이 구현에는 작성자가 고른 방식이 담겨 있다. 실제 서비스에 쓰려면 **포크해서 고쳐 쓰기를 권장한다.** API는 예고 없이 바뀔 수 있다.

[react-navigation](https://reactnavigation.org/) v7로 만든 React Native 앱에서 화면 흐름을 Flow 단위로 짠다. 앱은 이 패키지 하나만 import한다.

## 목차

- [이 패키지로 만드는 것](#이-패키지로-만드는-것), [앱에서 선언할 것](#앱에서-선언할-것)
- [설치](#설치)
- [시작하기](#시작하기): 빈 앱에서 첫 Flow가 화면을 띄우기까지
- [앱 전역 처리](#앱-전역-처리): 쓰는 곳마다 고치지 않고 한 곳에서 정하는 것
- [react-navigation과 함께 쓰기](#react-navigation과-함께-쓰기): 화면의 소속, 뒤로 가기와 취소, 옵션, 타입, 딥링크, 중첩 내비게이터
- [기존 앱에 들여오기](#기존-앱에-들여오기)
- [권장 폴더 구성](#권장-폴더-구성)
- [예시](#예시): 개념서 6장의 세 사례
- [패키지 소스 구성](#패키지-소스-구성), [규칙 대응](#규칙-대응), [구현하지 않은 범위](#구현하지-않은-범위)

## 이 패키지로 만드는 것

Flow는 목적 하나를 수행하는 기능 단위다([FLOW-1]). 로그인, 결제, 게시글 작성처럼 사용자가 하려는 일 하나가 Flow 하나이고, 앱은 Flow가 다른 Flow를 호출하며 이어진다. 이 패키지에서는 다음과 같이 쓴다.

- **`createFlow`로 Flow를 정의한다.** 옵션이 없으면 `createFlow(entry)`, 있으면 `createFlow(options, entry)`를 쓴다. 입력과 완료 값은 필요한 것만 `createFlow<{ input: Order; completed: Receipt }>()(options, entry)`로 지정한다([FLOW-2]). 화면, 상태, 실패, 인계 대상은 각각 `screens`, `state`, `failures`, `successors`에서 추론한다.
- **진입점은 컨텍스트를 받는다.** `{ input, state, setState, navigation, prepare, complete, fail, handoff, restart }`다. `navigation`으로 화면을 열고, `prepare(Target).start(...)`로 다른 Flow를 호출하고, `complete(value)`와 `fail.UploadRejected({ reason })`로 결과를 낸다([FLOW-6]). 진입점과 결과 처리기가 반환한 Promise가 끝날 때까지 실행이 유지된다.
- **진입점에서 정리 함수를 반환할 수 있다.** 예를 들어 `return state.close`로 세션 정리를 맡기면 실행이 끝날 때 한 번 호출된다. 해제된 뒤 비동기 진입점이 정리 함수를 반환하면 즉시 호출된다. 완료만으로는 정리되지 않는다.
- **화면은 Flow에 속한다.** Flow가 `navigation`으로 연 화면은 그 Flow 실행에 속한다. 화면에서 직접 연 route는 앞 route나 상위 route의 소속을 이어받는다. 소속을 이어받지 못한 초기 화면 등은 패키지 내부의 `ForeignFlow` 실행에 속한다. Flow에 등록한 화면은 `flow` prop으로 자기 실행(`input`, `state`, `setState`, `complete`, `fail`, `handoff`, `restart`)을 받는다.
- **화면에서 다른 Flow를 호출할 때는 `useFlow(Target)`을 쓴다.** 이벤트 핸들러에서 `start(input, overrides)`를 부른다. Flow에 등록한 화면이든 기존 화면이든 같다. 결과 처리기는 호출한 쪽의 실행이 받는다.
- **결과는 완료와 실패 두 가지다.** 실행이 활성인 동안 완료를 여러 번 낼 수 있고, 이후 실패하면 같은 호출의 실패 처리 규칙을 따른다([FLOW-12], [COMP-2]).
- **마지막 화면을 닫아도 진행 중인 진입점·결과 처리기나 자식 호출이 있으면 실행이 유지된다.** ApplicationFlow 외의 실행이 결과를 내지 않고 끝나면 취소가 전달된다([ACT-6], [FLOW-10], [FLOW-14]).
- **앱 전체의 뿌리는 ApplicationFlow다.** 루트 내비게이션에 `application`으로 넘긴 Flow가 앱이 시작할 때 실행되고, 앱이 살아 있는 동안 끝나지 않는다([FLOW-18]).
- **Feature는 Flow를 묶는다.** `createFeature({ flows, screens? })`로 만들고, 다른 Feature에서는 공개 배럴이 내보낸 Flow를 호출한다([FEAT-1]).

용어와 규칙의 정의는 [개념서](../../README.md)에 있다. 이 문서는 개념서를 읽지 않아도 따라올 수 있게 썼다.

### 앱에서 선언할 것

| 작업 | 앱에서 작성할 코드 | 패키지가 처리하는 일 |
| --- | --- | --- |
| 앱에 처음 연결 | `AppStack`에 `groups: features`를 지정하고 `RootNavigator`에 스택을 등록한다. 같은 파일에서 `FeatureList`에 `features`를 연결한다. `createFlowNavigation(AppStack)`이 반환한 컴포넌트에 `application`을 넘긴다. | ApplicationFlow를 시작하고 route의 소속과 실행 수명을 관리한다. |
| Feature 추가 | `createFeature({ flows })`로 만들고 `features/index.ts`에서 내보낸다. | Flow와 화면을 한 그룹으로 묶고 `FlowList`를 추론한다. |
| Flow 추가 | `createFlow({ screens }, entry)`로 선언해 `flows/index.ts`에서 내보낸다. 화면이 없으면 `screens`를 생략한다. | 호출마다 실행을 만들고 결과 전달, 취소, 인계와 해제를 처리한다. |
| 화면 추가 | 화면의 타입 파일에서 Props를 정하고 `screens` 배럴로 컴포넌트를 내보낸다. | 화면 배럴과 `ScreenParams`에서 경로와 입력을 추론하고 소속을 확인한다. |
| 화면에서 조회·저장 | 기존 React 훅과 이벤트 처리기를 그대로 쓴다. | 화면에서 직접 시작한 작업의 수명과 취소는 앱과 클라이언트가 관리한다. |
| 실행 상태 공유 | `state`로 초기화하고 `flow.setState`로 갱신한다. | 같은 실행의 화면에 새 상태를 전달한다. |

[정적 구성](#1-화면을-등록한다)에서는 화면을 추가해도 `AppStack`이나 전역 경로 목록을 수정하지 않는다. 어떤 실패를 처리할지, 외부 링크를 어느 Flow로 보낼지, 데이터를 어디에 저장할지는 앱에서 정한다.

## 설치

```bash
pnpm add @taeyoon0137/flow-react-navigation @react-navigation/native
```

react-navigation 자체와 쓸 내비게이터(이 문서의 예시는 `@react-navigation/native-stack`)는 [react-navigation의 시작 안내](https://reactnavigation.org/docs/getting-started)대로 설치한다. 이 패키지가 요구하는 버전은 `@react-navigation/native` 7.5.3 이상의 7.x, `react` 19.1.0 이상이다. 개발과 타입 검사에는 `@react-navigation/native` 7.5.3, `react` 19.3.0, `react-native` 0.88.2을 썼다.

## 시작하기

빈 React Native 앱에서 출발한다. 홈 화면에서 메모를 쓰고, 저장하면 메모 화면을 보여 주고, 시트를 내리면 홈에 머무는 앱을 만든다. 단계마다 완성된 코드를 보이고, 그 단계가 왜 필요한지 설명한다. 파일 위치는 [권장 폴더 구성](#권장-폴더-구성)을 따른다. 예제에서 `@/`는 `src/`를 가리킨다. TypeScript와 번들러에서 이 별칭을 설정한다. Expo 샘플은 [tsconfig.json](../../examples/journal/tsconfig.json)에 설정을 둔다.

```text
src/
├── index.ts
├── apps/
│   ├── App/
│   │   └── App.tsx
│   ├── AppStack/
│   │   ├── AppStack.ts
│   │   └── AppStack.type.ts
│   └── AppContainer/
│       └── AppContainer.tsx
└── features/
    ├── ApplicationFeature/
    │   ├── ApplicationFeature.ts
    │   ├── utils/
    │   │   ├── handleLink.ts
    │   │   └── openEntry.ts
    │   ├── flows/ApplicationFlow/
    │   └── screens/LaunchScreen/
    └── HomeFeature/
        ├── HomeFeature.ts
        └── flows/
            ├── HomeFlow/
            │   ├── HomeFlow.ts
            │   └── screens/
            │       ├── HomeScreen/
            │       └── NoteScreen/
            └── NoteComposeFlow/
                ├── NoteComposeFlow.ts
                └── screens/
                    └── NoteComposeScreen/
                        └── components/NoteEditor/
```

### 1. 화면을 등록한다

`createFeature`는 각 Feature의 배럴을 읽어 React Navigation의 화면 그룹을 만든다. `AppStack`은 `features` 배럴을 `groups`에 한 번 넘긴다. 이 문서는 react-navigation의 정적 구성(`createNativeStackNavigator({ groups })`)을 기본으로 쓴다. 동적 구성은 [6단계](#6-루트-내비게이션을-flow에-연결한다)에서 다룬다. Flow는 등록된 route 이름으로 화면을 연다. 라이브러리는 각 Flow의 화면을 `ReactNavigation.RootParamList`에 자동으로 등록한다. 앱은 `AppStack.type.ts`에서 실제 스택을 `RootNavigator`에 한 번 연결한다. 화면에서 `useNavigation()`을 호출하면 `navigate`, `push`, `replace`가 같은 경로 이름과 params를 검사한다.

맨 앞의 `Launch`는 내비게이터가 처음 그리는 초기 route다. 컨테이너가 그린 route는 Flow가 열지 않았으므로, 그 화면을 맡은 Flow가 아니라 `ForeignFlow`에 속한다([화면이 속하는 Flow](#화면이-속하는-flow)). 그래서 Flow가 여는 화면을 초기 route로 두지 않고, 시작 화면을 따로 둔다. 첫 Flow가 이 화면을 자기 화면으로 바꾼다.

`@/features/HomeFeature`는 `HomeFeature`와 모든 Flow를 이름으로 내보낸다. 다른 Feature에서는 `import { HomeFeature } from "@/features/HomeFeature"`로 가져와 `HomeFeature.HomeFlow`를 호출한다. `@/features`에서는 각 Feature의 객체만 다시 내보낸다. `AppStack`은 이 배럴 전체를 `groups`에 넘긴다. 메모 내용을 바로 입력받으려면 `NoteComposeFlow`를 호출하고, 홈 화면을 먼저 보여 주려면 `HomeFlow`를 호출한다. 각 Flow 선언의 `@remarks`에 선택 기준을 적고 `@see`로 관련 Flow를 연결한다. `@deprecated`는 실제로 사용 중단을 권고할 때만 쓴다.

루트의 `AppStack.type.ts`에서 `FeatureList`에 Feature 배럴을 한 번 연결한다. `FlowList`와 `ScreenList`는 이 배럴에서 추론한다. 화면 파일에서 자기 Flow를 가져올 필요가 없다.

새 Flow를 추가할 때는 해당 Feature의 `flows/index.ts`에서 한 번 내보낸다. 화면이 있는 Flow는 자신의 `screens` 배럴을 `createFlow`의 `screens` 옵션에 연결한다. `createFeature({ flows })`가 각 Flow의 화면을 하나의 그룹으로 모은다. 화면의 등록 정보만으로는 어떤 실행이 그 화면을 열어야 하는지 알 수 없다. 라이브러리는 이 연결을 통해 화면을 렌더링할 때 실제 실행이 해당 Flow에 속하는지 검사한다. `Launch`처럼 특정 Flow가 열지 않는 화면은 Feature의 `screens/`에 두고 `createFeature({ flows, screens })`의 `screens`로 넘긴다. 두 배럴을 객체 하나로 펼치면 같은 이름의 Flow와 일반 화면이 서로 덮어쓸 수 있다. 화면 이름은 두 배럴을 통틀어 고유해야 한다.

모든 화면 옆에 `화면이름.type.ts`를 둔다. Flow 화면의 Props는 `FlowScreenProps`로 정의한다. 입력이 있는 화면은 같은 파일에서 `ScreenParams`에 경로 이름과 입력 타입을 한 번 연결한다. `FlowScreenProps`에는 항상 Flow 이름과 화면 이름만 넘긴다. 화면 폴더의 `index.ts`가 `export { default as Note } from "./NoteScreen"`으로 경로 이름을 붙이고 타입은 `export *`로 내보낸다. 상위 `screens/index.ts`는 화면 폴더를 다시 내보낸다. 경로 이름은 스택 안에서 고유해야 한다.

```ts
// src/features/ApplicationFeature/screens/LaunchScreen/LaunchScreen.type.ts
export type LaunchScreenParams = undefined;
```

```tsx
// src/features/ApplicationFeature/screens/LaunchScreen/LaunchScreen.tsx
const LaunchScreen = () => null;

LaunchScreen.options = { headerShown: false } as const;

export default LaunchScreen;
```

```ts
// src/features/ApplicationFeature/screens/LaunchScreen/index.ts
export { default as Launch } from "./LaunchScreen";
export * from "./LaunchScreen.type";
```

```ts
// src/features/ApplicationFeature/screens/index.ts
export * from "./LaunchScreen";
```

```ts
// src/apps/AppStack/AppStack.ts
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import * as features from "@/features";

const AppStack = createNativeStackNavigator({
  initialRouteName: "Launch",
  groups: features,
});

export default AppStack;
```

```ts
// src/apps/AppStack/AppStack.type.ts
import type * as features from "@/features";
import type AppStack from "./AppStack";

export type AppStackType = typeof AppStack;

// Module augmentation
declare module "@react-navigation/native" {
  interface RootNavigator extends AppStackType {}
}

type Features = typeof features;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface FeatureList extends Features {}
}
```

```ts
// src/apps/AppStack/index.ts
export { default as AppStack } from "./AppStack";

export type * from "./AppStack.type";
```

세 화면은 다음 단계들에서 만든다.

### 2. 화면을 띄우는 Flow를 만든다

`HomeFlow`는 홈 화면을 띄운다. `createFlow`에 화면 배럴을 담은 옵션과 진입점 함수를 차례로 넘긴다. 화면을 사용하지 않으면 `screens`를 생략한다.

- `name`은 오류 메시지와 오류 보고에 쓰이는 이름이다. 기본값은 진입점 함수의 이름이며 익명 함수면 `Flow`다. 압축 뒤에도 같은 이름이 필요하면 직접 적는다.
- 직접 내는 실패는 `failures: { UploadRejected }`, 인계 대상은 `successors: { PostViewFlow }`처럼 한 번씩 선언한다. 화면에서는 이 두 정의를 다시 가져오지 않고 `flow.fail.UploadRejected({ reason })`과 `flow.handoff.PostViewFlow(input)`을 사용한다. 필요한 항목만 선언한다.
- 진입점은 Flow가 호출될 때마다 한 번 실행된다.

`navigation`은 앱의 내비게이션이다. 여기로 연 route는 이 Flow 실행에 속한다. 그 route가 내비게이션 상태에 남아 있는 동안 `HomeFlow`는 끝나지 않는다([ACT-6]). `HomeFlow`는 앱의 첫 화면을 맡으므로 `navigate` 대신 `reset`으로 시작 화면을 홈 화면으로 바꾼다. `navigate`로 열면 홈 화면 아래에 시작 화면이 남아, 뒤로 가기가 시작 화면으로 돌아간다.

```ts
// src/features/HomeFeature/flows/HomeFlow/HomeFlow.ts
import { createFlow } from "@taeyoon0137/flow-react-navigation";

import * as screens from "./screens";

/**
 * ### HomeFlow
 *
 * Shows the home screen, where the user writes and reads notes.
 */
const HomeFlow = createFlow(
  { screens },
  ({ navigation }) => {
    // Replaces the launch screen, so home is the first screen of the stack.
    navigation.reset({ index: 0, routes: [{ name: "Home" }] });
  },
);

export default HomeFlow;
```

### 3. 화면에서 Flow를 호출한다

화면은 `useFlow(Target)`으로 호출할 Flow를 준비하고, 이벤트 핸들러에서 `start`를 부른다. 준비는 렌더링 중에 해도 안전하다. 렌더링은 아무 Flow도 시작하지 않는다. `start`를 부를 때마다 별도 실행이 만들어지고, 결과 처리기는 화면이 속한 Flow가 받는다. 화면이 사라졌거나 다른 실행의 화면이 된 뒤에 만료된 준비에서 `start`를 부르면 아무것도 시작하지 않고 `undefined`를 반환한다. 이미 시작한 호출은 그대로 유지된다.

쓰기 버튼은 `NoteComposeFlow`를 시작하고, 완료를 받으면 메모 화면을 열고, 취소는 무시한다. 읽기 버튼은 같은 Flow 안에서 이동하므로 `useNavigation()`으로 `Note`를 직접 연다. 호출은 [4단계](#4-다른-flow를-호출한다)에서 만든다. `FlowScreenProps<"HomeFlow", "Home">`의 `flow`는 지금 홈 화면을 연 실행이다. 이 예제는 쓰지 않지만, 라이브러리가 렌더 전에 소속을 확인한다. 이 화면을 맡은 실행이 `HomeFlow`가 아니면 `FlowContractError`가 발생한다.

```ts
// src/features/HomeFeature/flows/HomeFlow/screens/HomeScreen/HomeScreen.type.ts
import type { FlowScreenProps } from "@taeyoon0137/flow-react-navigation";

export type HomeScreenProps = FlowScreenProps<"HomeFlow", "Home">;
```

```tsx
// src/features/HomeFeature/flows/HomeFlow/screens/HomeScreen/HomeScreen.tsx
import { useNavigation } from "@react-navigation/native";
import { Button, View } from "react-native";

import { Failure, useFlow } from "@taeyoon0137/flow-react-navigation";

import { NoteComposeFlow } from "@/features/HomeFeature/flows/NoteComposeFlow";

import type { HomeScreenProps } from "./HomeScreen.type";

const HomeScreen = (_props: HomeScreenProps) => {
  const navigation = useNavigation();
  const noteComposeFlow = useFlow(NoteComposeFlow, {
    onCompleted: (text) => navigation.push("Note", { text }),
    onFailed: { Cancelled: Failure.Cancelled.ignore },
  });

  const write = () => noteComposeFlow.start();

  return (
    <View style={{ padding: 16 }}>
      <Button title="Write" onPress={write} />
      <Button title="Read example" onPress={() => navigation.push("Note", { text: "Hello" })} />
    </View>
  );
};

export default HomeScreen;
```

첫 인자가 `"HomeFlow"`이면 두 번째 인자는 그 Flow가 내보낸 `"Home"` 또는 `"Note"`만 허용한다. `Note`의 입력은 `NoteScreenParams`로 한 번 정의한다.

경로를 식별하는 입력은 `route.params`로 전달한다. 실행의 여러 화면이 함께 읽는 값은 `state`에 두고 `flow.setState(previous => ({ ...previous, saved: true }))`처럼 갱신한다. 새 값이나 갱신 함수를 받을 수 있다. 같은 객체를 직접 수정하면 갱신되지 않는다. 화면은 렌더 시점의 값을 받고 진입점의 컨텍스트에서 `context.state`를 읽으면 최신 값을 얻는다. 화면 하나에서만 쓰는 값은 React의 `useState`에 둔다.

```ts
// src/features/HomeFeature/flows/HomeFlow/screens/NoteScreen/NoteScreen.type.ts
import type { FlowScreenProps } from "@taeyoon0137/flow-react-navigation";

export type NoteScreenProps = FlowScreenProps<"HomeFlow", "Note">;

export type NoteScreenParams = {
  /**
   * ### text
   *
   * The saved content to display.
   */
  readonly text: string;
};

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface ScreenParams {
    Note: NoteScreenParams;
  }
}
```

```tsx
// src/features/HomeFeature/flows/HomeFlow/screens/NoteScreen/NoteScreen.tsx
import { Text, View } from "react-native";

import type { NoteScreenProps } from "./NoteScreen.type";

const NoteScreen = ({ route }: NoteScreenProps) => (
  <View style={{ padding: 16 }}>
    <Text>{route.params.text}</Text>
  </View>
);

export default NoteScreen;
```

```ts
// src/features/HomeFeature/flows/HomeFlow/screens/HomeScreen/index.ts
export { default as Home } from "./HomeScreen";
export * from "./HomeScreen.type";
```

```ts
// src/features/HomeFeature/flows/HomeFlow/screens/NoteScreen/index.ts
export { default as Note } from "./NoteScreen";
export * from "./NoteScreen.type";
```

```ts
// src/features/HomeFeature/flows/HomeFlow/screens/index.ts
export * from "./HomeScreen";
export * from "./NoteScreen";
```

```ts
// src/features/HomeFeature/flows/HomeFlow/index.ts
export { default as HomeFlow } from "./HomeFlow";
```

### 4. 다른 Flow를 호출한다

`NoteComposeFlow`는 메모 내용만 완료 값으로 전달하므로 계약에 `completed`만 쓴다. 입력을 생략하면 호출자는 `start()`로 시작할 수 있다.

```ts
// src/features/HomeFeature/flows/NoteComposeFlow/NoteComposeFlow.ts
import { createFlow } from "@taeyoon0137/flow-react-navigation";

import * as screens from "./screens";

import type { HomeFlow } from "../HomeFlow";

/**
 * ### NoteComposeFlow
 *
 * Opens a note editor and returns the saved text.
 *
 * @remarks
 * Invoke directly to collect text from the current screen.
 * Start with HomeFlow to let the user choose when to write and show the saved note.
 *
 * @see {@link HomeFlow}
 */
const NoteComposeFlow = createFlow<{ completed: string }>()(
  { screens },
  ({ navigation }) => navigation.navigate("NoteCompose"),
);

export default NoteComposeFlow;
```

`NoteEditor`는 `onSave(text)`만 호출한다. 화면에서 `complete.release(text)`를 호출하면 완료를 전달한 뒤 시트가 닫힌다. 사용자가 돌아와 다시 저장할 수 있게 하려면 `complete(text)`를 쓴다.

```ts
// src/features/HomeFeature/flows/NoteComposeFlow/screens/NoteComposeScreen/components/NoteEditor/NoteEditor.type.ts
export interface NoteEditorProps {
  /**
   * ### onSave
   *
   * Submits the text when the user presses Save.
   *
   * @param text - The current content of the note.
   */
  readonly onSave: (text: string) => void;
}
```

```tsx
// src/features/HomeFeature/flows/NoteComposeFlow/screens/NoteComposeScreen/components/NoteEditor/NoteEditor.tsx
import { useState } from "react";
import { Button, TextInput, View } from "react-native";

import type { NoteEditorProps } from "./NoteEditor.type";

const NoteEditor = ({ onSave }: NoteEditorProps) => {
  const [text, setText] = useState("");
  return (
    <View style={{ padding: 16 }}>
      <TextInput value={text} onChangeText={setText} placeholder="Write a note" />
      <Button title="Save" onPress={() => onSave(text)} />
    </View>
  );
};

export default NoteEditor;
```

```ts
// src/features/HomeFeature/flows/NoteComposeFlow/screens/NoteComposeScreen/components/NoteEditor/index.ts
export { default as NoteEditor } from "./NoteEditor";
export * from "./NoteEditor.type";
```

```ts
// src/features/HomeFeature/flows/NoteComposeFlow/screens/NoteComposeScreen/components/index.ts
export * from "./NoteEditor";
```

```ts
// src/features/HomeFeature/flows/NoteComposeFlow/screens/NoteComposeScreen/NoteComposeScreen.type.ts
import type { FlowScreenProps } from "@taeyoon0137/flow-react-navigation";

export type NoteComposeScreenProps = FlowScreenProps<"NoteComposeFlow", "NoteCompose">;
```

```tsx
// src/features/HomeFeature/flows/NoteComposeFlow/screens/NoteComposeScreen/NoteComposeScreen.tsx
import { NoteEditor } from "./components";

import type { NoteComposeScreenProps } from "./NoteComposeScreen.type";

const NoteComposeScreen = ({ flow: noteComposeFlow }: NoteComposeScreenProps) => {
  return <NoteEditor onSave={(text) => noteComposeFlow.complete.release(text)} />;
};

NoteComposeScreen.options = {
  presentation: "formSheet",
  sheetAllowedDetents: "fitToContents",
  headerShown: false,
} as const;

export default NoteComposeScreen;
```

```ts
// src/features/HomeFeature/flows/NoteComposeFlow/screens/NoteComposeScreen/index.ts
export { default as NoteCompose } from "./NoteComposeScreen";
export * from "./NoteComposeScreen.type";
```

```ts
// src/features/HomeFeature/flows/NoteComposeFlow/screens/index.ts
export * from "./NoteComposeScreen";
```

```ts
// src/features/HomeFeature/flows/NoteComposeFlow/index.ts
export { default as NoteComposeFlow } from "./NoteComposeFlow";
```

```ts
// src/features/HomeFeature/flows/index.ts
export * from "./HomeFlow";
export * from "./NoteComposeFlow";
```

```ts
// src/features/HomeFeature/HomeFeature.ts
import { createFeature } from "@taeyoon0137/flow-react-navigation";

import * as flows from "./flows";

const HomeFeature = createFeature({ flows });

export default HomeFeature;
```

```ts
// src/features/HomeFeature/index.ts
export { default as HomeFeature } from "./HomeFeature";
export * from "./flows";
```

`useFlow(Target, defaults)`와 `prepare(Target, defaults)`는 선택한 기본 처리기를 등록하고 호출을 준비한다. 3단계에서 버튼은 `noteComposeFlow.start()`로 실행을 시작한다. 완료하면 메모 화면을 열고 취소하면 홈에 머문다. 처리하지 않은 실패는 그대로 올라간다([COMP-14]).

입력은 `start(input, overrides)`의 첫 인자로 전달한다. 두 번째 인자로 해당 호출의 `onCompleted`나 개별 실패 처리기를 바꿀 수 있다. 실패는 호출별 처리기를 등록 순서대로 확인한 뒤 기본 처리기를 확인하며 처음 일치한 하나만 실행한다. 입력이 없는 경우 공통 처리기는 준비할 때 지정하고 한 번만 바꾸려면 `start(undefined, overrides)`를 쓴다. 같은 소유 실행과 대상을 유지하면 다시 렌더링해도 준비 객체와 `start`의 참조가 유지된다. 새 호출은 커밋된 처리기를 사용하고 이미 시작한 호출은 반복 완료에도 기존 처리기를 유지한다.

값 없이 완료하면서 현재 Action을 해제하려면 `complete.release()`를 쓴다. 완료 값이 있으면 `complete.release(result)`로 전달한다. `complete()`만 호출하면 계속 완료를 낼 수 있다([FLOW-12], [ACT-9]).

Flow 안의 코드에서 다른 Flow를 호출할 때는 컨텍스트의 `prepare`를 쓴다. `prepare(HomeFeature.HomeFlow).start(...)`가 그 예이며, 컴포넌트에서는 이 함수 대신 `useFlow`를 쓴다.

### 5. ApplicationFlow를 만든다

ApplicationFlow는 앱이 시작할 때 실행되는 Flow다. 앱의 첫 Flow를 호출하고, 앱이 살아 있는 동안 끝나지 않는다. 다른 Flow는 ApplicationFlow를 호출할 수 없다([FLOW-18]).

```ts
// src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts
import { createFlow } from "@taeyoon0137/flow-react-navigation";

import { HomeFeature } from "@/features/HomeFeature";

const ApplicationFlow = createFlow(({ prepare }) => {
  prepare(HomeFeature.HomeFlow).start();
});

export default ApplicationFlow;
```

```ts
// src/features/ApplicationFeature/flows/ApplicationFlow/index.ts
export { default as ApplicationFlow } from "./ApplicationFlow";
```

```ts
// src/features/ApplicationFeature/flows/index.ts
export * from "./ApplicationFlow";
```

```ts
// src/features/ApplicationFeature/ApplicationFeature.ts
import { createFeature } from "@taeyoon0137/flow-react-navigation";

import * as flows from "./flows";
import * as screens from "./screens";

const ApplicationFeature = createFeature({ flows, screens });

export default ApplicationFeature;
```

```ts
// src/features/ApplicationFeature/index.ts
export { default as ApplicationFeature } from "./ApplicationFeature";
export * from "./flows";
```

```ts
// src/features/index.ts
export { ApplicationFeature } from "./ApplicationFeature";
export { HomeFeature } from "./HomeFeature";
```

### 6. 루트 내비게이션을 Flow에 연결한다

모듈 최상위에서 `createFlowNavigation(AppStack)`을 한 번 호출하고 그 결과를 앱의 루트에 그린다. 정적 내비게이터를 넘기면 이 함수가 내부에서 `createStaticNavigation`을 호출한다. 기존 앱에서 만들어 둔 내비게이션 컴포넌트도 받을 수 있다. 이 컴포넌트는 처음 마운트될 때, 컨테이너를 그리기 전에 `application`의 Flow를 한 번 호출한다. 그 뒤로는 route와 Flow 실행이 서로 맞게 유지된다. 새 route는 [화면이 속하는 Flow](#화면이-속하는-flow)의 규칙에 따라 소속이 정해진다. 사용자가 Flow의 마지막 route를 떠났을 때 그 Flow에 실행 중인 코드도, 아직 끝나지 않은 하위 Flow도 없으면 그 Flow가 끝난다([뒤로 가기와 취소](#뒤로-가기와-취소)).

```tsx
// src/apps/App/App.tsx
import { createFlowNavigation } from "@taeyoon0137/flow-react-navigation";

import { ApplicationFlow } from "@/features/ApplicationFeature";
import { AppStack } from "../AppStack";

const Navigation = createFlowNavigation(AppStack);

const App = () => {
  return <Navigation application={ApplicationFlow} />;
};

export default App;
```

아래 `Notes`는 네이티브 앱에서 등록한 이름에 맞춘다. Expo에서는 [샘플 진입점](../../examples/journal/src/index.ts)처럼 등록한다.

```ts
// src/apps/App/index.ts
export { default as App } from "./App";
```

```tsx
// src/apps/AppContainer/AppContainer.tsx
import { SafeAreaProvider } from "react-native-safe-area-context";
import { App } from "../App";

const AppContainer = () => {
  return <SafeAreaProvider><App /></SafeAreaProvider>;
};

export default AppContainer;
```

```ts
// src/apps/AppContainer/index.ts
export { default as AppContainer } from "./AppContainer";
```

```ts
// src/apps/index.ts
export * from "./App";
export * from "./AppContainer";
export * from "./AppStack";
```

```ts
// src/index.ts
import { AppRegistry } from "react-native";
import { AppContainer } from "./apps";

AppRegistry.registerComponent("Notes", () => AppContainer);
```

돌려받은 컴포넌트는 감싼 컴포넌트의 속성(`theme`, `linking`, `fallback`, `onReady`, `onStateChange` 등)을 그대로 받아 넘긴다. `onReady`와 `onStateChange`는 Flow가 route를 확인한 뒤에 불린다. `ref`는 이 컴포넌트가 직접 연결하므로 받지 않는다. `linking`과 `onLink`를 모두 생략하면 딥링크는 꺼져 있다. 쓰는 방법은 [딥링크](#딥링크)에 있다.

동적 구성을 쓰는 앱은 react-navigation의 `NavigationContainer`를 넘기고, 내비게이터를 자식으로 둔다. `linking.config`의 화면 이름도 `RootStackParamList`로 검사한다.

```tsx
// src/apps/App/App.tsx (dynamic configuration)
import { NavigationContainer } from "@react-navigation/native";
import { createFlowNavigation } from "@taeyoon0137/flow-react-navigation";

import { ApplicationFlow } from "@/features/ApplicationFeature";
import { AppStackNavigator } from "../AppStack";

const Navigation = createFlowNavigation(NavigationContainer);

const App = () => {
  return (
    <Navigation application={ApplicationFlow}>
      <AppStackNavigator />
    </Navigation>
  );
};

export default App;
```

### 7. 동작을 확인한다

앱을 열면 `ApplicationFlow`가 `HomeFlow`를 호출하고, `HomeFlow`가 시작 화면을 홈 화면으로 바꾼다.

- **Write를 누른다.** `HomeScreen`이 `NoteComposeFlow`를 시작하고, `NoteComposeFlow`가 시트를 연다.
- **Save를 누른다.** `NoteComposeScreen`이 완료를 내고, `onCompleted`가 메모 화면을 연다. 그다음 `complete.release`가 시트 route를 지운다.
- **저장하지 않고 시트를 닫는다.** 시트 route가 내비게이션 상태에서 빠지면 `NoteComposeFlow`에 남은 화면이 없다. 이 Flow는 결과를 낸 적이 없으므로 취소로 끝나고, 취소 처리기가 실행되어 사용자는 홈에 머문다.

## 앱 전역 처리

아래 항목은 쓰는 곳마다 코드를 고치지 않고 앱의 한 곳에서 정한다.

| 무엇 | 어디서 | 효과 |
| --- | --- | --- |
| 앱이 시작할 Flow | 루트 내비게이션의 `application` | 앱의 뿌리인 ApplicationFlow가 된다. |
| 오류 보고 | 루트 내비게이션의 `onError` | 런타임이 실행한 코드의 오류를 받는다. |
| 앱의 비정상 종료 | 루트 내비게이션의 `onApplicationTerminated` | ApplicationFlow까지 올라와 처리되지 않은 실패를 받는다. |
| 화면 그룹 | `AppStack`의 `groups: features` | 각 Feature가 내보낸 화면을 함께 등록한다. |
| 화면 표시 방식 | 스택이나 Feature의 `screenOptions`, 화면의 `options` | 공통 옵션을 적용하고 화면마다 필요한 값만 바꾼다. |
| 실패의 종류 | `src/failures/`의 공개 배럴 | 실패의 뜻과 값의 형식이 앱 전체에서 같다. |
| 처리되지 않은 실패와 장애 | ApplicationFlow의 처리기 | ApplicationFlow에 도달한 실패를 처리한다. |
| 외부 진입 | `onLink` 또는 장기 구독 | 네이티브 링크는 `onLink`에서, 푸시 알림은 구독한 Flow에서 대상 Flow를 호출한다. |

### 루트 내비게이션에서 정하는 것

```tsx
// src/apps/App/App.tsx
import { createFlowNavigation } from "@taeyoon0137/flow-react-navigation";

import { ApplicationFlow } from "@/features/ApplicationFeature";
import { AppStack } from "../AppStack";

declare const crashReporter: { record(error: unknown, tags: Record<string, string>): void };

const Navigation = createFlowNavigation(AppStack);

const App = () => {
  return (
    <Navigation
      application={ApplicationFlow}
      onError={(error, { flow }) => crashReporter.record(error, { flow })}
      onApplicationTerminated={(failure) => crashReporter.record(failure, { terminated: failure.code })}
    />
  );
};

export default App;
```

- `application`에는 입력이 없는 Flow를 넘긴다. 처음 마운트될 때 한 번만 읽고, 다시 렌더링하면서 다른 Flow를 넘겨도 새로 시작하지 않는다. 루트가 언마운트되면 이전 실행 트리와 구독을 정리한다.
- `onError`는 진입점이나 결과 처리기가 던진 오류를 받는다. 이들이 반환한 Promise가 거부된 경우도 같다. `flow`는 오류를 던진 Flow의 `name`이다. 오류를 던진 Flow는 그 오류를 값으로 담은 장애(`Failure.Crashed`)를 낸다([FLOW-20]). 그래서 `onError`는 보고만 맡고, 런타임은 그 오류를 다시 던지지 않는다. `onError`를 주지 않으면 오류는 장애로만 남는다.
- `onApplicationTerminated`는 ApplicationFlow가 처리하지 않은 실패를 받는다. 이 실패가 오면 앱은 끝난 것이다([FLOW-19], [COMP-15]). 이 속성을 주지 않으면 런타임의 호출 스택 밖에서 `ApplicationTerminatedError`가 던져진다.
- 두 콜백은 렌더링할 때마다 바뀌어도 된다. 루트 내비게이션은 늘 마지막에 받은 콜백을 부른다.

### 화면 등록과 화면 종류별 옵션

화면별로 바꿀 [표시 옵션](https://reactnavigation.org/docs/screen-options/)만 `NoteComposeScreen.options`처럼 컴포넌트에 둔다. `createFeature`가 화면과 옵션을 함께 등록한다. 그룹의 모든 화면에 같은 옵션을 적용하려면 `screenOptions`를 더한다.

```ts
// src/features/HomeFeature/HomeFeature.ts
import { createFeature } from "@taeyoon0137/flow-react-navigation";

import * as flows from "./flows";

const HomeFeature = {
  ...createFeature({ flows }),
  screenOptions: { headerBackButtonDisplayMode: "minimal" },
} as const;

export default HomeFeature;
```

### 실패 코드를 공유한다

실패 종류마다 `Failure.define`을 한 번 호출한다([FLOW-7]). 문자열은 로그와 오류 메시지에 남길 코드다. 여러 Flow가 같은 실패를 처리할 때는 같은 정의를 가져다 쓴다. 값의 타입은 정의 뒤에 붙인다.

```ts
// src/failures/SessionExpired/SessionExpired.ts
import { Failure } from "@taeyoon0137/flow-react-navigation";

/**
 * ### SessionExpired
 *
 * The server ended the session. The user must sign in again.
 */
const SessionExpired = Failure.define("SessionExpired");

export default SessionExpired;
```

```ts
// src/failures/UploadRejected/UploadRejected.ts
import { Failure } from "@taeyoon0137/flow-react-navigation";

const UploadRejected = Failure.define("UploadRejected")<{ reason: string }>;

export default UploadRejected;
```

```ts
// src/failures/SessionExpired/index.ts
export { default as SessionExpired } from "./SessionExpired";
```

```ts
// src/failures/index.ts
export * from "./SessionExpired";
export * from "./UploadRejected";
export * from "./LockedOut";
```

`failures`에 선언한 이름을 내보낼 때는 `fail.UploadRejected({ reason })`로, 받을 때는 `onFailed: { UploadRejected: ({ reason }) => showToast(reason) }`로 쓴다. 이름으로 지정한 처리기는 실패 값을 받는다. 예약된 이름 `Cancelled`와 `Crashed`는 취소와 장애를 처리한다([FLOW-8], [FLOW-20]). 모든 실패의 원본 인스턴스를 받는 예약 이름 `Failure`는 맨 뒤에 둔다. 하위 호출에서 전파된 실패는 같은 객체에 `...LockedOut.handle(showTimeout)`처럼 펼친다. 호출 대상에 실패를 다시 선언할 필요가 없다. 클래스와 그 하위 클래스를 검사하며 처리기는 실패 값을 받는다.

### 처리되지 않은 실패와 장애를 ApplicationFlow에서 받는다

호출된 Flow의 실패와 장애는 처리기가 없으면 버블링된다([COMP-14]). 후속 Flow의 실패와 장애는 그 부모에서 멈춘다([COMP-7]). ApplicationFlow는 자신에게 도달한 실패만 받으며, 처리하지 않으면 앱이 끝난다([COMP-15]).

```ts
// src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts
import { createFlow } from "@taeyoon0137/flow-react-navigation";

import { SessionExpired } from "@/failures";
import { ErrorFlow } from "../ErrorFlow";
import { MainFlow } from "../MainFlow";

const ApplicationFlow = createFlow(({ prepare, restart }) => {
  prepare(MainFlow, {
    // Handle failures that reach this invocation, including Crashes.
    onFailed: {
      ...SessionExpired.handle(restart),
      Crashed: () => prepare(ErrorFlow).start({ code: "Unexpected" }),
      Failure: (failure) => prepare(ErrorFlow).start({ code: failure.code }),
    },
  }).start();
});

export default ApplicationFlow;
```

- 객체에 등록한 순서대로 검사하고 처음 일치한 하나만 실행한다. `Failure`는 모든 실패에 일치하므로 맨 뒤에 둔다.
- `restart()`는 앱을 처음부터 다시 시작한다. 지금 실행 중인 Flow를 모두 버리고, 컨테이너를 처음 상태로 되돌린 뒤, ApplicationFlow를 새로 실행한다([COMP-10]).
- 여기서도 처리하지 않은 실패는 앱을 끝내고 `onApplicationTerminated`로 간다.

## react-navigation과 함께 쓰기

기존 route를 재사용할지 새로 만들지는 react-navigation이 결정한다. 이 패키지는 새 route를 Flow 실행에 연결하고, 실행이 화면을 해제하면 해당 route를 제거한다. 외부 URL을 Flow로 보내려면 `onLink`를 지정한다.

### 화면이 속하는 Flow

내비게이션 상태의 route는 각각 Flow 실행 하나에 속한다([ACT-1]). 화면 소속은 route가 내비게이션 상태에 처음 나타날 때 정해진다. 같은 key의 params만 바뀌어도 소속은 유지된다.

1. Flow의 `navigation`으로 새로 만든 route는 그 Flow에 속한다.
2. 화면에서 `useNavigation`이나 `Link`처럼 react-navigation을 직접 써서 연 route는 같은 내비게이터의 바로 앞 route와 같은 Flow에 속한다.
3. 앞 route가 없는 route는 그 내비게이터를 담은 route와 같은 Flow에 속한다. 중첩 내비게이터의 첫 route가 이 경우다.
4. 어디에도 해당하지 않는 route는 패키지 내부의 `ForeignFlow` 실행에 속한다. 컨테이너가 처음 그린 초기 route, `linking`이 URL로 연 첫 route, `initialState`로 복원한 route, Flow로 옮기지 않은 기존 화면이 그렇다. 활성인 `ForeignFlow` 실행이 있으면 그 실행에 속하고, 없으면 ApplicationFlow가 새로 호출한 실행에 속한다.

react-navigation의 `linking`이 URL로 연 route도 Flow가 연 것이 아니므로 2번이나 3번 규칙을 따른다. 앞 route나 내비게이터를 담은 route가 Flow에 속하면 그 Flow에, `ForeignFlow`에 속하면 `ForeignFlow`에 속한다. 초기 route에서 화면이 직접 연 route도 2번 규칙에 따라 `ForeignFlow`에 속한다. 화면이 route를 연 바로 뒤에 Flow가 `navigation`으로 이동해도, 화면이 연 route는 그 Flow에 속하지 않고 2번 규칙을 따른다. `preload`로 미리 만든 route는 내비게이터의 `routes`에 들어올 때 소속이 정해진다. 그 전에 화면을 렌더링하면 `useFlow`가 소속을 찾지 못할 수 있다.

`ForeignFlow`는 앱이 가져다 쓰지 않는다. `ForeignFlow`에 속한 화면도 다른 화면과 똑같이 `useFlow(Target)`으로 Flow를 호출한다. Flow로 옮기지 않은 화면이 Flow를 부르는 통로가 이것이다([기존 앱에 들여오기](#기존-앱에-들여오기)). ApplicationFlow는 첫 렌더 전에 `ForeignFlow`를 호출해 첫 route를 기다리게 한다. 이 실행의 마지막 route가 사라지고 진행 중인 작업이나 자식 호출도 없으면 결과 없이 종료되어 취소를 낸다. ApplicationFlow는 이 취소를 받아 다음 화면을 맡을 새 실행을 준비한다. `ForeignFlow`가 내는 실패 가운데 취소가 아닌 것은 ApplicationFlow로 올라가 앱을 끝낸다([COMP-15]).

ApplicationFlow는 컨테이너가 처음 그려지기 전에 시작한다. 그래서 초기 route의 화면도 첫 렌더에서 `useFlow`를 부를 수 있다. 앱이 끝난 뒤처럼 ApplicationFlow가 실행 중이지 않을 때 화면에서 `useFlow`를 부르면 오류가 난다. 재실행([COMP-10]) 뒤에는 초기 상태의 route가 새 route로 다시 만들어져 새 `ForeignFlow` 실행에 속한다.

초기 route는 Flow가 열지 않았으므로 `ForeignFlow`에 속한다. 같은 이름으로 다시 `navigate`해도 새 route가 생기지 않는다. react-navigation 7의 `navigate`는 그 화면에 이미 포커스가 있으면 지금 화면에 머문다. 그래서 Flow가 여는 화면은 초기 route로 두지 않는다. [1단계](#1-화면을-등록한다)처럼 시작 화면을 초기 route로 두고, 첫 Flow가 `reset`으로 그 자리를 대신한다.

route는 상태에 남아 있는 동안 자기 Flow 실행을 활성으로 유지한다([ACT-6]). 컨테이너가 준비되기 전에 Flow가 `navigation`으로 이동하면, 그 이동은 준비될 때까지 미뤄진다. 그동안에도 그 Flow는 끝나지 않는다. 미뤄진 이동이 준비 뒤에 오류를 던지면, 준비 뒤에 이동했을 때와 같이 그 Flow가 장애를 내고 `onError`가 그 오류를 받는다([FLOW-20]). 나머지 미뤄진 이동은 그대로 실행된다.

### Flow가 직접 열지 않은 화면

| 상황 | 화면의 소속과 처리 |
| --- | --- |
| `ForeignFlow`에 속한 초기 화면이나 기존 화면에서 새 기능을 호출함 | `useFlow(Target)`으로 준비해 `start`한다. 시작할 때 취소와 실패 처리기를 등록한다. |
| Flow 화면에서 라우터로 일반 화면을 직접 엶 | 같은 내비게이터의 앞 route나 상위 route의 소속을 따른다. 항상 `ForeignFlow`에 속하는 것은 아니다. |
| 외부 URL이 Flow 내부 화면을 가리킴 | [딥링크](#딥링크)의 `onLink`에서 계약에 필요한 입력을 확인하고 Flow를 처음부터 호출한다. |
| 내부 화면을 직접 열거나 복원해 소속이 맞지 않음 | 라이브러리가 `flow` prop을 전달하기 전에 `FlowContractError`를 던진다. 복원 대상에서 해당 화면을 제외하고 필요한 입력으로 Flow를 새로 호출한다. |

소속을 이어받지 못한 기존 화면들은 하나의 `ForeignFlow` 실행을 공유한다. 호출한 Flow에서 받은 실패를 처리하지 않으면 `ForeignFlow`가 실패하고 그 실행에 속한 화면 전체가 해제된다. 취소는 ApplicationFlow가 처리한다. 다른 실패가 ApplicationFlow까지 올라가면 앱이 종료된다([COMP-15]). [기존 앱 예시](#기존-앱에-들여오기)는 호출 지점에서 실패를 처리해 주문 화면을 유지한다.

### navigation과 useNavigation

| | `navigation` (Flow 진입점 안) | `useNavigation()` (화면 안) |
| --- | --- | --- |
| 쓰는 때 | Flow가 자기 화면을 열 때. 다음에 무엇을 보여 줄지 Flow가 정한다. | 같은 실행의 화면을 현재 route 위에 쌓거나 `setOptions`로 헤더를 바꿀 때. |
| 새 route의 소속 | 그 Flow | 바로 앞 route, 상위 route, `ForeignFlow` 순으로 소속을 찾는다. |
| Flow가 끝난 뒤 | route를 바꾸는 메서드(`navigate`, `push`, `replace`, `navigateDeprecated`, `preload`, `setParams`, `replaceParams`, `goBack`, `reset`, `dispatch`, `resetRoot`)를 부르면 `ReleasedError`가 난다. | react-navigation 그대로 동작한다. |

화면의 `flow` prop에는 `navigation`이 없다. 화면은 `useNavigation()`을 쓰고, 다른 Flow는 `useFlow`로 호출한다.

다른 Flow가 맡은 화면을 화면에서 route 이름으로 직접 열지 않는다. 경로와 params가 타입 검사에 통과해도 새 route가 대상 Flow의 실행에 속한다는 보장은 없다. 실행이 맞지 않으면 라이브러리가 `flow` prop을 전달하기 전에 소속 오류를 낸다. 다른 기능으로 가야 할 때는 화면이 `useFlow`로 그 Flow를 호출한다.

화면의 `useNavigation()`으로 `replace`나 `reset`을 호출하면 현재 route가 사라져 새 route가 다른 소속을 이어받을 수 있다. 소속을 유지하며 화면을 교체할 때는 Flow의 `navigation.replace`나 `navigation.reset`을 쓴다.

`navigate`가 기존 route를 재사용하면 params가 바뀌어도 소속은 유지된다. 같은 결제 화면을 주문마다 따로 쌓을 때는 [결제 예시](#61-생체-인증)처럼 `navigation.push("PaymentConfirm", { orderId })`를 사용한다. 스택의 `getId`가 같은 값을 반환하면 기존 route를 재사용할 수 있으므로 독립된 실행에 맞게 ID를 정한다. 이 패키지는 라우터의 이동 방식을 바꾸지 않는다.

### 뒤로 가기와 취소

ApplicationFlow를 제외한 Flow 실행은 아래 셋 중 어느 것도 남지 않으면 끝난다([FLOW-10]).

- 실행 중인 진입점이나 결과 처리기. 반환한 Promise가 끝날 때까지 포함한다.
- 내비게이션 상태에 남은 자기 route.
- 아직 끝나지 않은, 자기가 호출한 Flow.

사용자가 route를 없애는 수단은 모두 같은 결과를 낸다. 헤더의 뒤로 가기 버튼, iOS의 스와이프, 시트 끌어내리기, Android의 뒤로 가기가 모두 그렇다(react-navigation 문서에 따르면 Android의 뒤로 가기는 `goBack()`을 부른다). route가 상태에서 빠졌을 때 위의 셋 중 남은 것이 없으면 그 Flow가 끝난다. 끝나는 Flow가 결과를 한 번도 낸 적이 없으면 취소(`Failure.Cancelled`)를 낸 것으로 보고, 호출한 Flow의 `onFailed`로 전달한다([FLOW-8], [FLOW-14]).

### 화면을 닫을 때 남는 작업

화면에서 버튼을 눌러 책갈피를 저장하고 곧바로 뒤로 간다고 하자. 저장 요청은 계속될 수 있지만, 그 요청이 화면을 소유한 Flow의 수명을 연장하지는 않는다. 다른 route나 자식 호출, 진행 중인 진입점·결과 처리기가 없으면 실행은 그때 끝난다. 종료된 실행에 뒤늦게 전달한 `complete`와 `fail`은 무시된다.

화면 조회는 [React Effect](https://react.dev/reference/react/useEffect)의 정리 함수나 [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation)의 구독 정책을 그대로 따른다. Flow가 route를 제거해 컴포넌트가 언마운트되면 React가 정리 함수를 실행한다. [다른 화면으로 이동](https://reactnavigation.org/docs/navigation-lifecycle/)해도 기존 화면이 스택에 남을 수 있다. Flow는 포커스를 잃었다는 이유로 요청을 중단하거나 공유 캐시를 비우지 않는다. 실제 통신 중단 여부는 기존 클라이언트의 취소 처리에 달려 있다.

[게시글 업로드](#64-게시글-업로드)처럼 독립적으로 호출할 기능은 자체 Flow로 정의할 수 있다. [결제](#61-생체-인증)의 `onCompleted`는 화면에 선언되어 있어도 호출한 실행의 처리기다. 화면의 언마운트만으로 이미 시작한 자식 호출이나 결과 처리가 해제되지는 않는다.

- 화면이 여럿인 Flow에서 하나를 떠나도, 다른 route가 남아 있으면 Flow는 계속된다.
- 이미 완료를 낸 Flow는 마지막 화면을 떠나도 자동 취소되지 않는다. 남은 작업이나 자식 호출이 없으면 그때 종료된다.
- 실패 처리기는 실패한 Flow의 route가 지워진 뒤에 실행된다([FLOW-13]). `complete`에 `release: true`를 주면 완료 처리기를 먼저 호출한 뒤 route를 지운다([ACT-9]). 비동기 처리기가 끝날 때까지 기다리지 않는다. 호출 핸들의 `release()`는 대상 실행과 후속 실행의 route를 지운다([ACT-10]).

### 표시 방식과 제스처 옵션

표시 방식과 제스처는 react-navigation의 화면 옵션으로 정한다. 이 패키지가 따로 정하는 것은 없다. 아래는 [native stack 문서](https://reactnavigation.org/docs/native-stack-navigator/)의 옵션 중 취소와 관계있는 것이다.

- `presentation`은 표시 방식이다. `card`, `modal`, `transparentModal`, `containedModal`, `containedTransparentModal`, `fullScreenModal`, `formSheet` 중에서 고른다. 문서에 따르면 `fullScreenModal`은 제스처로 닫을 수 없다.
- `gestureEnabled: false`는 제스처로 닫는 것을 막는다. 문서에 따르면 iOS에서만 지원한다.
- `headerBackVisible: false`나 `headerShown: false`는 헤더의 뒤로 가기 버튼을 감춘다.
- Android의 뒤로 가기는 화면에서 `BackHandler`의 `hardwareBackPress`를 받아 `true`를 반환하면 막을 수 있다([react-navigation 문서](https://reactnavigation.org/docs/custom-android-back-button-handling/)).

React Navigation의 `usePreventRemove`를 그대로 사용한다. Feature에 등록한 화면에서 뒤로 가기나 앱의 `reset`으로 이탈할 때 확인하고 동의하면 원래 action을 보낸다.

```tsx
import { useNavigation, usePreventRemove } from "@react-navigation/native";

// Inside the editor
const navigation = useNavigation();
usePreventRemove(dirty, ({ data }) => {
  confirmDiscard(() => navigation.dispatch(data.action));
});
```

완료와 함께 요청한 해제, 실패, 호출 해제, 재실행으로 패키지가 직접 제거하는 화면은 확인을 기다리지 않는다. 앱에서 `RESET` 여부를 직접 검사할 필요가 없다. [샘플 편집기](../../examples/journal/src/features/JournalFeature/components/Editor/hooks/useJournalDraft/useJournalDraft.ts)는 초안을 저장할지 버릴지 결정한다.

다른 이탈 방지 코드가 강제 해제를 막으면 남길 route로 컨테이너를 다시 마운트하고 준비될 때까지 다음 이동을 보류한다. 기존 컨테이너는 처리기 호출 전에 연결을 끊는다. 다시 마운트되기 전까지 `isReady()`는 `false`이고 `getRootState()`와 `getCurrentRoute()`는 `undefined`를 반환한다. 다른 화면의 컴포넌트 지역 상태도 초기화될 수 있으므로 보존할 내용은 별도로 저장한다.

### 타입 등록

라이브러리가 Flow별 `ScreenList`를 평탄화해 [React Navigation](https://reactnavigation.org/docs/typescript/)의 전역 타입 `ReactNavigation.RootParamList`를 확장한다. [1단계](#1-화면을-등록한다)에서 앱이 등록한 `RootNavigator`는 실제 내비게이터의 종류, 화면 옵션과 일반 화면의 타입을 제공한다. 라이브러리가 내보내는 `RootStackParamList`는 두 선언을 합친 경로와 params를 담는다.

- `FeatureList`만 앱에서 한 번 확장한다. 새 Feature와 Flow는 각 배럴에서 내보낸다.
- 일반 화면은 React Navigation의 일반 Props를 쓴다. 입력이 없으면 인자 없이 선언할 수 있다.
- 입력이 있는 화면은 `ScreenParams`에 `Note: NoteScreenParams`처럼 선언한다. 생략 가능한 입력은 `Note: NoteScreenParams | undefined`로 선언한다. 입력이 없는 화면은 배럴에서 내보내면 `undefined`로 추론된다.
- `ScreenList["HomeFlow"]`는 HomeFlow가 내보낸 화면의 파라미터 목록이다. 화면 자체의 입력 정의에서 루트 경로 타입을 다시 참조하면 순환한다.
- `createFlow<{ input: Input; completed: Result }>()(options, entry)`에서 첫 괄호는 입출력 타입을 고정하고 두 번째 괄호에서 화면·상태·실패·후속 Flow를 추론한다. 입력이나 완료 값이 없으면 그 필드를 생략한다. 둘 다 없으면 `createFlow(options, entry)`로 충분하다. 실행 컨텍스트를 별도 함수에서 받으려면 `FlowContextOf<typeof SomeFlow>`를 쓴다.

[홈 화면](#3-화면에서-flow를-호출한다)처럼 `const navigation = useNavigation();`으로 가져온 뒤 `navigation.push("Note", { text: "Hello" })`를 호출한다. `text`를 생략하거나 숫자를 넘기면 타입 오류가 난다. `navigate`와 `replace`도 같은 검사를 받는다. 자동완성에는 루트의 모든 경로가 나온다. 다른 Flow의 화면으로 이동할 때는 그 Flow를 호출한다.

라이브러리는 `RootNavigator`가 스택일 때만 `useNavigation()`의 기본 반환 타입에 스택 메서드를 제공한다. 이 타입은 루트 스택 안의 화면을 기준으로 한다. 중첩 내비게이터의 고유 메서드가 필요하거나 `ScreenList["HomeFlow"]`로 경로를 좁히려면 해당 화면에서 `useNavigation<T>()`로 구체적인 타입을 지정할 수 있다. 타입 선언은 런타임에 메서드를 추가하거나 화면의 소속을 바꾸지 않는다.

### 딥링크

화면 자체에 진입해도 되는지 먼저 정한다. 기존 공지 화면은 URL로 바로 열 수 있지만, 게시글을 불러오는 Flow의 내부 화면은 게시글 ID만 받아도 상태가 준비되어 있지 않다. 이런 화면의 예전 주소도 해당 Flow의 진입점으로 보낸다([COMP-16]).

| 들어온 주소 | 이 예제의 처리 |
| --- | --- |
| `/notice` | 일반 화면이다. 라우터가 등록한 경로대로 연다. |
| `/posts/42`, `/flows/posts/42` | 둘 다 `PostViewFlow`를 `{ postId: "42" }`로 호출한다. Flow가 필요한 조회와 화면 전환을 맡는다. |
| `/posts`, `/flows/posts/` | 필수 입력이 없으므로 내부 화면을 열지 않는다. |
| 그 밖의 주소 | 앱이 예약한 경로 밖이면 라우터에 넘긴다. |

`onLink(url, application)`는 네이티브 URL을 라우터가 화면으로 바꾸기 전에 호출된다. `application`은 현재 ApplicationFlow 실행의 컨텍스트(`FlowContextOf<typeof ApplicationFlow>`)이며, `prepare`, `state`, `navigation` 등을 쓸 수 있다. 동기적으로 `true`를 반환하면 이 URL의 처리가 끝나고, `false`를 반환하면 라우터의 `linking`이 처리한다. 앱이 직접 도메인과 경로, 필수 입력을 확인한다. `prefixes`는 라우터에 넘긴 URL에 적용된다. `linking`을 생략하면 `false`를 반환해도 화면이 열리지 않는다. `onLink`가 예외를 던지면 `onError`가 ApplicationFlow 이름으로 오류를 받고 해당 URL의 처리가 끝난다.

아래 예시에서는 `NoticeScreen.linking = "notice"`로 공지 화면의 주소만 지정한다. 게시글 주소는 `onLink`가 처리한다. 앱 시작 시 무조건 홈으로 `reset`하면 라우터가 연 공지 화면도 사라질 수 있으므로 초기 경로를 유지할지 먼저 정한다.

```tsx
// src/apps/App/App.tsx
import { createFlowNavigation, Failure } from "@taeyoon0137/flow-react-navigation";

import { ApplicationFlow } from "@/features/ApplicationFeature";
import { PostFeature } from "@/features/PostFeature";
import { AppStack } from "../AppStack";

const Navigation = createFlowNavigation(AppStack);

// Only ordinary screens declare a linking path, e.g. NoticeScreen.linking = "notice".
const linking = { enabled: true, prefixes: ["https://example.com"] };

const App = () => {
  return (
    <Navigation
      application={ApplicationFlow}
      linking={linking}
      onLink={(raw, application) => {
        let url: URL;
        try {
          url = new URL(raw);
        } catch {
          return true;
        }
        if (url.origin !== "https://example.com") return false;

        // Accept the old screen URL and the current Flow URL at the same entry point.
        const postId = url.pathname.match(/^\/(?:flows\/)?posts\/([A-Za-z0-9_-]+)\/?$/)?.[1];
        if (postId) {
          application.prepare(PostFeature.PostViewFlow).start({ postId }, {
            onFailed: { Cancelled: Failure.Cancelled.ignore },
          });
          return true;
        }

        // Never let an incomplete post link open a screen without its Flow.
        return /^\/(?:flows|posts)(?:\/|$)/.test(url.pathname);
      }}
    />
  );
};

export default App;
```

- 예제의 정적 구성에서는 `Notice` 같은 일반 화면에만 `NoticeScreen.linking = "notice"`를 지정한다. 동적 구성은 `linking.config.screens`에 일반 화면만 등록한다. 모든 화면에 경로를 만드는 `enabled: "auto"`는 내부 화면도 노출할 수 있다. 라우터가 처리할 화면이 없으면 `linking`을 생략하고 `onLink`만 넘긴다.
- 앱을 연 주소는 컨테이너당 한 번 읽는다. 실행 중에 받은 주소도 같은 처리기를 거친다. 시작 주소를 읽는 동안 새 주소를 앱이나 라우터가 받으면 뒤늦게 도착한 시작 주소는 무시한다. 처음 받은 주소로 Flow를 시작해도 컨테이너 준비 전 화면 이동은 준비될 때까지 미뤄진다. 비동기 초기화가 있다면 호출 시점은 ApplicationFlow가 결정한다. [샘플 앱](../../examples/journal/src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts)은 실행마다 만드는 `state`에 초기화 도중 받은 마지막 ID를 보관하고, 목록이 준비됐다는 완료를 받은 뒤 열람을 시작한다.
- `linking.getInitialURL`과 `linking.subscribe`를 지정하면 해당 입력원을 쓴다. 기본값은 React Native의 [Linking](https://reactnative.dev/docs/linking)이다. `linking.filter`가 제외한 URL은 어느 쪽도 처리하지 않는다. 같은 URL을 ApplicationFlow에서 다시 구독하지 않는다.
- `onLink`를 생략하면 `linking`을 그대로 전달한다. `linking.enabled: false`는 양쪽 URL 처리를 끈다. 이 예시는 네이티브 URL 진입을 다룬다. 앱 내부의 `navigate`, `Link`, 저장한 내비게이션 상태 복원은 URL 처리기를 거치지 않는다. Flow 전용 화면은 직접 열지 말고 해당 Flow를 호출한다.
- 사용자가 열람 화면에서 나갈 때 ApplicationFlow가 취소를 처리해야 한다([COMP-15]). 그 밖의 실패는 서비스에 맞는 처리기를 등록한다. 앱을 URL로 여는 방법은 [네이티브 딥링크 설정](https://reactnavigation.org/docs/deep-linking/)을 참고한다.

### 중첩 내비게이터

탭이나 드로어 같은 중첩 내비게이터도 쓸 수 있다. 소속은 [화면이 속하는 Flow](#화면이-속하는-flow)의 규칙을 따른다.

- Flow가 `navigation.navigate("Main", { screen: "Feed" })`처럼 중첩 내비게이터를 담은 route를 열면, 그 route는 그 Flow에 속한다. 그 안의 첫 route도 앞 route가 없으므로 같은 Flow에 속한다.
- 탭 내비게이터의 탭 route들은 서로 앞뒤로 이어지므로, 모두 탭 내비게이터를 담은 route의 Flow에 속한다. 탭을 오가도 소속은 바뀌지 않는다.
- 중첩 내비게이터 안의 화면을 다른 Flow가 열어야 한다면, 그 Flow가 `navigation`으로 열게 한다. 화면에서 직접 열면 2번 규칙에 따라 앞 route의 Flow에 속한다.
- 상위 실행을 해제해도 다른 실행이 소유한 하위 화면은 유지한다. `ForeignFlow`가 그 화면을 담은 내비게이터를 맡고, 마지막 하위 화면까지 해제되면 내비게이터도 제거한다.
- 해제된 Flow 실행의 route를 지운 뒤 비어 버린 중첩 내비게이터는 상태를 잃는다. 그러면 react-navigation이 그 내비게이터를 초기 route부터 다시 만든다.
- Flow가 탭 내비게이터에 이미 있는 탭으로 `navigate`하면, 그 탭으로 포커스만 옮겨지고 새 route는 생기지 않는다. 그 탭 route는 원래 소속을 유지하고, 그 Flow는 화면 없이 곧바로 취소로 끝난다. 탭 화면을 Flow가 맡게 하려면 그 Flow가 `navigation.navigate("Main", { screen: "Profile" })`처럼 탭 내비게이터를 담은 route를 새로 연다.
- 루트가 중첩 화면을 아직 알지 못하는 첫 렌더에서는 `useFlow`가 상위 내비게이터를 따라 소속을 찾는다. 화면과 상위 route 모두에서 소속을 찾지 못하면 `FlowContractError`가 발생한다.

## 기존 앱에 들여오기

이미 react-navigation을 쓰는 앱은 한 번에 옮기지 않아도 된다. 루트 내비게이션을 Flow에 연결한 뒤 기능을 하나씩 Flow로 옮긴다. 아래 예시는 주문 화면이 있는 앱에서 결제부터 Flow로 옮기는 경우다. `AppStackParamList`는 기존 주문 경로의 타입이다. 정적 구성에서는 `StaticScreenProps`에 이 타입에서 꺼낸 화면 입력을 넘긴다. `navigation`이 필요하면 `useNavigation()`을 쓴다.

1. **기존 화면을 유지한다.** 아래 정적 구성은 `Orders`와 `OrderDetail`을 그대로 둔다. [1단계](#1-화면을-등록한다)처럼 `RootNavigator`를 등록하고 [6단계](#6-루트-내비게이션을-flow에-연결한다)처럼 `createFlowNavigation(AppStack)`에 연결한다. ApplicationFlow가 화면을 열지 않으므로 초기 주문 화면은 `ForeignFlow`에 속한다.
2. **기능 하나를 Flow로 옮긴다.** [결제 예시](#61-생체-인증)의 `PaymentFlow`와 화면을 `PaymentFeature`에 두고 `features/index.ts`에서 이 Feature를 내보낸다. `createFeature`가 만든 그룹이 결제 화면을 등록하고 실행을 전달한다.
3. **기존 화면에서 Flow를 호출한다.** 기존 결제 버튼은 `useFlow(PaymentFeature.PaymentFlow)`로 준비한 호출의 `start`로 `PaymentFlow`를 시작한다.
4. **반복한다.** 기능을 옮길 때마다 기존 화면이 줄어든다. 마지막에는 ApplicationFlow가 첫 Flow를 호출하게 바꾼다.

```ts
// src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts
import { createFlow } from "@taeyoon0137/flow-react-navigation";

// The order screens start under ForeignFlow.
const ApplicationFlow = createFlow(() => {});

export default ApplicationFlow;
```

```ts
// src/legacy/OrderDetailScreen.type.ts
import type { StaticScreenProps } from "@react-navigation/native";
import type { AppStackParamList } from "@/apps/AppStack";

export type OrderDetailScreenProps = StaticScreenProps<AppStackParamList["OrderDetail"]>;
```

```tsx
// src/legacy/OrderDetailScreen.tsx
import { Button } from "react-native";

import { useFlow } from "@taeyoon0137/flow-react-navigation";

import { PaymentFeature } from "@/features/PaymentFeature";

import type { OrderDetailScreenProps } from "./OrderDetailScreen.type";

const OrderDetailScreen = ({ route }: OrderDetailScreenProps) => {
  // This route inherits the owner of the initial Orders screen.
  const paymentFlow = useFlow(PaymentFeature.PaymentFlow, {
    onFailed: { Failure: () => {} }, // back on the order screen either way
  });
  const pay = () => paymentFlow.start({ orderId: route.params.orderId });
  return <Button title="Pay" onPress={pay} />;
};

export default OrderDetailScreen;
```

```ts
// src/apps/AppStack/AppStack.ts
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import * as features from "@/features";
import { OrderDetailScreen, OrdersScreen } from "@/legacy";

const AppStack = createNativeStackNavigator({
  initialRouteName: "Orders",
  screens: {
    Orders: OrdersScreen,
    OrderDetail: OrderDetailScreen,
  },
  groups: features,
});

export default AppStack;
```

동적 구성을 유지하는 앱은 [6단계](#6-루트-내비게이션을-flow에-연결한다)처럼 기존 `NavigationContainer`를 연결한다. 기존 주문 경로에 새 Feature의 경로를 더한다. `RootNavigator`에는 이 스택의 타입을 등록한다.

```ts
// src/apps/AppStack/AppStack.type.ts (alongside AppStackParamList)
import type { StaticParamList } from "@react-navigation/native";
import type * as features from "@/features";

export type FeatureRoutes = StaticParamList<{ config: { groups: typeof features } }>;

type Features = typeof features;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface FeatureList extends Features {}
}
```

```ts
// src/apps/AppStack/AppStack.ts (dynamic configuration)
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import type { AppStackParamList, FeatureRoutes } from "./AppStack.type";

const AppStack = createNativeStackNavigator<AppStackParamList & FeatureRoutes>();

export default AppStack;
```

동적 구성에서는 JSX에서 각 `Stack.Screen`을 직접 등록한다. 예를 들어 `PaymentConfirm`의 `component`에는 `PaymentFeature.screens.PaymentConfirm.screen`을 넘긴다. 원본 컴포넌트를 직접 넘기면 소속 확인과 `flow` 주입을 건너뛴다. 화면별 옵션도 그룹의 해당 항목에서 가져온다.

옮기는 동안 지킬 것이 있다.

- 기존 화면에서 호출한 Flow의 실패는 반드시 처리기로 받는다. 받지 않은 실패는 `ForeignFlow`의 실패가 되어, `ForeignFlow`에 속한 기존 화면이 모두 지워진다. 취소는 ApplicationFlow가 처리한다. 이때 남은 화면이 없으면 내비게이션이 처음 상태로 돌아간다. 그 밖의 실패는 ApplicationFlow까지 올라가 앱이 끝난다.
- 기존 화면에서 Flow의 화면을 route 이름으로 직접 열지 않는다. 그렇게 연 화면은 결제 실행의 소속을 얻을 수 없으므로, 화면의 소속을 검사할 때 오류가 난다.
- 기존 `linking` 경로가 Flow로 옮긴 화면을 가리키면 그 경로를 지우고, 그 URL은 [딥링크](#딥링크)처럼 Flow를 여는 길로 받는다.

## 권장 폴더 구성

[샘플 앱](../../examples/journal/README.md)은 Feature마다 필요한 Flow와 화면 등록 정보, 내부 컴포넌트를 한곳에 둔다. 아래 트리에서는 중간 배럴과 일부 하위 파일을 생략했다.

```text
src/
├── index.ts
├── apps/
│   ├── App/
│   │   ├── App.tsx
│   │   └── index.ts
│   ├── AppStack/
│   │   ├── AppStack.ts
│   │   ├── AppStack.type.ts
│   │   └── index.ts
│   └── AppContainer/
│       ├── AppContainer.tsx
│       └── index.ts
├── components/
│   └── EmptyState/
├── utils/
└── features/
    ├── ApplicationFeature/
    │   ├── ApplicationFeature.ts
    │   ├── ApplicationFeature.type.ts
    │   ├── utils/
    │   │   ├── handleLink.ts
    │   │   └── openEntry.ts
    │   ├── flows/ApplicationFlow/
    │   │   ├── ApplicationFlow.ts
    │   │   ├── ApplicationFlow.type.ts
    │   │   ├── utils/
    │   │   └── screens/RecoveryScreen/
    │   └── screens/LaunchScreen/
    └── JournalFeature/
        ├── JournalFeature.ts
        ├── JournalFeature.type.ts
        ├── index.ts
        ├── components/
        │   ├── Editor/
        │   │   └── hooks/useJournalDraft/
        │   └── HeaderButton/
        ├── hooks/
        ├── stores/
        ├── utils/
        └── flows/
            ├── JournalFlow/
            │   └── screens/JournalScreen/
            │       └── components/EntryRow/
            ├── ComposeFlow/
            │   ├── ComposeFlow.ts
            │   ├── index.ts
            │   └── screens/
            │       └── ComposeScreen/
            │           ├── ComposeScreen.tsx
            │           ├── ComposeScreen.type.ts
            │           └── index.ts
            ├── EditFlow/
            │   └── screens/EditScreen/
            └── ReadFlow/
                └── screens/EntryScreen/
                    └── utils/
```

- `src/index.ts`가 앱의 유일한 진입점이다. `AppContainer`는 기기 환경과 Provider 등 기본 설정을 맡고, `App`은 ApplicationFlow와 링크 처리기를 내비게이터에 연결한다. `AppStack`은 각 Feature의 화면을 조합하고 스택의 공통 옵션을 지정한다. `AppStack.type.ts`에서 이 내비게이터를 `RootNavigator`에 등록한다.
- `features/` 아래에 Feature별 폴더를 두고 그 안의 `flows/`에 Flow별 폴더를 둔다. 각 Flow의 `screens/`에는 그 Flow가 여는 화면을 둔다.
- 한 화면에서만 쓰는 `EntryRow`는 `JournalScreen/components/`에 둔다. 여러 화면이 함께 쓰면 Flow로, 여러 Flow가 함께 쓰면 Feature로, 여러 Feature가 함께 쓰면 `src/`로 옮긴다. 훅과 유틸리티도 같은 기준을 따른다. 작성과 수정이 함께 쓰는 `Editor`는 `JournalFeature/components/`에 두고, 편집기만 사용하는 `useJournalDraft`는 `Editor/hooks/`에 둔다.
- 각 화면 폴더에는 컴포넌트, `이름.type.ts`, `index.ts`를 둔다. 타입 파일에는 Props와 필요한 입력 타입을 쓴다. 루트의 모듈 확장 위에는 `// Module augmentation`을 쓴다.
- Flow는 `const 이름 = createFlow(...)`로 선언하고 구현 파일 맨 아래에서 `export default 이름;`으로 내보낸다. 컴포넌트는 `const` 화살표 함수로 작성한다. 단위의 타입은 같은 폴더의 `이름.type.ts`에 두고, 주 타입과 각 프로퍼티의 역할을 먼저 설명한다.
- 구현 파일의 `export default`는 바로 옆 `index.ts`에서 이름을 붙인다. 상위 배럴은 공개할 모듈을 `export *`로 모은다. 이미 연결한 모듈에 이름 있는 내보내기를 추가할 때 상위 배럴을 고칠 필요가 없다.
- 여러 Flow의 계약이 공유하는 타입은 Feature의 타입 파일에 둔다. 예를 들어 `ComposeFlow`의 완료 값이자 `EditFlow`의 입력인 `Entry`는 `JournalFeature.type.ts`에서 정의한다. 외부에서는 `import { JournalFeature, type Entry } from "@/features/JournalFeature"` 한 줄로 기능과 타입을 가져온다. 저장 형식과 실행 중 상태는 해당 단위 안에 둔다.
- 각 Feature의 공개 배럴은 Flow와 공개 타입을 내보낸다. 루트의 `features/index.ts`는 `groups`에 넣을 Feature만 내보낸다. 다른 Feature에서 호출할 때는 대상 Feature의 배럴을 직접 사용한다. 전체 배럴을 거치면 호출하는 Feature까지 다시 불러오게 된다.

```ts
// features/JournalFeature/flows/ComposeFlow/index.ts
export { default as ComposeFlow } from "./ComposeFlow";

// features/JournalFeature/flows/index.ts
export * from "./ComposeFlow";
export * from "./EditFlow";
export * from "./JournalFlow";
export * from "./ReadFlow";

// features/JournalFeature/index.ts
export * from "./flows";
export { default as JournalFeature } from "./JournalFeature";
export * from "./JournalFeature.type";

// features/JournalFeature/JournalFeature.ts
import { createFeature } from "@taeyoon0137/flow-react-navigation";

import * as flows from "./flows";

const JournalFeature = createFeature({ flows });

export default JournalFeature;
```

## 예시

[개념서 6장](../../docs/ko/06-example.md)의 세 사례를 이 패키지로 옮긴 코드다. import 문, 화면 컴포넌트의 세부, 통신 함수는 생략했다. 실패 클래스는 [실패 코드를 공유한다](#실패-코드를-공유한다)처럼 정의되어 있다고 본다. 앱의 Feature 배럴은 `FeatureList`에 연결하고 각 Flow의 화면은 `screens`에서 내보낸다.

### 6.1 생체 인증

```tsx
// src/features/AuthenticateFeature/flows/FingerprintScanFlow/FingerprintScanFlow.ts
/**
 * ### FingerprintScanFlow
 *
 * Authenticates the user with a fingerprint.
 *
 * @remarks
 * Invoke directly when a fingerprint is required. To let the device choose
 * an available method, use BiometricAuthenticateFlow.
 *
 * @see {@link BiometricAuthenticateFlow}
 */
const FingerprintScanFlow = createFlow<{ input: { reason: string }; completed: Credential }>()(
  { screens, failures: { NotEnrolled, LockedOut } },
  ({ navigation, input }) => {
    navigation.navigate("FingerprintScan", { reason: input.reason });
  },
);

export default FingerprintScanFlow;

// src/features/AuthenticateFeature/flows/FingerprintScanFlow/screens/FingerprintScanScreen/FingerprintScanScreen.type.ts
export type FingerprintScanScreenProps = FlowScreenProps<"FingerprintScanFlow", "FingerprintScan">;

export type FingerprintScanScreenParams = { reason: string };

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface ScreenParams {
    FingerprintScan: FingerprintScanScreenParams;
  }
}

// src/features/AuthenticateFeature/flows/FingerprintScanFlow/screens/FingerprintScanScreen/FingerprintScanScreen.tsx

const FingerprintScanScreen = ({ flow: fingerprintScanFlow, route }: FingerprintScanScreenProps) => {
  return (
    <Scanner
      reason={route.params.reason}
      onScanned={(credential) => fingerprintScanFlow.complete.release(credential)}
      onLockedOut={() => fingerprintScanFlow.fail.LockedOut({ retryAfterSeconds: 30 })}
    />
  );
};

export default FingerprintScanScreen;

// src/features/AuthenticateFeature/flows/BiometricAuthenticateFlow/BiometricAuthenticateFlow.ts
const scanFlows = { face: FacialScanFlow, fingerprint: FingerprintScanFlow, iris: IrisScanFlow };

/**
 * ### BiometricAuthenticateFlow
 *
 * Selects an available authentication method and runs its scanner.
 *
 * @remarks
 * Invoke when any supported biometric method satisfies the request.
 *
 * @see {@link FingerprintScanFlow} for fingerprint authentication.
 */
const BiometricAuthenticateFlow = createFlow<{ input: { reason: string }; completed: Credential }>()(
  { failures: { Unavailable } },
  async ({ input, prepare, complete, fail }) => {
    const method = await detectBiometricMethod();
    if (method === null) return fail.Unavailable();
    // No onFailed: NotEnrolled, LockedOut, and Cancellation bubble to the caller.
    prepare(scanFlows[method], { onCompleted: complete }).start({ reason: input.reason });
  },
);

export default BiometricAuthenticateFlow;

// src/features/AuthenticateFeature/index.ts
export { default as AuthenticateFeature } from "./AuthenticateFeature";
export type * from "./AuthenticateFeature.type";
export * from "./flows";

// src/features/AuthenticateFeature/AuthenticateFeature.ts
import * as flows from "./flows";

const AuthenticateFeature = createFeature({ flows });

export default AuthenticateFeature;

// src/features/PaymentFeature/flows/PaymentFlow/PaymentFlow.ts
const PaymentFlow = createFlow<{ input: { orderId: string }; completed: { receiptId: string } }>()(
  {
    screens,
    state: () => {
      let started = false;
      return {
        busy: false,
        beginPayment: () => {
          if (started) return false;
          started = true;
          return true;
        },
      };
    },
  },
  ({ navigation, input }) => {
    navigation.push("PaymentConfirm", { orderId: input.orderId });
  },
);

export default PaymentFlow;

// src/features/PaymentFeature/flows/PaymentFlow/screens/PaymentConfirmScreen/PaymentConfirmScreen.type.ts
export type PaymentConfirmScreenProps = FlowScreenProps<"PaymentFlow", "PaymentConfirm">;

export type PaymentConfirmScreenParams = { orderId: string };

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface ScreenParams {
    PaymentConfirm: PaymentConfirmScreenParams;
  }
}

// src/features/PaymentFeature/flows/PaymentFlow/screens/PaymentConfirmScreen/PaymentConfirmScreen.tsx
const PaymentConfirmScreen = ({ flow: paymentFlow, route }: PaymentConfirmScreenProps) => {
  const navigation = useNavigation();

  // Only the first credential starts payment for this execution.
  const payWith = async (credential: Credential) => {
    if (!paymentFlow.state.beginPayment()) return;
    paymentFlow.setState((state) => ({ ...state, busy: true }));
    const receiptId = await requestPayment(route.params.orderId, credential);
    navigation.navigate("PaymentDone", { receiptId });
    paymentFlow.complete({ receiptId });
  };

  const reason = "Approve payment";
  const passwordAuthenticateFlow = useFlow(AuthenticateFeature.PasswordAuthenticateFlow, {
    onCompleted: payWith,
    onFailed: { Cancelled: Failure.Cancelled.ignore },
  });
  const biometricAuthenticateFlow = useFlow(AuthenticateFeature.BiometricAuthenticateFlow, {
    onCompleted: payWith,
    onFailed: { Cancelled: Failure.Cancelled.ignore },
  });

  const pay = () => biometricAuthenticateFlow.start({ reason }, {
    onFailed: {
      ...LockedOut.handle(() => passwordAuthenticateFlow.start({ reason })),
    },
  });

  return <Button title="Pay" disabled={paymentFlow.state.busy} onPress={pay} />;
};

export default PaymentConfirmScreen;
```

- `BiometricAuthenticateFlow`는 `onFailed`를 등록하지 않는다. 그래서 `NotEnrolled`, `LockedOut`, 취소가 그대로 호출한 쪽에 올라온다([COMP-14]).
- 지문 인식 시트를 내리면 `FingerprintScanFlow`가 취소로 끝난다. 이 취소는 `BiometricAuthenticateFlow`를 거쳐 `PaymentFlow`의 취소 처리기에 이르고, 사용자는 결제 확인 화면에 머문다.
- 이 결제 예시는 인증 수단의 선택까지 `BiometricAuthenticateFlow`에 맡긴다. 지문 인증이 필요한 호출자는 다른 Feature에서도 `FingerprintScanFlow`를 직접 호출할 수 있다.
- 결제 요청은 화면이 연 `start`의 결과 처리기에서 진행하므로, 처리기를 등록한 `PaymentFlow` 실행이 반환한 Promise가 끝날 때까지 붙잡힌다.

### 6.3 애플리케이션의 시작

```tsx
// src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts
const ApplicationFlow = createFlow(({ prepare, restart }) => {
  prepare(ApplicationInitFlow, {
    onFailed: {
      ...SessionExpired.handle(restart),
      Failure: (failure) => prepare(ErrorBoundaryFlow).start(failure),
    },
  }).start();
});

export default ApplicationFlow;

// src/features/ApplicationFeature/flows/ApplicationInitFlow/ApplicationInitFlow.ts
const ApplicationInitFlow = createFlow(
  { successors: { ApplicationMainFlow } },
  async ({ complete, handoff }) => {
    await loadSettings();
    await checkSession();
    complete(undefined, handoff.ApplicationMainFlow());
  },
);

export default ApplicationInitFlow;

// src/features/ApplicationFeature/ApplicationFeature.ts
import * as flows from "./flows";
import * as screens from "./screens";

const ApplicationFeature = createFeature({ flows, screens });

export default ApplicationFeature;

// src/apps/App/App.tsx
const Navigation = createFlowNavigation(AppStack);

const App = () => {
  return <Navigation application={ApplicationFlow} />;
};

export default App;
```

- `handoff.ApplicationMainFlow()`는 인계를 준비한다. 같은 실행에서 `complete` 또는 `complete.release`의 두 번째 인자로 넘겨야 후속 Flow가 시작된다([COMP-5]). 다른 실행에서 만든 인계 정보는 거부된다. `successors`에 등록한 대상만 선택할 수 있다.
- 후속 Flow의 완료는 기본적으로 전달하지 않는다. 완료 값이 호환되면 `handoff.NextFlow(input, { forwardCompletion: true })`로 완료 처리기를 전달한다. 타입이 다르면 `true` 자리에 변환 함수를 넣는다. 입력이 없는 대상에 옵션을 지정할 때는 첫 인자로 `undefined`를 넘긴다([COMP-6]).
- 인계된 `ApplicationMainFlow`는 실행 트리에서 `ApplicationFlow`의 자식이다. 그러므로 이 Flow의 실패는 `ApplicationFlow`의 처리기가 받는다. `SessionExpired`이면 `restart()`로 앱을 처음부터 다시 시작하고, 그 밖의 실패는 `ErrorBoundaryFlow`에 넘긴다.

### 6.4 게시글 업로드

작성 화면은 `onUpload`에서 `PostUploadFlow`를 시작하기만 한다. 업로드 통신은 `PostUploadFlow`의 진입점이 맡는다. 진입점이 반환한 Promise는 자동으로 추적되므로, 통신을 시작한 뒤 화면이 닫혀도 Promise가 끝날 때까지 실행이 유지된다. 업로드에 성공한 경우에만 `PostViewFlow`로 인계한다.

```ts
// src/features/PostFeature/flows/PostUploadFlow/PostUploadFlow.ts
const PostUploadFlow = createFlow<{ input: { draft: Draft }; completed: Post }>()(
  { failures: { UploadRejected }, successors: { PostViewFlow } },
  async ({ input, complete, fail, handoff }) => {
    const result = await uploadPost(input.draft);
    if (!result.ok) return fail.UploadRejected({ reason: result.reason });
    complete(result.post, handoff.PostViewFlow({ postId: result.post.id }));
  },
);

export default PostUploadFlow;

// src/features/PostFeature/flows/HomeFlow/screens/PostComposeScreen/PostComposeScreen.tsx
const PostComposeScreen = (_props: PostComposeScreenProps) => {
  const postUploadFlow = useFlow(PostUploadFlow);
  const postViewFlow = useFlow(PostViewFlow);

  const upload = (draft: Draft) => {
    postUploadFlow.start({ draft }, {
      onCompleted: (post, { handedOff }) => {
        postStore.prepend(post);
        if (!handedOff) {
          postViewFlow.start({ postId: post.id }, {
            onFailed: { Cancelled: Failure.Cancelled.ignore },
          });
        }
      },
      onFailed: {
        UploadRejected: ({ reason }) => showToast(reason),
        Cancelled: Failure.Cancelled.ignore,
      },
    });
  };

  return <PostForm onUpload={upload} />;
};

export default PostComposeScreen;

// src/features/PostFeature/flows/HomeFlow/HomeFlow.ts
const HomeFlow = createFlow(
  { screens },
  ({ navigation }) => {
    navigation.reset({ index: 0, routes: [{ name: "Home" }] });
  },
);

export default HomeFlow;
```

- `onCompleted`가 두 번째 인자로 받는 객체의 `handedOff` 속성은 그 완료와 함께 인계가 일어났는지를 알려 준다. `postStore.prepend`는 홈 화면이 구독하는 목록을 갱신한다. 인계했다면 후속 Flow가 글을 보여 준다. 인계하지 않은 경우에만 화면이 `PostViewFlow`를 직접 시작한다.
- 인계하는 실행에 진행 중인 자식 호출이 있다면 `release: true`가 그 호출도 정리한다. 정리로 생긴 취소에는 등록한 처리기가 우선하며, 없으면 기본 처리기가 받아들인다. 자식을 계속 실행하려면 전체 해제 대신 필요한 화면만 닫는다.
- `PostViewFlow`에서 뒤로 가면 취소가 실행 트리의 부모인 `HomeFlow`로 전달된다. `HomeFlow`의 취소 처리기가 실행되고, 사용자는 홈에 머문다.

## 패키지 소스 구성

Flow의 실행 규칙(호출, 결과 전달, 종료 판정)은 같은 저장소의 [`packages/core`](../core)에 있다. 이 패키지는 빌드할 때 그 코드를 함께 묶는다. 그래서 앱은 이 패키지 하나만 설치한다. 아래는 react-navigation과 연결하는 부분이다.

```text
src
├── index.ts                         공개 API
├── classes/
│   └── NavigationHost/              route와 Flow 실행의 연결
│       └── functions/
│           ├── bindNavigation.ts
│           ├── navigationState.ts
│           └── routeOwners.ts
├── components/
│   ├── ConnectedFlowScreen/         같은 실행의 상태 변경을 구독한다
│   └── ConnectedNavigationContainer/ 앱이 마운트된 동안 호스트를 유지한다
├── contexts/
│   └── NavigationHostContext.ts     useFlow, useScreenNavigation가 읽는 NavigationHost
├── functions/
│   ├── createFeature.ts             배럴에서 화면과 공개 Flow를 모은다
│   ├── createFlow.ts                this 없이 진입점과 화면 컨텍스트를 만든다
│   ├── createFlowNavigation.tsx     루트 내비게이션 컴포넌트를 Flow에 연결한다
│   ├── flowContext.ts               실행별 진입점·화면 컨텍스트 저장소
│   └── ForeignFlow.ts               소속을 이어받지 못한 route를 맡는 내부 Flow
├── hooks/
│   ├── useFlow/                     화면에서 호출할 Flow를 준비한다
│   ├── useFlowLinks/                네이티브 URL을 앱의 처리기와 라우터에 전달한다
│   ├── useOwner/                    화면이 속한 Flow 실행을 찾는다
│   └── useScreenNavigation/            일반 이탈과 실행 해제를 구분한다
└── types/                           Flow별 화면, props와 전역 경로 타입을 정의한다
```

공개 함수는 `createFlow`, `createFeature`, `createFlowNavigation`, `useFlow`이며 실패는 `Failure`로 정의한다. 공개 타입은 `FlowNavigationProps`, `FlowContextOf`, `FlowScreenProps`, `FeatureList`, `FlowList`, `ScreenList`, `ScreenParams`, `RootStackParamList`이다.

## 규칙 대응

이 패키지가 맡는 규칙만 적는다. 나머지 규칙의 구현 위치는 [`packages/core`의 규칙 대응](../core/README.md#규칙-대응)에 있다. 경로는 `src/` 기준이다.

| 규칙 | 구현 위치 | 구현 |
| --- | --- | --- |
| [FEAT-1], [FEAT-4] | `functions/createFeature.ts` | 공개 Flow와 화면을 모아 내비게이션 그룹을 만든다. 등록할 때 Flow를 실행하지 않는다. |
| [ACT-1] | `classes/NavigationHost/`, `functions/ForeignFlow.ts`, `hooks/useOwner/` | route 하나는 Flow 실행 하나에 속한다. Flow의 `navigation`으로 연 route는 그 Flow에 속한다. 화면에서 직접 연 route는 앞 route의 소속을, 앞 route가 없으면 내비게이터를 담은 route의 소속을 따른다. 그 밖의 route는 활성인 `ForeignFlow` 실행에 속하고, 없으면 ApplicationFlow가 호출한 새 실행에 속한다. |
| [ACT-6] | `classes/NavigationHost/` | 내비게이션 상태에 남아 있는 route와 준비 전에 요청한 이동은 소속 실행을 유지한다. 화면의 일반 이벤트나 네이티브 호출은 자동으로 집계하지 않는다. |
| [ACT-7], [ACT-9], [ACT-10] | `classes/NavigationHost/`, `hooks/useScreenNavigation/` | 해제된 Flow 실행의 route를 `resetRoot`로 지우고, 제거가 거부되면 남은 route로 복구한다. 다른 실행의 하위 화면이 남으면 이를 담은 내비게이터는 유지한다. |
| [FLOW-8], [FLOW-14] | `classes/NavigationHost/` | 사용자가 없앤 route를 런타임에 알린다. 결과 없이 끝난 실행은 취소를 낸 것으로 본다. |
| [FLOW-10] | `classes/NavigationHost/` | route가 상태에서 빠지면 런타임에 알려, 붙잡는 것이 남지 않은 Flow 실행이 종료되게 한다. 준비 전에 요청된 이동과 `ForeignFlow` 본문이 맡는 route는 종료를 판정하기 전에 그 실행에 붙인다. |
| [FLOW-13] | `classes/NavigationHost/` | 실패한 Flow 실행의 route를 지운다. |
| [FLOW-15] | `functions/createFlow.ts`, `functions/flowContext.ts` | `state`를 실행마다 한 번 만들어 진입점과 화면이 같은 값을 공유하게 한다. |
| [FLOW-18] | `components/ConnectedNavigationContainer/`, `classes/NavigationHost/`, `functions/ForeignFlow.ts` | 실행 환경으로서 ApplicationFlow를 컨테이너를 그리기 전에 한 번 호출한다. Flow가 열지 않은 route를 맡는 `ForeignFlow`는 ApplicationFlow 실행이 호출한다. |
| [FLOW-20] | `classes/NavigationHost/`, `functions/createFlow.ts` | 준비 전에 미뤄진 이동이 오류를 던지면 그 Flow 실행이 장애를 낸다. |
| [COMP-10] | `classes/NavigationHost/` | 재실행 때 컨테이너를 준비된 시점의 상태로 되돌린다. route는 새 key로 다시 만들어 새 실행 트리에 속하게 한다. |
| [COMP-14] | `classes/NavigationHost/`, `functions/ForeignFlow.ts` | `ForeignFlow`를 호출할 때 취소 처리기만 등록한다. 그래서 `ForeignFlow`가 내는 그 밖의 실패는 ApplicationFlow로 버블링된다. |
| [COMP-16] | `hooks/useFlowLinks/`, `classes/NavigationHost/` | `onLink`가 ApplicationFlow를 통해 대상 Flow를 호출한다. 기존 화면의 직접 진입은 라우터에 맡긴다. |

## 구현하지 않은 범위

- 앱별 URL 해석과 입력 검증. 일반 화면의 경로는 `linking`에 등록하고, Flow로 보낼 URL은 앱의 `onLink`에서 해석한다.
- 내비게이션 상태의 저장과 복원. 복원된 route는 `ForeignFlow`에 속하고, Flow 실행은 복원되지 않는다.
- 테스트. 아직 없다.

## 라이선스

[MIT](../../LICENSE)
