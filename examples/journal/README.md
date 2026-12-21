# 여백

[English](README.en.md)

React Native와 React Navigation으로 만든 로컬 기록장이다. 새 기록을 쓰다가 닫고, 다시 열어 저장한 뒤, 같은 글을 수정해 보면 세 동작의 차이를 볼 수 있다.

| 동작 | 화면과 Flow의 동작 |
| --- | --- |
| 작성 중 닫기 | 임시 저장하거나 변경을 버리면 작성 호출이 취소되고 목록으로 돌아간다. |
| 새 기록 저장 | 저장에 성공한 뒤 목록의 필터를 초기화하고, 작성 화면을 닫으면서 열람으로 인계한다. 뒤로 가면 목록이 보인다. |
| 기존 기록 수정 | 열람에서 편집을 호출한다. 저장하면 같은 열람 화면에 수정된 글이 보인다. |

## 실행

저장소 루트에서 시작한다. iOS는 Xcode와 CocoaPods가 필요하다. 실행할 시뮬레이터는 기기 목록에서 고른다.

```sh
pnpm install
pnpm build
cd examples/journal
pnpm exec expo run:ios --device
```

Android는 Android SDK와 에뮬레이터를 준비하고 마지막 명령 대신 `pnpm exec expo run:android --device`를 실행한다.

패키지는 워크스페이스에서 빌드한 결과를 사용한다. 패키지 소스를 바꾸면 루트에서 `pnpm build`를 다시 실행한다. 기록, 책갈피와 임시 저장 내용은 기기의 AsyncStorage에 암호화 없이 저장한다. 민감한 내용은 입력하지 않는다.

## 코드 읽기

[앱에서 선언할 것](../../packages/react-navigation/README.md#앱에서-선언할-것)에 처음 연결할 때와 화면을 추가할 때 필요한 파일을 정리했다. 이 앱은 화면 등록, 경로 타입 합성, 실행 수명 관리와 링크 수신을 패키지에 맡긴다. 일지 복원 순서, 초안 처리와 링크로 열 기록은 앱에서 정한다.

1. [진입점](src/index.ts)이 [AppContainer](src/apps/AppContainer/AppContainer.tsx)를 등록한다. 여기서 안전 영역과 상태 표시줄을 설정한다. [AppStack](src/apps/AppStack/AppStack.ts)은 각 Feature의 화면 구성을 조합한다. [AppStack.type.ts](src/apps/AppStack/AppStack.type.ts)는 이 스택을 `RootNavigator`에 한 번 등록한다. 라이브러리는 `ReactNavigation.RootParamList`에 각 Flow의 경로를 추가한다. [App](src/apps/App/App.tsx)은 ApplicationFlow와 링크 처리기를 연결한다.
2. [ApplicationFlow](src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts)가 [JournalFlow](src/features/JournalFeature/flows/JournalFlow/JournalFlow.ts)를 호출한다. 목록을 연 뒤의 `complete()`는 준비됐다는 신호다. 목록이 남아 있으므로 같은 실행에서 계속 글을 쓸 수 있다([FLOW-12]). 일지를 열지 못하면 ApplicationFlow가 [복구 화면](src/features/ApplicationFeature/flows/ApplicationFlow/screens/RecoveryScreen/RecoveryScreen.tsx)을 연다. 재시도할 때는 대기 중인 링크를 유지한 채 JournalFlow를 다시 호출한다.
3. [ComposeScreen](src/features/JournalFeature/flows/ComposeFlow/screens/ComposeScreen/ComposeScreen.tsx)은 [Editor](src/features/JournalFeature/components/Editor/Editor.tsx)에 `initialDraft`, `onDraftChange`, `onSave`를 전달한다. [ComposeFlow](src/features/JournalFeature/flows/ComposeFlow/ComposeFlow.ts)가 실행마다 편집 세션을 만든다. 화면은 `onDraftChange`에 `state.draft.write`를, `onSave`에 화면에서 정의한 `handleSave`를 넘긴다. `createFlow<{ completed: Entry }>()`로 저장 결과의 타입을 지정한다. ComposeFlow가 `successors: { ReadFlow }`를 한 번 선언하면 화면에서는 저장에 성공했을 때만 `complete.release(result, handoff.ReadFlow({ id: result.id }))`를 호출한다. 저장에 실패하면 편집기를 열어 둬서 다시 시도할 수 있다. 편집기는 Flow 실행 객체를 받지 않는다. [useJournalDraft](src/features/JournalFeature/components/Editor/hooks/useJournalDraft/useJournalDraft.ts)는 편집기에서만 사용하므로 `Editor/hooks/`에 둔다. 목록에서만 쓰는 [EntryRow](src/features/JournalFeature/flows/JournalFlow/screens/JournalScreen/components/EntryRow/EntryRow.tsx)는 `JournalScreen/components/`에 둔다.
4. [JournalFeature](src/features/JournalFeature/JournalFeature.ts)는 [Flow 배럴](src/features/JournalFeature/flows/index.ts)을 `createFeature`에 넘긴다. 여기서 Flow를 한 번 내보내면 [공개 배럴](src/features/JournalFeature/index.ts)과 화면 등록에 함께 반영된다. [AppStack.type.ts](src/apps/AppStack/AppStack.type.ts)에서 앱의 Feature 배럴을 한 번 등록하면 모든 Flow와 화면 타입이 연결된다.
5. 외부에서는 `import { JournalFeature, type Entry } from "@/features/JournalFeature"`로 일지 기능과 [계약 타입](src/features/JournalFeature/JournalFeature.type.ts)을 함께 가져온다. `ComposeFlow`가 완료로 전달하는 `Entry`를 `EditFlow`의 입력으로 쓸 수 있다. [루트 배럴](src/features/index.ts)은 내비게이터가 사용할 같은 Feature 객체를 내보낸다.

목록에서 기록을 고르거나 새 글을 쓰려면 `JournalFlow`로 시작한다. 곧바로 쓰려면 `ComposeFlow`를 호출한다. 수정할 기록을 이미 가지고 있으면 `EditFlow`에 넘기고, ID로 기록을 열어 먼저 읽으려면 `ReadFlow`를 호출한다. 각 Flow의 `@remarks`와 `@see`에서 선택 기준과 관련 Flow를 확인할 수 있다.
목록 화면은 `useFlow(ComposeFlow, { onCompleted, onFailed })`로 호출을 준비하고 버튼을 누르면 `composeFlow.start()`로 시작한다. ApplicationFlow 진입점은 `prepare(JournalFeature.JournalFlow, options).start()`로 호출한다. 두 방식 모두 호출마다 독립된 실행을 만든다. 작성과 수정 진입점은 `state.close`를 반환해 실행이 해제된 뒤 대기 중인 쓰기가 반영되지 않게 한다.

어느 Flow를 먼저 호출해도 [저장소](src/features/JournalFeature/stores/notebook.ts)가 기존 기록과 초안을 복원한 뒤 화면을 연다. 동시에 시작한 호출과 쓰기는 같은 복원 작업을 기다린다. 복원에 실패하면 기존 데이터를 그대로 두고 다음 요청에서 다시 읽는다.

편집기는 React Navigation의 [`usePreventRemove`](../../packages/react-navigation/README.md#표시-방식과-제스처-옵션)로 작성 중인 글을 보호한다. 일반 이탈 때는 초안을 저장할지 묻고, 저장을 마친 Flow가 화면을 해제할 때는 다시 묻지 않는다.

[읽기 화면](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/EntryScreen.tsx)은 책갈피 변경, 삭제, 공유를 직접 처리한다. 책갈피를 저장하다 뒤로 가면 열람 실행은 저장 결과를 기다리지 않는다. 저장소는 쓰기를 마치고 목록에 변경을 알린다. 편집기의 자동 저장 타이머와 `AppState` 구독은 React Effect에서 정리한다.

작성과 수정은 실행마다 [초안](src/features/JournalFeature/stores/createDraftSession.ts)을 한 번 복원한다. 자동 저장은 해당 편집기에서 입력한 내용만 대상으로 한다. 다른 화면이 같은 초안을 바꿨다면 이전 화면에서 저장하거나 변경 사항을 버려도 새 초안을 덮어쓰지 않는다.

저장 직전에 원본의 제목·본문과 마지막으로 저장한 초안을 확인한다. 다른 화면에서 수정하거나 삭제했다면 저장과 인계를 진행하지 않는다. 편집기는 입력한 내용을 유지하고 필요한 내용을 복사할 수 있도록 안내한다. 책갈피만 바뀌었다면 그 상태를 유지한 채 수정한 내용을 저장한다.

모든 화면은 구현 옆에 타입 파일을 두고 배럴에서 내보낸다. [ComposeScreen.type.ts](src/features/JournalFeature/flows/ComposeFlow/screens/ComposeScreen/ComposeScreen.type.ts)에서 입력이 없는 화면은 `FlowScreenProps<"ComposeFlow", "Compose">`로 충분하다.

[화면 배럴](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/index.ts)에서 [EntryScreen](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/EntryScreen.tsx)을 `Entry`로 내보내면 같은 이름의 경로가 등록된다. [화면 타입 파일](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/EntryScreen.type.ts)에서 `ScreenParams`에 `Entry: EntryScreenParams`를 한 번 선언한다. `FlowScreenProps<"ReadFlow", "Entry">`가 이 입력과 열람 실행을 한데 묶는다. `id`는 [ReadFlow](src/features/JournalFeature/flows/ReadFlow/ReadFlow.ts)가 `navigation.push("Entry", { id: input.id })`로 넘긴다. 화면에서는 현재 `route.params.id`로 기록을 찾는다. `ScreenList["ReadFlow"]`에는 이 Flow의 화면만 들어간다. [RootStackParamList](../../packages/react-navigation/src/types/RootStackParamList.type.ts)는 각 Flow의 화면과 스택의 일반 화면인 `Launch`를 모두 담는다. 화면에서는 `useNavigation()`만 호출해도 `navigate`, `push`, `replace`의 경로와 입력을 검사한다. [useScreenOptions](src/features/JournalFeature/hooks/useScreenOptions/useScreenOptions.ts)도 같은 훅으로 네이티브 스택의 헤더 옵션을 지정한다.

취소 후 호출 화면에 머무를 때는 `onFailed: { Cancelled: Failure.Cancelled.ignore }`를 지정한다. 나머지 실패는 호출자에게 전달된다([COMP-14]).

ApplicationFlow는 `setState`로 복구 상태와 대기 중인 링크를 갱신한다. 같은 실행에 속한 화면은 별도 구독 없이 갱신된다. 편집 화면에서는 `complete.release()`로 저장 완료를 전달하고 화면을 해제한다.

## 링크로 열기

예시 글이 남아 있는 상태에서 `flowjournal://entry/woods` 또는 이전 경로인 `flowjournal://read/night`를 연다. [링크 처리기](src/features/ApplicationFeature/utils/handleLink.ts)가 ID를 확인하고 열람 Flow를 호출하도록 요청한다. 앱을 처음 여는 중에는 마지막으로 요청한 ID 하나만 보관했다가 목록이 준비되면 연다. 없는 글은 열람 화면에서 안내하고, 잘못된 주소는 무시한다.

일반 화면과 Flow 전용 화면의 직접 진입 규칙은 [React Navigation 가이드](../../packages/react-navigation/README.md#딥링크)에 있다.
