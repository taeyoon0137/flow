# @taeyoon0137/flow-react-navigation

[한국어](README.md)

> [!WARNING]
> This **example implementation** shows how the rules of [Flow-based design](../../README.en.md) work in a React Native app. The package is available on npm, but **we recommend using it only for testing.**
>
> Flow deals with abstractions, so much has to be adapted to each app: how screens are presented, error handling, state management, and external entry. This implementation reflects the author's choices. For production use, **we recommend forking the package and adapting it to your app.** The API may change without notice.

Use Flows to organize screen navigation in a React Native app built with [React Navigation](https://reactnavigation.org/) v7. Your app imports everything it needs for Flows from this package alone.

## Contents

- [What you can build](#what-you-can-build), [What the app declares](#what-the-app-declares)
- [Installation](#installation)
- [Getting started](#getting-started) walks you through opening a screen from your first Flow in a blank app.
- [App-wide configuration](#app-wide-configuration) covers the choices you can make once for the whole app.
- [Working with React Navigation](#working-with-react-navigation) covers screen ownership, back navigation and Cancellation, screen options, types, deep links, and nested navigators.
- [Adding Flows to an existing app](#adding-flows-to-an-existing-app)
- [Recommended folder structure](#recommended-folder-structure)
- [Examples](#examples) from Chapter 6 of the specification cover three use cases.
- [Package source layout](#package-source-layout), [Rule mapping](#rule-mapping), [Not implemented](#not-implemented)

## What you can build

A Flow is a unit of functionality that serves one purpose ([FLOW-1]). Signing in, paying, and writing a post are each one Flow, and an app is built by Flows calling other Flows. In this package:

- **Define a Flow with `createFlow(entry)` or `createFlow(options, entry)`.** Declare just the input and completion fields you need with `createFlow<{ input: Order; completed: Receipt }>()(options, entry)` ([FLOW-2]). TypeScript infers screens, state, failures and handoff targets from `screens`, `state`, `failures` and `successors`.
- **The entry point receives a context:** `{ input, state, setState, navigation, prepare, complete, fail, handoff, restart }`. Use `navigation` to open screens, `prepare(Target).start(...)` to call another Flow, and `complete(value)` and `fail.UploadRejected({ reason })` to produce a result ([FLOW-6]). Promises returned by the entry point or result handlers keep the execution live.
- **The entry point can return a cleanup function.** For example, `return state.close` releases a session when the execution ends, even if the entry point resolves after release. The runtime calls it once. Completion alone does not trigger cleanup.
- **Screens belong to Flows.** A screen a Flow opens through `navigation` belongs to that Flow's execution. A route opened directly from a screen inherits the owner of the previous or parent route. A route that inherits no owner, such as the initial screen, belongs to the package's internal `ForeignFlow` execution. A screen registered with a Flow receives its own execution (`input`, `state`, `setState`, `complete`, `fail`, `handoff`, `restart`) as the `flow` prop.
- **A screen calls another Flow with `useFlow(Target)`.** Call `start(input, overrides)` from an event handler. This is the same for a screen registered with a Flow and for an existing screen. The result handlers belong to the execution that owns the screen.
- **A result is either a completion or a Failure.** While the execution is active it may complete several times, and a later Failure follows the same invocation's Failure handling ([FLOW-12], [COMP-2]).
- **An active entry point, result handler or child invocation keeps the execution live after its last screen closes.** When an execution other than the ApplicationFlow ends without an outcome, the caller receives Cancellation ([ACT-6], [FLOW-10], [FLOW-14]).
- **The ApplicationFlow is the root of the whole app.** The Flow passed as `application` to the root navigation runs when the app starts and does not end while the app is alive ([FLOW-18]).
- **A Feature groups Flows.** Create one with `createFeature({ flows, screens? })`. Other Features call the Flows exported by its public barrel ([FEAT-1]).

The definitions of the terms and rules are in the [specification](../../README.en.md). This document is written so that you can follow it without reading the specification first.

### What the app declares

| Task | Code the app writes | What the package handles |
| --- | --- | --- |
| Connect to the app for the first time | Set `groups: features` on `AppStack` and register the stack as `RootNavigator`. Pass `application` to the component returned by `createFlowNavigation(AppStack)`. | Starts the ApplicationFlow and manages route ownership and execution lifetime. |
| Add a Feature | Export the result of `createFeature({ flows })` from `features/index.ts`. | Groups the screens and derives `FlowList`. |
| Add a Flow | Declare it with `createFlow({ screens }, entry)` and export it from `flows/index.ts`. Omit `screens` if it has none. | Creates an execution per call and handles result delivery, Cancellation, handoff, and release. |
| Add a screen | Define its props in the screen type file and export the component from the screen barrel. | Infers routes and inputs from screen exports and `ScreenParams` and checks ownership. |
| Read or save from a screen | Keep existing React hooks and event handlers. | The app and client manage the lifetime and cancellation of work started directly by the screen. |
| Share state | Initialize it with `state` and update it with `flow.setState`. | Updates the screens of this execution. |

With [static configuration](#1-register-the-screens), adding a screen does not require editing `AppStack` or a global route list. The app decides which Failures to handle, which Flow an external link goes to, and where data is stored.

## Installation

```bash
pnpm add @taeyoon0137/flow-react-navigation @react-navigation/native
```

Install React Navigation itself and the navigator you use (the examples here use `@react-navigation/native-stack`) as described in [React Navigation's getting started guide](https://reactnavigation.org/docs/getting-started). This package requires `@react-navigation/native` 7.5.3 or later within 7.x and `react` 19.1.0 or later. Development and type checking used `@react-navigation/native` 7.5.3, `react` 19.3.0, and `react-native` 0.88.2.

## Getting started

Start from a blank React Native app. You will build an app where the user writes a note on the home screen, sees the saved note, and stays on home if they dismiss the sheet. Each step shows the finished code and explains why the step is needed. File locations follow the [recommended folder structure](#recommended-folder-structure). In the examples, `@/` refers to `src/`; configure this alias in TypeScript and your bundler. The Expo sample keeps it in [tsconfig.json](../../examples/journal/tsconfig.json).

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

### 1. Register the screens

`createFeature` reads each Feature's barrels and builds a React Navigation screen group. `AppStack` passes the `features` barrel to `groups` once. This document uses React Navigation's static configuration (`createNativeStackNavigator({ groups })`) by default; dynamic configuration is covered in [step 6](#6-connect-the-root-navigation-to-the-flows). A Flow opens a screen by its registered route name. The library registers each Flow's screens in `ReactNavigation.RootParamList` automatically. The app connects the actual stack to `RootNavigator` once in `AppStack.type.ts`. Calling `useNavigation()` in a screen then checks route names and params for `navigate`, `push`, and `replace`.

`Launch` at the front is the initial route the navigator renders first. A route the container renders was not opened by a Flow, so it belongs to `ForeignFlow` rather than to the Flow that handles the screen ([Which Flow owns a screen](#which-flow-owns-a-screen)). That is why a screen opened by a Flow is not used as the initial route; a separate launch screen is. The first Flow replaces this screen with its own.

`@/features/HomeFeature` exports `HomeFeature` and every Flow by name. Another Feature imports it with `import { HomeFeature } from "@/features/HomeFeature"` and calls `HomeFeature.HomeFlow`. `@/features` re-exports only each Feature's object, and `AppStack` passes that whole barrel to `groups`. Call `NoteComposeFlow` to collect note text right away, or `HomeFlow` to show the home screen first. Describe the choice in each Flow declaration's `@remarks` and link related Flows with `@see`. Use `@deprecated` only when you actually recommend against using a Flow.

Connect the Feature barrel to `FeatureList` once in `AppStack.type.ts`. The library derives `FlowList` and `ScreenList` from that barrel. A screen does not import its own Flow.

When you add a Flow, export it once from its Feature's `flows/index.ts`. A Flow with screens connects its `screens` barrel through the `screens` option of `createFlow`. `createFeature({ flows })` gathers each Flow's screens into one group. A screen's registration alone does not say which execution should open it. This connection lets the library check at render time that the actual execution belongs to the right Flow. A screen no particular Flow opens, such as `Launch`, goes in the Feature's `screens/` folder and is passed as `screens` in `createFeature({ flows, screens })`. Spreading both barrels into one object could let a Flow and an ordinary screen with the same name overwrite each other. Screen names must be unique across both barrels.

Keep a `ScreenName.type.ts` file beside every screen. Pass only the Flow and screen names to `FlowScreenProps`. If the route takes parameters, declare them once under the route name in `ScreenParams` in the same file. Name the route in the screen barrel with `export { default as Note } from "./NoteScreen"`, export types with `export *`, and re-export the folder from `screens/index.ts`. Route names must be unique within a stack.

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

The three screens are built in the following steps.

### 2. Create a Flow that opens a screen

`HomeFlow` opens the home screen. Pass the screen barrel in the options to `createFlow`, followed by the entry function. Omit `screens` for a Flow without screens.

- `name` is used in error messages and error reports. The default is the entry function's name, or `Flow` for an anonymous function. Set it yourself if it must stay the same after minification.
- Declare direct failures and successors once, for example `failures: { UploadRejected }` and `successors: { PostViewFlow }`. Screens use `flow.fail.UploadRejected({ reason })` and `flow.handoff.PostViewFlow(input)` without importing either definition. Omit unused declarations.
- The entry point runs once each time the Flow is called.

`navigation` is the app's navigation. Routes opened through it belong to this Flow execution. While such a route remains in the navigation state, `HomeFlow` does not end ([ACT-6]). `HomeFlow` handles the app's first screen, so it uses `reset` instead of `navigate` to turn the launch screen into the home screen. With `navigate`, the launch screen would remain under home and the back gesture would return to it.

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

### 3. Call a Flow from a screen

A screen prepares the Flow it calls with `useFlow(Target)` and calls `start` from an event handler. Preparing is safe during rendering, and rendering starts no Flow. Each `start` creates a separate execution, and the result handlers belong to the Flow that owns the screen. Calling `start` on a stale preparation, after the screen has gone or has become another execution's screen, starts nothing and returns `undefined`. Calls that were already started stay as they are.

The write button starts `NoteComposeFlow`, opens the note screen on completion, and ignores Cancellation. The read button moves within the same Flow, so it opens `Note` directly with `useNavigation()`. The called Flow is built in [step 4](#4-invoke-another-flow). The `flow` of `FlowScreenProps<"HomeFlow", "Home">` is the execution that opened this home screen. This example does not use it, but the library checks ownership before rendering: if the execution that owns the screen is not `HomeFlow`, a `FlowContractError` is thrown.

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

With `"HomeFlow"` as the first argument, the second must be one of its exports, `"Home"` or `"Note"`. Define the parameters for `Note` once in `NoteScreenParams`.

Use `route.params` for route inputs. For shared state, call `flow.setState(previous => ({ ...previous, saved: true }))` with an updater or pass the next value directly. Mutating the same object does not trigger an update. Screens see a render snapshot. Reading `context.state` on the entry context returns the latest value. Keep screen-local state in React’s `useState`.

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

### 4. Invoke another Flow

`NoteComposeFlow` declares only `completed` because it returns the note text and requires no input. Callers can use `start()`.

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

`NoteEditor` calls `onSave(text)`. Calling `complete.release(text)` closes the sheet after delivering the text. Use `complete(text)` to let the user return and save again.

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

`useFlow(Target, defaults)` and `prepare(Target, defaults)` register optional handlers without starting a Flow. In step 3 the button calls `noteComposeFlow.start()`. The completion opens the note. Cancellation leaves the user on the home screen. Unhandled failures bubble unchanged ([COMP-14]).

Pass input directly to `start(input, overrides)`. The second argument can replace `onCompleted` or handle individual failures for that call. A call checks its own failure handlers in order and then the defaults. Only the first match runs. For a target without input, put shared handlers on the preparation or use `start(undefined, overrides)` for a single call. A new render keeps the handle and its `start` stable for the same owner and target. New calls use the committed handlers. Existing calls keep their original handlers, even for repeated completions.

Use `complete.release()` to complete without a payload and release current Actions, or `complete.release(result)` for a payload. Plain `complete()` allows repeated completions ([FLOW-12], [ACT-9]).

Code inside a Flow calls another Flow through the `prepare` in its context, as in `prepare(HomeFeature.HomeFlow).start(...)`. Components use `useFlow` instead of that function.

### 5. Create the ApplicationFlow

The ApplicationFlow runs when the app starts. It calls the app's first Flow and does not end while the app is alive. No other Flow can call the ApplicationFlow ([FLOW-18]).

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

### 6. Connect the root navigation to the Flows

Call `createFlowNavigation(AppStack)` once at module top level and render the result at the app's root. When you pass a static navigator, the function calls `createStaticNavigation` internally. It also accepts a navigation component you already built in an existing app. On first mount, before rendering the container, this component calls the `application` Flow once. After that, routes and Flow executions stay in sync. A new route's owner follows the rules in [Which Flow owns a screen](#which-flow-owns-a-screen). When the user leaves a Flow's last route and that Flow has no running code and no unfinished child Flow, the Flow ends ([Back navigation and Cancellation](#back-navigation-and-cancellation)).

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

`Notes` below must match the name registered in the native app. In Expo, register it as the [sample entry point](../../examples/journal/src/index.ts) does.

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

The returned component forwards the props of the component it wraps (`theme`, `linking`, `fallback`, `onReady`, `onStateChange`, and so on). `onReady` and `onStateChange` are called after the Flow has checked the routes. `ref` is not accepted because this component wires it itself. If you omit both `linking` and `onLink`, deep links are off. See [Deep links](#deep-links) for how to use them.

An app that uses dynamic configuration passes React Navigation's `NavigationContainer` and places the navigator as a child. Screen names in `linking.config` are also checked against `RootStackParamList`.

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

### 7. Try it out

When the app opens, `ApplicationFlow` calls `HomeFlow`, and `HomeFlow` turns the launch screen into the home screen.

- **Press Write.** `HomeScreen` starts `NoteComposeFlow`, and `NoteComposeFlow` opens the sheet.
- **Press Save.** `onSave` completes `NoteComposeFlow`, and `onCompleted` opens the note screen. Then `complete.release` removes the sheet route.
- **Dismiss the sheet without saving.** When the sheet route leaves the navigation state, `NoteComposeFlow` has no screens left. It never produced a result, so it ends as Cancelled, the Cancellation handler runs, and the user stays on home.

## App-wide configuration

Decide the following in one place for the whole app rather than editing each place that uses them.

| What | Where | Effect |
| --- | --- | --- |
| The Flow the app starts | `application` on the root navigation | Becomes the ApplicationFlow, the root of the app. |
| Error reporting | `onError` on the root navigation | Receives errors from code the runtime executes. |
| Abnormal app termination | `onApplicationTerminated` on the root navigation | Receives a Failure that rose to the ApplicationFlow unhandled. |
| Screen groups | `groups: features` in `AppStack` | Registers the screens each Feature exports together. |
| Screen presentation | `screenOptions` on the stack or a Feature, and a screen's `options` | Applies shared options; each screen changes only what it needs. |
| Kinds of Failure | The public barrel of `src/failures/` | A Failure's meaning and value shape are the same across the app. |
| Unhandled Failures and Crashes | Handlers in the ApplicationFlow | Handle Failures that reach the ApplicationFlow. |
| External entry | `onLink` or a long-lived subscription | A native link calls the target Flow from `onLink`; a push notification calls it from the Flow that subscribed. |

### Root navigation props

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

- Pass `application` a Flow that takes no input. It is read only on first mount, and passing a different Flow on a later render does not restart anything. When the root unmounts, the previous execution tree and subscriptions are cleaned up.
- `onError` receives errors thrown by entry points and result handlers, including rejections of promises they return. `flow` is the `name` of the Flow that threw. That Flow emits a Crash (`Failure.Crashed`) carrying the error as its value ([FLOW-20]). So `onError` only reports; the runtime does not rethrow the error. Without `onError`, the error survives only as the Crash.
- `onApplicationTerminated` receives a Failure the ApplicationFlow did not handle. When one arrives, the app is over ([FLOW-19], [COMP-15]). Without this prop, an `ApplicationTerminatedError` is thrown outside the runtime's call stack.
- Both callbacks may change on every render. The root navigation always calls the latest ones it received.

### Screen registration and shared options

Put only the [presentation options](https://reactnavigation.org/docs/screen-options/) that differ per screen on the component, as in `NoteComposeScreen.options`. `createFeature` registers screens and options together. To apply the same options to every screen in a group, add `screenOptions`.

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

### Share Failure codes

Call `Failure.define` once per failure kind ([FLOW-7]). The string is the diagnostic code. Import the same definition wherever that failure is handled. Supply the payload type after the definition.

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

The keys of `failures` determine both `fail.UploadRejected({ reason })` and `onFailed: { UploadRejected: ({ reason }) => showToast(reason) }`. Named handlers receive the payload. The reserved keys `Cancelled` and `Crashed` handle cancellation and unexpected errors ([FLOW-8], [FLOW-20]). The reserved key `Failure` accepts the original instance of any failure. Put it last. Spread `...LockedOut.handle(showTimeout)` into the same object for failures that bubble from descendants. This matches the class and its subclasses and delivers the payload without redeclaring the failure on the target.

### Catch unhandled Failures and Crashes in the ApplicationFlow

An invoked Flow's Failures and Crashes bubble up when no handler exists ([COMP-14]). A Successor Flow's Failures and Crashes stop at its parent ([COMP-7]). The ApplicationFlow receives only Failures that reach it, and the app ends if it does not handle them ([COMP-15]).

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

- Handlers run in registration order until the first match. Put `Failure` last because it matches every failure.
- `restart()` restarts the app from the beginning. It discards every running Flow, returns the container to its initial state, and runs the ApplicationFlow again ([COMP-10]).
- A Failure not handled here also ends the app and goes to `onApplicationTerminated`.

## Working with React Navigation

React Navigation decides whether to reuse an existing route or create a new one. This package attaches a new route to a Flow execution and removes the route when the execution releases the screen. To send an external URL to a Flow, specify `onLink`.

### Which Flow owns a screen

Every route in the navigation state belongs to one Flow execution ([ACT-1]). A screen's owner is decided when its route first appears in the navigation state. If only the params of the same key change, the owner stays.

1. A route newly created through a Flow's `navigation` belongs to that Flow.
2. A route a screen opens by using React Navigation directly, such as `useNavigation` or `Link`, belongs to the same Flow as the route immediately before it in the same navigator.
3. A route with no previous route belongs to the same Flow as the route that holds its navigator. The first route of a nested navigator is this case.
4. A route that fits none of these belongs to an execution of the package's internal `ForeignFlow`. Examples are the initial route the container first renders, the first route `linking` opens from a URL, a route restored through `initialState`, and an existing screen not yet moved to Flows. If a live `ForeignFlow` execution exists, the route belongs to it; otherwise it belongs to a new execution the ApplicationFlow calls.

A route that React Navigation's `linking` opens from a URL was not opened by a Flow either, so it follows rule 2 or 3. If the previous route or the route holding the navigator belongs to a Flow, the route belongs to that Flow; if it belongs to `ForeignFlow`, so does the route. A route a screen opens directly from the initial route also belongs to `ForeignFlow` under rule 2. Even if a Flow navigates through `navigation` right after the screen opens a route, the route the screen opened does not belong to that Flow and follows rule 2. A route created ahead of time with `preload` gets its owner when it enters the navigator's `routes`. Rendering its screen before then may leave `useFlow` unable to find an owner.

An app never imports `ForeignFlow`. A screen that belongs to `ForeignFlow` calls Flows with `useFlow(Target)` like any other screen. This is the passage through which a screen not yet moved to Flows calls a Flow ([Adding Flows to an existing app](#adding-flows-to-an-existing-app)). The ApplicationFlow calls `ForeignFlow` before the first render so that it waits for the first route. When the last route of this execution is gone and no work or child call is in progress, it ends without a result and emits a Cancellation. The ApplicationFlow receives this Cancellation and prepares a new execution for the next screens. Any Failure `ForeignFlow` emits other than Cancellation rises to the ApplicationFlow and ends the app ([COMP-15]).

The ApplicationFlow starts before the container is first rendered. So a screen of the initial route can call `useFlow` on its first render. Calling `useFlow` from a screen when the ApplicationFlow is not running, such as after the app has ended, raises an error. After a restart ([COMP-10]), routes in the initial state are recreated as new routes and belong to a new `ForeignFlow` execution.

The initial route was not opened by a Flow, so it belongs to `ForeignFlow`. Calling `navigate` to the same name again does not create a new route: in React Navigation 7, `navigate` stays on the current screen if that screen already has focus. That is why a screen a Flow opens is not made the initial route. As in [step 1](#1-register-the-screens), a launch screen is the initial route and the first Flow replaces it with `reset`.

While a route remains in the state, it keeps its Flow execution active ([ACT-6]). If a Flow navigates through `navigation` before the container is ready, the navigation is deferred until it is ready. The Flow does not end in the meantime. If a deferred navigation throws once the container is ready, the Flow emits a Crash exactly as if it had navigated after readiness, and `onError` receives the error ([FLOW-20]). The other deferred navigations still run.

### Screens a Flow did not open directly

| Situation | Screen ownership and handling |
| --- | --- |
| A new feature is called from an initial screen or an existing screen that belongs to `ForeignFlow` | Prepare it with `useFlow(Target)` and `start` it. Register Cancellation and Failure handlers when you start. |
| A Flow screen opens an ordinary screen directly through the router | It follows the owner of the previous or parent route in the same navigator. It does not always belong to `ForeignFlow`. |
| An external URL points to a Flow's internal screen | In `onLink` of [Deep links](#deep-links), check the input the contract needs and call the Flow from its beginning. |
| An internal screen is opened or restored directly and the owner does not match | The library throws `FlowContractError` before passing the `flow` prop. Exclude that screen from restoration and call the Flow anew with the required input. |

Existing screens that inherit no owner share one `ForeignFlow` execution. If you do not handle a Failure received from a Flow they called, `ForeignFlow` fails and every screen belonging to that execution is released. The ApplicationFlow handles Cancellation. If another Failure reaches the ApplicationFlow, the app ends ([COMP-15]). The [existing-app example](#adding-flows-to-an-existing-app) handles the Failure at the call site so the order screen stays.

### `navigation` and `useNavigation`

| | `navigation` (inside a Flow entry point) | `useNavigation()` (inside a screen) |
| --- | --- | --- |
| Use it when | A Flow opens its own screens. The Flow decides what to show next. | A screen of the same execution is pushed on top of the current route, or `setOptions` changes the header. |
| Owner of a new route | That Flow | Looked up in order: the previous route, the parent route, then `ForeignFlow`. |
| After the Flow ends | Calling a method that changes routes (`navigate`, `push`, `replace`, `navigateDeprecated`, `preload`, `setParams`, `replaceParams`, `goBack`, `reset`, `dispatch`, `resetRoot`) raises `ReleasedError`. | Works as in React Navigation. |

The `flow` prop of a screen has no `navigation`. A screen uses `useNavigation()` and calls other Flows with `useFlow`.

Do not open a screen owned by another Flow directly from a screen by route name. Even if the route and params pass type checking, nothing guarantees the new route belongs to the target Flow's execution. If the execution does not match, the library raises an ownership error before passing the `flow` prop. To go to a different feature, the screen calls that Flow with `useFlow`.

Calling `replace` or `reset` through a screen's `useNavigation()` removes the current route, and the new route may inherit a different owner. To replace a screen while keeping its owner, use the Flow's `navigation.replace` or `navigation.reset`.

When `navigate` reuses an existing route, its owner stays even if the params change. To stack the same payment screen separately for each order, use `navigation.push("PaymentConfirm", { orderId })` as in the [payment example](#61-biometric-authentication). If the stack's `getId` returns the same value, an existing route may be reused, so choose IDs that match independent executions. This package does not change how the router navigates.

### Back navigation and Cancellation

A Flow execution other than the ApplicationFlow ends when none of the following three remains ([FLOW-10]).

- A running entry point or result handler, including any promise it returns.
- Its own routes remaining in the navigation state.
- A Flow it called that has not ended.

Every way a user removes a route has the same result: the header back button, the iOS swipe, dragging a sheet down, and Android's back button (according to the React Navigation documentation, Android's back button calls `goBack()`). When a route leaves the state and none of the three remains, that Flow ends. A Flow that ends without ever producing a result is treated as Cancelled (`Failure.Cancelled`) and the Cancellation goes to the calling Flow's `onFailed` ([FLOW-8], [FLOW-14]).

### Work after a screen closes

Suppose a user saves a bookmark and immediately goes back. The write may continue, but it does not extend the owning Flow’s lifetime. If no route, child invocation, entry point or result handler remains, the execution ends. Late calls to `complete` and `fail` on that execution are ignored.

Screen queries follow the existing [React Effect cleanup](https://react.dev/reference/react/useEffect) or [TanStack Query cancellation policy](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation). When Flow removes a route and its component unmounts, React runs cleanup. [Navigating away](https://reactnavigation.org/docs/navigation-lifecycle/) may keep the previous screen mounted. Flow does not cancel requests or clear shared caches on blur. Transport cancellation depends on the client’s existing cancellation behavior.

Independently invocable operations such as [post upload](#64-post-upload) can have their own Flow. In [payment](#61-biometric-authentication), `onCompleted` belongs to the caller even though it is declared inside the screen. Unmounting alone does not release an existing child call or its result handler.

- Leaving one screen of a multi-screen Flow does not end the Flow while other routes remain.
- A Flow that has already completed is not cancelled automatically when it leaves its last screen. It ends once no work or child call remains.
- A Failure handler runs after the failed Flow's routes are removed ([FLOW-13]). With `release: true` on `complete`, the completion handler is called first and then the routes are removed ([ACT-9]). It does not wait for an asynchronous handler to finish. The call handle's `release()` removes the routes of the target execution and its Successors ([ACT-10]).

### Presentation and gesture options

Presentation and gestures are set with React Navigation's screen options. This package decides none of them. Below are the options from the [native stack documentation](https://reactnavigation.org/docs/native-stack-navigator/) that matter for Cancellation.

- `presentation` is the presentation style. Choose from `card`, `modal`, `transparentModal`, `containedModal`, `containedTransparentModal`, `fullScreenModal`, and `formSheet`. According to the documentation, a `fullScreenModal` cannot be dismissed with a gesture.
- `gestureEnabled: false` prevents dismissal by gesture. According to the documentation it is supported on iOS only.
- `headerBackVisible: false` or `headerShown: false` hides the header back button.
- Android's back button can be blocked by receiving `hardwareBackPress` from `BackHandler` in a screen and returning `true` ([React Navigation documentation](https://reactnavigation.org/docs/custom-android-back-button-handling/)).

Use React Navigation’s `usePreventRemove` on a registered screen. Confirm ordinary back actions and app resets, then dispatch the original action on acceptance.

```tsx
import { useNavigation, usePreventRemove } from "@react-navigation/native";

// Inside the editor
const navigation = useNavigation();
usePreventRemove(dirty, ({ data }) => {
  confirmDiscard(() => navigation.dispatch(data.action));
});
```

Screens the package removes itself, through a release requested with a completion, a Failure, releasing a call, or a restart, do not wait for confirmation. The app does not need to inspect `RESET` itself. The [sample editor](../../examples/journal/src/features/JournalFeature/components/Editor/hooks/useJournalDraft/useJournalDraft.ts) decides whether to save or discard a draft.

If other leave-prevention code blocks a forced release, the container is remounted with the routes to keep, and the next navigation is held until it is ready. The old container disconnects before the handler is called. Until it is remounted, `isReady()` is `false` and `getRootState()` and `getCurrentRoute()` return `undefined`. Local component state in other screens may also reset, so save anything you need to keep.

### Type registration

The library flattens each Flow's `ScreenList` and extends [React Navigation's](https://reactnavigation.org/docs/typescript/) global type `ReactNavigation.RootParamList`. The `RootNavigator` the app registers in [step 1](#1-register-the-screens) provides the real navigator kind, the screen options, and the types of ordinary screens. The library's exported `RootStackParamList` carries the routes and params of both declarations combined.

- Augment `FeatureList` once per app. Export new Features and Flows from their respective barrels.
- Ordinary screens take standard React Navigation props. A screen with no inputs may omit props.
- Declare `Note: NoteScreenParams` in `ScreenParams`, or use `Note: NoteScreenParams | undefined` for optional inputs. Routes exported without an input declaration default to `undefined`.
- `ScreenList["HomeFlow"]` contains that Flow’s route parameters. Referencing the root map from a screen’s own parameter definition creates a cycle.
- In `createFlow<{ input: Input; completed: Result }>()(options, entry)`, the first call fixes the payload types. The second infers screens, state, failures and successors. Omit unused fields. With neither payload, use `createFlow(options, entry)`. Use `FlowContextOf<typeof SomeFlow>` for a function receiving an existing Flow’s context.

As in the [home screen](#3-call-a-flow-from-a-screen), get `const navigation = useNavigation();` and then call `navigation.push("Note", { text: "Hello" })`. Omitting `text` or passing a number is a type error. `navigate` and `replace` get the same checks. Autocomplete offers every route in the root. To go to a screen of another Flow, call that Flow.

The library gives `useNavigation()`'s default return type stack methods only when `RootNavigator` is a stack. This type is based on screens inside the root stack. To use a nested navigator's own methods, or to narrow routes with `ScreenList["HomeFlow"]`, specify a concrete type with `useNavigation<T>()` in that screen. A type declaration adds no methods at runtime and does not change a screen's owner.

### Deep links

First decide whether it is acceptable to enter the screen itself. An existing notice screen can open directly from a URL, but an internal screen of a Flow that loads a post is not ready even when it receives only the post ID. Send the old address of such a screen to the Flow's entry point as well ([COMP-16]).

| Incoming address | What this example does |
| --- | --- |
| `/notice` | An ordinary screen. The router opens it by its registered path. |
| `/posts/42`, `/flows/posts/42` | Both call `PostViewFlow` with `{ postId: "42" }`. The Flow handles the lookup and the screen transitions. |
| `/posts`, `/flows/posts/` | The required input is missing, so no internal screen opens. |
| Any other address | Outside the paths the app reserves, it goes to the router. |

`onLink(url, application)` is called before the router turns a native URL into a screen. `application` is the context of the current ApplicationFlow execution (`FlowContextOf<typeof ApplicationFlow>`), so `prepare`, `state`, `navigation`, and the rest are available. Returning `true` synchronously ends handling of this URL; returning `false` leaves it to the router's `linking`. The app itself checks the domain, the path, and the required input. `prefixes` applies to URLs passed to the router. If you omit `linking`, returning `false` opens no screen. If `onLink` throws, `onError` receives the error under the ApplicationFlow's name and handling of that URL ends.

In the example below, `NoticeScreen.linking = "notice"` specifies only the notice screen's address. Post addresses are handled by `onLink`. An unconditional `reset` to home at app start could also remove a notice screen the router opened, so decide first whether to keep the initial route.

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

- In the example's static configuration, only ordinary screens such as `Notice` get `NoticeScreen.linking = "notice"`. In dynamic configuration, register only ordinary screens in `linking.config.screens`. `enabled: "auto"`, which creates a path for every screen, can expose internal screens as well. If the router has no screens to handle, omit `linking` and pass only `onLink`.
- The address that opened the app is read once per container. Addresses received while running go through the same handler. If the app or router receives a new address while the initial one is being read, the late initial address is ignored. Even when a Flow is started from the first address, navigation before the container is ready is deferred until it is. If there is asynchronous initialization, the ApplicationFlow decides when to call. The [sample app](../../examples/journal/src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts) keeps the last ID received during initialization in the `state` it creates for each execution, and starts reading after it receives the completion saying the list is ready.
- Specifying `linking.getInitialURL` and `linking.subscribe` uses those input sources. The default is React Native's [Linking](https://reactnative.dev/docs/linking). A URL excluded by `linking.filter` is handled by neither side. The ApplicationFlow does not subscribe to the same URL again.
- If you omit `onLink`, `linking` is passed through unchanged. `linking.enabled: false` turns off URL handling on both sides. This example covers native URL entry. In-app `navigate`, `Link`, and restoring a saved navigation state do not go through the URL handler. Do not open a Flow-only screen directly; call its Flow.
- The ApplicationFlow must handle Cancellation when the user leaves the reading screen ([COMP-15]). Register handlers suited to your service for other Failures. For how to open the app with a URL, see [native deep link setup](https://reactnavigation.org/docs/deep-linking/).

### Nested navigators

Nested navigators such as tabs or drawers also work. Ownership follows the rules in [Which Flow owns a screen](#which-flow-owns-a-screen).

- When a Flow opens the route holding a nested navigator, as in `navigation.navigate("Main", { screen: "Feed" })`, that route belongs to the Flow. The first route inside it has no previous route, so it belongs to the same Flow.
- The tab routes of a tab navigator follow one another, so all of them belong to the Flow of the route holding the tab navigator. Switching between tabs does not change ownership.
- If a different Flow must open a screen inside a nested navigator, have that Flow open it through its `navigation`. Opening it directly from a screen follows rule 2 and belongs to the previous route's Flow.
- Releasing a parent execution keeps child screens owned by another execution. `ForeignFlow` takes charge of the navigator containing those screens, and the navigator is removed when its last child screen is released.
- A nested navigator emptied by removing a released execution's routes loses its state. React Navigation then rebuilds it from its initial route.
- If a Flow `navigate`s to a tab that already exists in the tab navigator, only focus moves to that tab and no new route is created. That tab route keeps its original owner, and the Flow ends as Cancelled right away with no screen. To make a Flow own a tab screen, have it open a new route holding the tab navigator, such as `navigation.navigate("Main", { screen: "Profile" })`.
- On the first render, before the root knows the nested screen, `useFlow` follows parent navigators to find the owner. If no owner is found from the screen or any parent route, `FlowContractError` is thrown.

## Adding Flows to an existing app

An app already using React Navigation need not move everything at once. Connect the root navigation to Flows, then move features to Flows one at a time. The example below moves payment first in an app that has order screens. `AppStackParamList` is the type of the existing order routes. In static configuration, pass `StaticScreenProps` the screen input taken from this type. Use `useNavigation()` when you need `navigation`.

1. **Keep the existing screens.** The static configuration below leaves `Orders` and `OrderDetail` as they are. Register `RootNavigator` as in [step 1](#1-register-the-screens) and connect `createFlowNavigation(AppStack)` as in [step 6](#6-connect-the-root-navigation-to-the-flows). The ApplicationFlow opens no screen, so the initial order screen belongs to `ForeignFlow`.
2. **Move one feature to a Flow.** Put the `PaymentFlow` and screens from the [payment example](#61-biometric-authentication) in `PaymentFeature` and export this Feature from `features/index.ts`. The group `createFeature` builds registers the payment screens and hands them their execution.
3. **Call the Flow from an existing screen.** The existing pay button starts `PaymentFlow` with `start` on the call prepared by `useFlow(PaymentFeature.PaymentFlow)`.
4. **Repeat.** Every feature you move shrinks the existing screens. Finally, change the ApplicationFlow so it calls the first Flow.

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

An app that keeps dynamic configuration connects its existing `NavigationContainer` as in [step 6](#6-connect-the-root-navigation-to-the-flows). Add the new Feature's routes to the existing order routes. Register this stack's type as `RootNavigator`.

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

In dynamic configuration, each `Stack.Screen` is registered directly in JSX. For example, pass `PaymentFeature.screens.PaymentConfirm.screen` as the `component` of `PaymentConfirm`. Passing the original component directly skips the ownership check and `flow` injection. Take each screen's options from the corresponding entry in the group as well.

Keep the following in mind while migrating.

- Always receive the Failures of a Flow called from an existing screen with handlers. An unhandled Failure becomes a Failure of `ForeignFlow`, and every existing screen belonging to `ForeignFlow` is removed. The ApplicationFlow handles Cancellation; if no screens remain at that point, navigation returns to its initial state. Any other Failure rises to the ApplicationFlow and ends the app.
- Do not open a Flow's screen directly by route name from an existing screen. A screen opened that way cannot get the payment execution as its owner, so an error is raised when its ownership is checked.
- If an existing `linking` path points to a screen you moved into a Flow, delete that path and receive the URL through a route that opens the Flow, as in [Deep links](#deep-links).

## Recommended folder structure

The [sample app](../../examples/journal/README.md) keeps each Feature's Flows, screen registration, and internal components in one place. Some intermediate barrels and lower files are omitted in the tree below.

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

- `src/index.ts` is the app's only entry point. `AppContainer` handles the base setup such as the device environment and providers, and `App` connects the ApplicationFlow and the link handler to the navigator. `AppStack` combines each Feature's screens and sets the stack's shared options. `AppStack.type.ts` registers this navigator as `RootNavigator`.
- Put a folder per Feature under `features/`, and a folder per Flow in its `flows/`. Each Flow's `screens/` holds the screens that Flow opens.
- `EntryRow`, used by a single screen, lives in `JournalScreen/components/`. Move it to the Flow when several screens share it, to the Feature when several Flows share it, and to `src/` when several Features share it. Hooks and utilities follow the same rule. `Editor`, shared by writing and editing, lives in `JournalFeature/components/`, and `useJournalDraft`, used only by the editor, lives in `Editor/hooks/`.
- Keep the component, `Name.type.ts`, and `index.ts` together. Declare props and any route inputs in the type file. Prefix root module augmentations with `// Module augmentation`.
- Declare a Flow as `const Name = createFlow(...)` and export it with `export default Name;` at the bottom of the implementation file. Write components as `const` arrow functions. A unit's types live in `Name.type.ts` in the same folder, and describe the main type and the role of each property first.
- The `export default` of an implementation file is named in the `index.ts` beside it. A parent barrel gathers public modules with `export *`, so adding a named export to a module already connected does not require editing the parent barrel.
- Types shared by several Flows' contracts live in the Feature's type file. For example, `Entry`, which is both `ComposeFlow`'s completion value and `EditFlow`'s input, is defined in `JournalFeature.type.ts`. Outside code gets the feature and the type in one line: `import { JournalFeature, type Entry } from "@/features/JournalFeature"`. Storage formats and in-flight state stay inside their own unit.
- Each Feature's public barrel exports its Flows and public types. The root `features/index.ts` exports only the Features that go into `groups`. When calling from another Feature, use the target Feature's barrel directly. Going through the whole barrel would also load the calling Feature again.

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

## Examples

This is the code of the three use cases in [Chapter 6 of the specification](../../docs/en/06-example.md) ported to this package. Import statements, screen component details, and communication functions are omitted. Failure classes are assumed to be defined as in [Share Failure codes](#share-failure-codes). Register the Feature barrel in `FeatureList` and export each Flow’s screens from its screen barrel.

### 6.1 Biometric authentication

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

- `BiometricAuthenticateFlow` registers no `onFailed`. So `NotEnrolled`, `LockedOut`, and Cancellation rise unchanged to the caller ([COMP-14]).
- Dismissing the fingerprint sheet ends `FingerprintScanFlow` as Cancelled. The Cancellation passes through `BiometricAuthenticateFlow` to `PaymentFlow`'s Cancellation handler, and the user stays on the payment confirmation screen.
- This payment example leaves even the choice of authentication method to `BiometricAuthenticateFlow`. A caller that needs fingerprint authentication can call `FingerprintScanFlow` directly from another Feature as well.
- The payment request runs in the result handler of the `start` the screen opened, so the Promise the handler returns keeps the `PaymentFlow` execution that registered the handler alive until it settles.

### 6.3 Application startup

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

- `handoff.ApplicationMainFlow()` prepares a handoff. Pass it as the second argument to `complete` or `complete.release` on the same execution to start the successor ([COMP-5]). The runtime rejects a handoff prepared by another execution. Only targets declared in `successors` are available.
- Successor completions have no receiver by default. With compatible payloads, use `handoff.NextFlow(input, { forwardCompletion: true })` to forward the completion handler. For different payloads, supply a conversion function in place of `true`. For a target without input, pass `undefined` before the options ([COMP-6]).
- The handed-off `ApplicationMainFlow` is a child of `ApplicationFlow` in the execution tree. So this Flow's Failures are received by `ApplicationFlow`'s handlers. On `SessionExpired`, `restart()` restarts the app from the beginning, and any other Failure goes to `ErrorBoundaryFlow`.

### 6.4 Post upload

The compose screen only starts `PostUploadFlow` from `onUpload`. The upload request belongs to `PostUploadFlow`'s entry point. The Promise the entry point returns is tracked automatically, so once the request has started the execution stays alive until the Promise settles, even if the screen closes. Only a successful upload hands off to `PostViewFlow`.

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

- The `handedOff` property of the object `onCompleted` receives as its second argument says whether a handoff happened together with that completion. `postStore.prepend` updates the list the home screen subscribes to. If it handed off, the Successor Flow shows the post. Only when it did not hand off does the screen start `PostViewFlow` directly.
- If the handing-off execution has child calls in progress, `release: true` also cleans them up. For the Cancellation that cleanup causes, a registered handler takes priority, and otherwise the default handler accepts it. To keep a child running, close only the screens you need instead of releasing everything.
- Navigating back from `PostViewFlow` delivers a Cancellation to `HomeFlow`, its parent in the execution tree. `HomeFlow`'s Cancellation handler runs, and the user stays on home.

## Package source layout

The execution rules for Flows (calling, result delivery, and deciding when to end) live in [`packages/core`](../core) in the same repository. This package bundles that code when it is built, so an app installs this package alone. Below are the parts that connect to React Navigation.

```text
src
├── index.ts                         Public API
├── classes/
│   └── NavigationHost/              Connects routes to Flow executions
│       └── functions/
│           ├── bindNavigation.ts
│           ├── navigationState.ts
│           └── routeOwners.ts
├── components/
│   ├── ConnectedFlowScreen/         Subscribes to the current execution
│   └── ConnectedNavigationContainer/ Keeps the host alive while the app is mounted
├── contexts/
│   └── NavigationHostContext.ts     The NavigationHost read by useFlow and useScreenNavigation
├── functions/
│   ├── createFeature.ts             Gathers screens and public Flows from barrels
│   ├── createFlow.ts                Builds the entry and screen contexts without `this`
│   ├── createFlowNavigation.tsx     Connects the root navigation component to Flows
│   ├── flowContext.ts               Per-execution store of entry and screen contexts
│   └── ForeignFlow.ts               Internal Flow for routes that inherit no owner
├── hooks/
│   ├── useFlow/                     Prepares the Flow a screen calls
│   ├── useFlowLinks/                Passes native URLs to the app's handler and the router
│   ├── useOwner/                    Finds the Flow execution a screen belongs to
│   └── useScreenNavigation/            Tells ordinary leaving from execution release
└── types/                           Defines per-Flow screens, props, and global route types
```

The package exports `createFlow`, `createFeature`, `createFlowNavigation`, `useFlow` and `Failure`. Public types include `FlowNavigationProps`, `FlowContextOf`, `FlowScreenProps`, `FeatureList`, `FlowList`, `ScreenList`, `ScreenParams`, `RootStackParamList`.

## Rule mapping

Only the rules this package owns are listed. The implementation locations of the other rules are in [the rule mapping of `packages/core`](../core/README.en.md#rule-mapping). Paths are relative to `src/`.

| Rule | Implementation | How it is implemented |
| --- | --- | --- |
| [FEAT-1], [FEAT-4] | `functions/createFeature.ts` | Gathers public Flows and screens into a navigation group. Registering runs no Flow. |
| [ACT-1] | `classes/NavigationHost/`, `functions/ForeignFlow.ts`, `hooks/useOwner/` | One route belongs to one Flow execution. A route opened through a Flow's `navigation` belongs to that Flow. A route a screen opens directly follows the previous route's owner, or the owner of the route holding the navigator when there is no previous route. Any other route belongs to the live `ForeignFlow` execution, or to a new execution the ApplicationFlow calls if none exists. |
| [ACT-6] | `classes/NavigationHost/` | Routes and navigation queued before readiness keep their owner live. The binding does not track ordinary UI events or native calls. |
| [ACT-7], [ACT-9], [ACT-10] | `classes/NavigationHost/`, `hooks/useScreenNavigation/` | Removes a released Flow execution's routes with `resetRoot`, and restores the remaining routes if the removal is refused. A navigator keeps existing while child screens of another execution remain. |
| [FLOW-8], [FLOW-14] | `classes/NavigationHost/` | Notifies the runtime of routes the user removed. An execution that ends without a result counts as Cancelled. |
| [FLOW-10] | `classes/NavigationHost/` | Tells the runtime when a route leaves the state, so a Flow execution with nothing holding it ends. A navigation requested before readiness, and routes the `ForeignFlow` body takes charge of, are attached to that execution before the decision to end is made. |
| [FLOW-13] | `classes/NavigationHost/` | Removes a failed Flow execution's routes. |
| [FLOW-15] | `functions/createFlow.ts`, `functions/flowContext.ts` | Creates `state` once per execution so the entry point and screens share the same value. |
| [FLOW-18] | `components/ConnectedNavigationContainer/`, `classes/NavigationHost/`, `functions/ForeignFlow.ts` | As the execution environment, calls the ApplicationFlow once before the container is rendered. The `ForeignFlow` that takes routes no Flow opened is called by the ApplicationFlow execution. |
| [FLOW-20] | `classes/NavigationHost/`, `functions/createFlow.ts` | If a navigation deferred before readiness throws, that Flow execution emits a Crash. |
| [COMP-10] | `classes/NavigationHost/` | On restart, returns the container to its state at readiness. Routes are recreated with new keys so they belong to the new execution tree. |
| [COMP-14] | `classes/NavigationHost/`, `functions/ForeignFlow.ts` | Registers only a Cancellation handler when calling `ForeignFlow`. So any other Failure `ForeignFlow` emits bubbles up to the ApplicationFlow. |
| [COMP-16] | `hooks/useFlowLinks/`, `classes/NavigationHost/` | `onLink` calls the target Flow through the ApplicationFlow. Direct entry to an existing screen is left to the router. |

## Not implemented

- App-specific URL interpretation and input validation. Register ordinary screens' paths in `linking`, and interpret URLs that go to Flows in the app's `onLink`.
- Saving and restoring navigation state. A restored route belongs to `ForeignFlow`, and Flow executions are not restored.
- Tests. There are none yet.

## License

[MIT](../../LICENSE)
