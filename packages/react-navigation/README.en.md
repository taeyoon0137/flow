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

A Flow is a unit of functionality that serves one purpose ([FLOW-1]). Each task a user wants to accomplish, such as signing in, making a payment, or writing a post, gets its own Flow. Flows invoke one another to move the user through the app.

- **A Flow is a class.** Each subclass of `Flow` defines one Flow and declares its Contract ([FLOW-2]). The Contract specifies the input, the Completion value, the kinds and values of Failures the Flow can produce directly, and any permitted Successor Flows. Each Flow Invocation creates a new instance of the class. That instance represents one Flow Execution.
- **Screens belong to Flows.** When a Flow opens a screen through `this.navigation`, the screen belongs to that Flow Execution. Routes opened directly from screens inherit the preceding or enclosing route's owner. Initial screens and other routes without an owner belong to `ForeignFlow`. Screens registered by a Flow receive the execution as the `flow` prop. Existing screens can access it with `useFlow`.
- **An Outcome is either a Completion or a Failure.** A Flow calls `this.complete(value)` to produce a Completion or `this.fail(failure)` to produce a Failure ([FLOW-6]). The caller receives Outcomes through Handlers. A Live execution can produce multiple Completions. A later Failure follows the same Invocation’s failure-handling rules ([FLOW-12], [COMP-2]).
- **A Flow ends when it has no screens left, no code running, and no invoked Flow still running.** If it ends without producing an Outcome, the runtime treats it as having produced a Cancellation ([FLOW-14]). If work or child Invocations remain after the last screen closes, the execution stays Live.
- **The ApplicationFlow is the root of the app.** The Flow class you pass to the root navigation as `application` runs at startup and stays Live for the lifetime of the app ([FLOW-18]).
- **A Feature groups related Flows.** Other Features invoke Flows exported by its public barrel ([FEAT-1]).

The [specification](../../README.en.md) defines the terms and rules. You can follow this README without reading the specification first.

### What the app declares

| Task | App code | Package behavior |
| --- | --- | --- |
| Set up the app once | Set `groups: features` in `AppStack`, register it as `RootNavigator`, and pass `application` to the root returned by `createFlowNavigation(AppStack)`. | Starts the ApplicationFlow and manages route ownership and execution lifetimes. |
| Add a Feature | Create it with `Feature.from(flows)`, extend `FlowList` with the type of that barrel, and export the Feature from `features/index.ts`. | Combines the exported Flows and their screens into a navigator group. |
| Add a Flow | Define its input, Outcomes and `run()`. Export it from `flows/index.ts`. If it owns screens, connect its barrel with `static readonly screens = screens`. | Creates an execution per Invocation and handles Outcome delivery, Cancellation, Handoff and Release. |
| Add a screen | Extend `ScreenParams` in the screen’s `.type.ts` file and export the component through the `screens` barrel. For a Flow-owned screen, type its props with `FlowScreenProps<"HomeFlow", "Note">`. | Registers the screen and its options. For Flow-owned screens, it checks ownership, supplies `flow`, and merges route types into `ReactNavigation.RootParamList`. |

With the [static configuration](#1-register-the-screens), adding a screen requires no edits to `AppStack` or a global route list. The app decides which Failures to handle, which Flow to invoke for an external link, and how to persist data.

## Installation

```bash
pnpm add @taeyoon0137/flow-react-navigation @react-navigation/native
```

Follow the [React Navigation installation guide](https://reactnavigation.org/docs/getting-started) to set up React Navigation and your navigator of choice. The examples here use `@react-navigation/native-stack`.

This package requires `@react-navigation/native` 7.x (at least 7.5.3) and `react` 19.1.0 or later. We used `@react-navigation/native` 7.5.3, `react` 19.3.0, and `react-native` 0.88.2 for development and type checking.

## Getting started

Start with a blank React Native app. You'll build a home screen where the user can open a sheet to write a note. Saving opens the note on its own screen. Swiping down to dismiss the sheet leaves the user on the home screen. Each step includes the full code and explains how it fits into the app. The file paths follow the [recommended folder structure](#recommended-folder-structure). The examples use `@/` for `src/`. Configure this alias in TypeScript and the bundler. The Expo sample uses [tsconfig.json](../../examples/journal/tsconfig.json).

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
    │   ├── ApplicationFeature.type.ts
    │   ├── flows/ApplicationFlow/
    │   └── screens/LaunchScreen/
    └── HomeFeature/
        ├── HomeFeature.ts
        ├── HomeFeature.type.ts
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

`Feature.from` builds one React Navigation group from each Feature's barrel. `AppStack` passes the `features` namespace to `groups` once. This README uses React Navigation's static configuration (`createNativeStackNavigator({ groups })`) by default; [step 6](#6-connect-the-root-navigation-to-the-flows) covers the dynamic configuration. Flows open screens by their registered route names. The library registers each Flow’s screens in `ReactNavigation.RootParamList` automatically. The app registers its stack as `RootNavigator` once in `AppStack.type.ts`. Calling `useNavigation()` in a screen gives `navigate`, `push`, and `replace` the same checks for route names and params.

The navigator renders `Launch` first. No Flow opened the route the container renders, so it belongs to `ForeignFlow`, not to the Flow responsible for the screen (see [Which Flow owns a screen](#which-flow-owns-a-screen)). So don't use a screen that a Flow opens as the initial route. Give the navigator a dedicated launch screen instead. The first Flow replaces it with its own screen.

The public barrel at `@/features/HomeFeature` exports `HomeFeature` and all its Flows by name. Other Features use `import { HomeFeature } from "@/features/HomeFeature"` and invoke `HomeFeature.HomeFlow`. The `@/features` barrel re-exports just those same Feature objects, so `AppStack` can pass the entire barrel to `groups`. Callers can invoke `NoteComposeFlow` directly to collect text or start with `HomeFlow` to show the home screen first. Put guidance on the Flow class in `@remarks` and link related Flows with `@see`. Reserve `@deprecated` for APIs callers should stop using.

In each Feature’s type file, extend `FlowList` with the type of its `flows` barrel. Screens pass the exported Flow and route names to `FlowScreenProps`. They need no import of their own Flow.

Export each new Flow once from its Feature’s `flows/index.ts`. A Flow with screens references its own `screens` barrel in `static readonly screens`. `Feature.from(flows)` collects those screens into a single group. A screen’s route name and params alone cannot identify the expected Flow. The library uses the association to check the actual execution against the declared Flow when rendering the screen. Put ordinary screens such as `Launch` in the Feature’s `screens/` directory and pass them as the second argument to `Feature.from(flows, screens)`. Spreading both barrels into one object could overwrite a Flow with an ordinary screen of the same name. Each route name must be unique across the group.

Every screen has a `ScreenName.type.ts` file next to its component. Declare the route name and parameter type in `ScreenParams` there. Use `undefined` for a route without parameters. The screen’s `index.ts` names the component and re-exports its types with `export *`. The parent `screens/index.ts` re-exports the screen directory. The export name becomes the route name. For example, `export { default as Note } from "./NoteScreen"` registers `Note`. Route names must be unique across the stack. Keep `NoteEditor` in `NoteComposeScreen/components/` and out of the screen barrel.

```ts
// src/features/ApplicationFeature/screens/LaunchScreen/LaunchScreen.type.ts
export type LaunchScreenParams = undefined;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface ScreenParams {
    Launch: LaunchScreenParams;
  }
}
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
import type AppStack from "./AppStack";

export type AppStackType = typeof AppStack;

// Module augmentation
declare module "@react-navigation/native" {
  interface RootNavigator extends AppStackType {}
}
```

```ts
// src/apps/AppStack/index.ts
export { default as AppStack } from "./AppStack";

export type * from "./AppStack.type";
```

You'll create the other three screens in the next few steps.

### 2. Create a Flow that opens a screen

`HomeFlow` opens the home screen. Use `run()` to define what happens on invocation and `screens` to declare which screens the Flow opens. Omit `screens` for a Flow without screens.

- `name` identifies the Flow in error messages and reports. It defaults to the class name. Set it explicitly for a stable name after minification.
- `failures` lists the classes of Failures this Flow can produce directly. Omit it if there are none.
- `run()` is the body of the Flow. It runs once per Invocation.

Use `this.navigation` to access the app's navigation object. Any route you open through it belongs to this Flow Execution. As long as that route remains in the navigation state, `HomeFlow` stays Live ([ACT-6]). Since the home screen should be first in the stack, `HomeFlow` uses `reset` to replace the launch screen with the home screen. Using `navigate` would leave the launch screen underneath, so going back would take the user there.

```ts
// src/features/HomeFeature/flows/HomeFlow/HomeFlow.ts
import { Failure, Flow } from "@taeyoon0137/flow-react-navigation";

import * as screens from "./screens";

import { NoteComposeFlow } from "../NoteComposeFlow";

class HomeFlow extends Flow {
  static readonly screens = screens;

  protected run() {
    // Replaces the launch screen, so home is the first screen of the stack.
    this.navigation.reset({ index: 0, routes: [{ name: "Home" }] });
  }

  /** "Write" on the home screen. */
  write = this.action(() => {
    this.invoke(NoteComposeFlow, {
      onCompleted: (text) => this.navigation.navigate("Note", { text }),
      onFailed: [Failure.Cancelled.handle(() => {})], // stay on the home screen
    });
  });
}

export default HomeFlow;
```

`this.action` creates a callback for the screen inside the Flow. The button simply calls `onPress`. The work function receives its `AbortSignal` first and then any arguments from the screen. The callback keeps `this` and ignores events after Termination.

### 3. Access the Flow from a screen

The `flow` prop in `FlowScreenProps<"HomeFlow", "Home">` is the execution that opened this home screen. The Write button calls `homeFlow.write`. The Read example button uses `useNavigation()` to open `Note` directly within the same Flow. The library checks ownership with `useFlow` before rendering. If the owning execution is outside `HomeFlow`, the library throws `FlowContractError`.

```ts
// src/features/HomeFeature/flows/HomeFlow/screens/HomeScreen/HomeScreen.type.ts
import type { FlowScreenProps } from "@taeyoon0137/flow-react-navigation";

export type HomeScreenProps = FlowScreenProps<"HomeFlow", "Home">;

export type HomeScreenParams = undefined;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface ScreenParams {
    Home: HomeScreenParams;
  }
}
```

```tsx
// src/features/HomeFeature/flows/HomeFlow/screens/HomeScreen/HomeScreen.tsx
import { useNavigation } from "@react-navigation/native";
import { Button, View } from "react-native";

import type { HomeScreenProps } from "./HomeScreen.type";

const HomeScreen = ({ flow: homeFlow }: HomeScreenProps) => {
  const navigation = useNavigation();

  return (
    <View style={{ padding: 16 }}>
      <Button title="Write" onPress={homeFlow.write} />
      <Button title="Read example" onPress={() => navigation.push("Note", { text: "Hello" })} />
    </View>
  );
};

export default HomeScreen;
```

Pass the values a screen displays as route params. React doesn't track fields on a Flow instance as state, so changing a field won't trigger a re-render.

The screen barrel exports `NoteScreen` as `Note`. In its type file, add the params for `Note` to `ScreenParams`. Once you select `"HomeFlow"` in `FlowScreenProps`, the second argument accepts only `"Home"` and `"Note"`, the routes exported by that Flow.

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

Writing a note has a purpose of its own, so give it a separate Flow. `NoteComposeFlow` takes no input (`void`) and returns the note text (`string`) as its Completion value. These two type arguments define its Contract. The caller only needs to know the Contract. `NoteComposeFlow` decides which screen to use for writing the note.

```ts
// src/features/HomeFeature/flows/NoteComposeFlow/NoteComposeFlow.ts
import { Flow } from "@taeyoon0137/flow-react-navigation";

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
class NoteComposeFlow extends Flow<void, string> {
  static readonly screens = screens;

  protected run() {
    this.navigation.navigate("NoteCompose");
  }

  save = this.action((_, text: string) => this.complete(text, { release: true }));
}

export default NoteComposeFlow;
```

`NoteEditor` only calls `onSave(text)`. `NoteComposeFlow.save` decides when to complete and release the screen. With `release: true`, the runtime closes all of this Flow's screens after delivering the Completion. Without that option, the sheet stays in the stack and the user can return to it.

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

export type NoteComposeScreenParams = undefined;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface ScreenParams {
    NoteCompose: NoteComposeScreenParams;
  }
}
```

```tsx
// src/features/HomeFeature/flows/NoteComposeFlow/screens/NoteComposeScreen/NoteComposeScreen.tsx
import { NoteEditor } from "./components";

import type { NoteComposeScreenProps } from "./NoteComposeScreen.type";

const NoteComposeScreen = ({ flow: noteComposeFlow }: NoteComposeScreenProps) => {
  return <NoteEditor onSave={noteComposeFlow.save} />;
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
import { Feature } from "@taeyoon0137/flow-react-navigation";

import * as flows from "./flows";

const HomeFeature = Feature.from(flows);

export default HomeFeature;
```

```ts
// src/features/HomeFeature/HomeFeature.type.ts
import type * as flows from "./flows";

type HomeFlows = typeof flows;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface FlowList extends HomeFlows {}
}
```

```ts
// src/features/HomeFeature/index.ts
export { default as HomeFeature } from "./HomeFeature";
export type * from "./HomeFeature.type";
export * from "./flows";
```

`HomeFlow.write` from step 2 uses `this.invoke` to start `NoteComposeFlow` and register Handlers for its Outcomes. `onCompleted` receives the Completion and opens the note screen. `onFailed` holds the Failure Handlers in registration order. The Handler registered with `Failure.Cancelled.handle(...)` takes no action on Cancellation, so the user stays on the home screen. If no Handler matches a Failure, the calling Flow produces that same Failure as its own ([COMP-14]).

### 5. Create the ApplicationFlow

The ApplicationFlow runs at startup. It invokes the app's first Flow and stays Live for the lifetime of the app. No other Flow can invoke the ApplicationFlow ([FLOW-18]).

```ts
// src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts
import { Flow } from "@taeyoon0137/flow-react-navigation";

import { HomeFeature } from "@/features/HomeFeature";

class ApplicationFlow extends Flow {
  protected run() {
    this.invoke(HomeFeature.HomeFlow);
  }
}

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
import { Feature } from "@taeyoon0137/flow-react-navigation";

import * as flows from "./flows";
import * as screens from "./screens";

const ApplicationFeature = Feature.from(flows, screens);

export default ApplicationFeature;
```

```ts
// src/features/ApplicationFeature/ApplicationFeature.type.ts
import type * as flows from "./flows";

type ApplicationFlows = typeof flows;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface FlowList extends ApplicationFlows {}
}
```

```ts
// src/features/ApplicationFeature/index.ts
export { default as ApplicationFeature } from "./ApplicationFeature";
export type * from "./ApplicationFeature.type";
export * from "./flows";
```

```ts
// src/features/index.ts
export { ApplicationFeature } from "./ApplicationFeature";
export { HomeFeature } from "./HomeFeature";
```

### 6. Connect the root navigation to the Flows

Call `createFlowNavigation(AppStack)` once at module scope and render the returned component at the root of the app. For a static navigator, the function calls `createStaticNavigation` internally. It also accepts an existing navigation component. When it first mounts, it invokes the Flow passed to `application` once, before it renders the container. From then on, it tracks which Flow Execution owns each route. See [Which Flow owns a screen](#which-flow-owns-a-screen) for how a new route gets its owner. When the user leaves a Flow's last route and the Flow has no code running and no invoked Flow still running, the Flow ends ([Back navigation and Cancellation](#back-navigation-and-cancellation)).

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

Use the name registered by your native target in place of `Notes`. For Expo, see the [sample entry](../../examples/journal/src/index.ts).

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

The component you get back takes the props of the component it wraps, such as `theme`, `linking`, `fallback`, `onReady`, and `onStateChange`, and passes them on. `onReady` and `onStateChange` are called after the Flows have seen the routes. It doesn't take `ref`, because it connects its own. Omit both `linking` and `onLink` to turn off deep links. See [Deep links](#deep-links) for how to use them.

Apps with the dynamic configuration pass React Navigation's `NavigationContainer` and put their navigator inside as children. TypeScript checks screen names in `linking.config` against `RootStackParamList` too.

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

When you open the app, `ApplicationFlow` invokes `HomeFlow`, which replaces the launch screen with the home screen.

- **Tap Write.** `HomeFlow` invokes `NoteComposeFlow`, which opens the sheet.
- **Tap Save.** `NoteComposeFlow` produces a Completion, and the `onCompleted` Handler in `HomeFlow` opens the note screen. With `release: true`, the runtime removes the sheet's route only after it delivers the Completion.
- **Dismiss the sheet without saving.** Once the sheet's route leaves the navigation state, `NoteComposeFlow` has no screens left. It hasn't produced an Outcome, so it ends with a Cancellation. The Cancellation Handler in `HomeFlow` runs, leaving you on the home screen.

## App-wide configuration

Configure these behaviors in one place so you don't have to update each call site.

| Concern | Where to configure it | Effect |
| --- | --- | --- |
| Startup Flow | Root navigation's `application` prop | The selected Flow becomes the ApplicationFlow, the root of the app. |
| Error reporting | Root navigation's `onError` prop | Receives errors from code the runtime runs. |
| Abnormal app termination | Root navigation's `onApplicationTerminated` prop | Receives any Failure that reaches the ApplicationFlow and goes unhandled. |
| Screen groups | `groups: features` in `AppStack` | Registers the screens exported by each Feature. |
| Presentation | Stack or Feature `screenOptions` and screen `options` | Applies shared defaults and individual screen overrides. |
| Kinds of Failures | Public barrel in `src/failures/` | Gives each Failure a consistent meaning and value type across the app. |
| Unhandled Failures and Crashes | Handlers in the ApplicationFlow | Handles Failures that reach the ApplicationFlow. |
| External entry | `onLink` or a long-lived subscription | Native URLs go through `onLink`. A Flow can also subscribe to push notifications and invoke the appropriate Flow. |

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

- `application` takes a Flow class that requires no input. The component reads it once on mount. Later changes do not start a new execution. Unmounting the root releases the execution tree and its subscriptions.
- `onError` receives errors thrown by `run()`, an Outcome Handler, or a callback created with `this.action`, including rejections of promises they return. The `flow` field is the `name` of the Flow that threw the error. That Flow produces a Crash (`Failure.Crashed`) with the error as its value ([FLOW-20]). So `onError` only reports, and the runtime doesn't rethrow the error. If you omit `onError`, the error is available only through the Crash.
- `onApplicationTerminated` receives any Failure the ApplicationFlow leaves unhandled. By the time the callback runs, the app has terminated ([FLOW-19], [COMP-15]). If you omit this prop, an `ApplicationTerminatedError` is thrown outside the runtime's call stack.
- You can change either callback on each render. The root navigation always calls the latest version.

### Screen registration and shared options

Set individual [screen options](https://reactnavigation.org/docs/screen-options/) directly on the component, as in `NoteComposeScreen.options`. `Feature.from` registers each screen with its options. Add `screenOptions` to apply common settings to every screen in the group.

```ts
// src/features/HomeFeature/HomeFeature.ts
import { Feature } from "@taeyoon0137/flow-react-navigation";

import * as flows from "./flows";

const HomeFeature = {
  ...Feature.from(flows),
  screenOptions: { headerBackButtonDisplayMode: "minimal" },
} as const;

export default HomeFeature;
```

### Share Failure codes

Define a subclass of `Failure` for each kind of Failure ([FLOW-7]). The type argument specifies the type of value the Failure carries. Omit it if the Failure carries no value. Set `code` explicitly to give the Failure a stable name in logs and error messages, since minifiers can rename classes. Import the same Failure class across Flows to keep its meaning and value type consistent. This barrel exports `SessionExpired`, which carries no value, alongside two similarly defined Failures, `UploadRejected` (`{ reason: string }`) and `LockedOut` (`{ retryAfterSeconds: number }`).

```ts
// src/failures/SessionExpired/SessionExpired.ts
import { Failure } from "@taeyoon0137/flow-react-navigation";

/**
 * ### SessionExpired
 *
 * The server ended the session. The user must sign in again.
 */
class SessionExpired extends Failure {
  readonly code = "SessionExpired";
}

export default SessionExpired;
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

A Flow can directly produce only the Failures it lists in `failures`. Passing an unlisted Failure to `fail` throws an error. Omit Cancellation (`Failure.Cancelled`) and Crash (`Failure.Crashed`) from the list because both are predefined ([FLOW-8], [FLOW-20]). A Handler matches a Failure by class, including subclasses. You can group related Failures under an intermediate class to handle them together.

### Catch unhandled Failures and Crashes in the ApplicationFlow

Unhandled Failures and Crashes from invoked Flows bubble ([COMP-14]). Those from Successor Flows stop at the parent ([COMP-7]). The ApplicationFlow receives only the Failures that reach it. Leaving one unhandled ends the app ([COMP-15]).

```ts
// src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts
import { Failure, Flow } from "@taeyoon0137/flow-react-navigation";

import { SessionExpired } from "@/failures";
import { ErrorFlow } from "../ErrorFlow";
import { MainFlow } from "../MainFlow";

class ApplicationFlow extends Flow {
  protected run() {
    this.invoke(MainFlow, {
      // Handle failures that reach this invocation, including Crashes.
      onFailed: [
        SessionExpired.handle(() => this.restart()),
        Failure.Crashed.handle(() => this.invoke(ErrorFlow, { input: { code: "Unexpected" } })),
        Failure.handle((failure) => this.invoke(ErrorFlow, { input: { code: failure.code } })),
      ],
    });
  }
}

export default ApplicationFlow;
```

- The runtime checks Handlers in array order and runs only the first match. Put `Failure.handle(...)` last because it matches every Failure.
- `this.restart()` requests a Restart. The runtime discards all running Flows, restores the container to its initial state, and starts the ApplicationFlow again ([COMP-10]).
- Any Failure that still goes unhandled terminates the app and goes to `onApplicationTerminated`.

## Working with React Navigation

React Navigation decides whether to reuse a route or create one. This package connects each new route to a Flow Execution and removes the route when the execution releases the screen. Set `onLink` to send external URLs to Flows.

### Which Flow owns a screen

Each route in the navigation state belongs to one Flow Execution ([ACT-1]). The package determines ownership when the route first appears in the navigation state. Updating params on the same route key preserves the owner.

1. When a Flow creates a new route through `this.navigation`, that Flow owns the route.
2. When a screen opens a route directly through React Navigation, for example with `useNavigation` or `Link`, the new route belongs to the same Flow as the immediately preceding route in that navigator.
3. If there is no preceding route, the new route belongs to the same Flow as the route that contains the navigator. This applies to the first route in a nested navigator.
4. If none of these rules apply, the route belongs to an execution of `ForeignFlow`, which this package provides. This covers the initial route the container renders, the first route `linking` opens from a URL, routes restored with `initialState`, and existing screens not yet moved into Flows. The route joins the Live `ForeignFlow` Execution if there is one; otherwise the ApplicationFlow invokes a new one for it.

A route React Navigation's `linking` opens from a URL wasn't opened by a Flow either, so rule 2 or 3 applies to it. If the preceding route or the route that contains the navigator belongs to a Flow, the new route belongs to that Flow; if it belongs to `ForeignFlow`, so does the new route. A route a screen opens directly from the initial route also belongs to `ForeignFlow`, by rule 2. If a Flow navigates through `this.navigation` right after a screen opens a route, the screen's route still follows rule 2; it doesn't belong to that Flow. A route created with `preload` gets its owner when it enters the navigator's `routes`. If the screen renders earlier, `useFlow` may be unable to find its owner.

A screen that belongs to `ForeignFlow` can get that execution with `useFlow(ForeignFlow)` and invoke other Flows through it. This is how screens not yet moved into Flows invoke Flows (see [Adding Flows to an existing app](#adding-flows-to-an-existing-app)). Before the first render the ApplicationFlow invokes `ForeignFlow` to wait for the first unowned route. When its last route is gone and it has no pending work or child Invocations, it ends without an Outcome and produces a Cancellation. The ApplicationFlow handles this Cancellation by preparing a new execution for future screens. If a Flow invokes `ForeignFlow` itself, that execution receives no route, so it ends right away with a Cancellation. Any Failure of `ForeignFlow` other than a Cancellation goes up to the ApplicationFlow and terminates the app ([COMP-15]).

The ApplicationFlow starts before the container first renders. So the initial route's screen can call `useFlow(ForeignFlow)` on its first render. Calling `useFlow` on a screen while the ApplicationFlow isn't running, such as after the app has terminated, throws an error. After a Restart ([COMP-10]), the routes of the initial state are recreated as new routes and belong to a new `ForeignFlow` Execution.

The initial route belongs to `ForeignFlow` because no Flow opened it. Calling `navigate` again with the same name won't create a route. In React Navigation 7, `navigate` stays on the current screen if it already has focus. For this reason, avoid using a screen that a Flow opens as the initial route. As in [step 1](#1-register-the-screens), use a dedicated launch screen and have the first Flow replace it with `reset`.

A route keeps its Flow Execution Live as long as it remains in the navigation state ([ACT-6]). Navigation requests made through `this.navigation` wait until the container is ready. The Flow stays Live while a request is pending. If a pending request throws once the container is ready, the Flow produces a Crash and `onError` receives the error, just as if the Flow had navigated after the container was ready ([FLOW-20]). The other pending requests still run.

### Screens a Flow did not open directly

| Situation | Ownership and handling |
| --- | --- |
| An initial or legacy screen owned by `ForeignFlow` starts a feature | Call `invoke` on the execution returned by `useFlow(ForeignFlow)`. Register Cancellation and Failure Handlers at the call site. |
| A screen in a Flow opens an ordinary screen through the router | Ownership follows the preceding or enclosing route. The owner can be a Flow other than `ForeignFlow`. |
| An external URL targets a Flow's internal screen | Validate the required input in [the link handler](#deep-links) and invoke the Flow at its entry point. |
| A direct or restored route belongs to the wrong Flow | The library throws `FlowContractError` before passing `flow`. Exclude that screen from restoration and invoke the Flow with the required input. |

Existing screens that do not inherit an owner share one `ForeignFlow` Execution. An unhandled Failure from an invoked Flow causes `ForeignFlow` to fail and releases all of its screens. The ApplicationFlow handles Cancellation. Other Failures reaching it end the app ([COMP-15]). The [migration example](#adding-flows-to-an-existing-app) handles failures locally to keep the order screen open.

### `this.navigation` and `useNavigation`

| | `this.navigation` (in a Flow) | `useNavigation()` (in a screen) |
| --- | --- | --- |
| When to use it | Open a screen owned by the Flow. The Flow decides what to show next. | Push a screen belonging to the same execution or call `setOptions` to change the header. |
| Who owns the new route | The Flow that opened it | Checks the preceding route, the enclosing route, then `ForeignFlow`. |
| After the Flow ends | Calling a method that changes routes (`navigate`, `push`, `replace`, `navigateDeprecated`, `preload`, `setParams`, `replaceParams`, `goBack`, `reset`, `dispatch`, or `resetRoot`) throws a `ReleasedError`. | React Navigation works as usual. |

Don't open another Flow's screen directly by route name from the current screen. A valid route name and params do not guarantee that the route belongs to an execution of the intended Flow. If the owner does not match, the library throws an error before passing the `flow` prop. To start a different task, have the screen call a method on its own Flow. That Flow can then invoke the next Flow with `this.invoke`.

Calling `replace` or `reset` through the screen's `useNavigation()` can remove the current route, so the new route may inherit a different owner. Use the Flow’s `this.navigation.replace` or `this.navigation.reset` to preserve ownership when replacing screens.

When `navigate` reuses a route, that route keeps its owner even if its params change. For a separate payment screen per order, use `this.navigation.push("PaymentConfirm", { orderId })` as in the [payment example](#61-biometric-authentication). A stack can reuse a route when `getId` returns the same ID. Choose distinct IDs for independent executions. The binding preserves the router's navigation semantics.

### Back navigation and Cancellation

Except for the ApplicationFlow, a Flow Execution ends when none of the following remain ([FLOW-10]).

- Work in `run()`, an Outcome Handler, or a `this.action` callback, including the promises they return. Detached work in an ordinary method is not tracked.
- Routes that belong to the Flow and are still in the navigation state.
- Other Flows that this Flow invoked and that are still running.

It makes no difference how the user removes a route. They can tap the back button in the header, swipe back on iOS, drag a sheet down, or press Back on Android. According to the React Navigation documentation, Android's Back button calls `goBack()`.

When the route leaves the navigation state, the Flow ends if nothing on the list remains. If the Flow has never produced an Outcome, the runtime treats it as having produced a Cancellation (`Failure.Cancelled`) and delivers it to the caller's `onFailed` Handlers ([FLOW-8], [FLOW-14]).

- If the user leaves one of several screens in a Flow, the Flow continues as long as another route remains.
- A Flow that has produced a Completion receives no automatic Cancellation when its last screen closes. It ends once there is no remaining work or child Invocation.
- Failure Handlers run after the failed Flow’s routes have been removed ([FLOW-13]). With `release: true`, `complete` calls the Completion Handler before removing routes ([ACT-9]). The runtime does not wait for an asynchronous Handler to finish. Calling `release()` on the invocation handle removes the routes of the invoked execution and its successors ([ACT-10]).

### Presentation and gesture options

Use React Navigation's screen options to control presentation and gestures. This package adds no settings of its own. Several options in the [native stack documentation](https://reactnavigation.org/docs/native-stack-navigator/) affect how users can trigger a Cancellation.

- `presentation` sets the presentation style. Choose from `card`, `modal`, `transparentModal`, `containedModal`, `containedTransparentModal`, `fullScreenModal`, and `formSheet`. According to the documentation, users can't dismiss a `fullScreenModal` with a gesture.
- `gestureEnabled: false` disables gestures for dismissing the screen. The documentation lists this option as iOS only.
- `headerBackVisible: false` or `headerShown: false` hides the back button in the header.
- To disable the Android back button, use `BackHandler` in the screen to listen for `hardwareBackPress` and return `true` from the listener (see the [React Navigation documentation](https://reactnavigation.org/docs/custom-android-back-button-handling/)).

To protect unsaved changes, import `usePreventRemove` from this package. It takes the same arguments as React Navigation’s hook of the same name. The callback runs when a back action or an app-requested `reset` would remove this screen. Dispatch the original action if the user agrees to leave. Here the app provides the `confirmDiscard` dialog.

```tsx
import { useNavigation } from "@react-navigation/native";
import { usePreventRemove } from "@taeyoon0137/flow-react-navigation";

// Inside the editor
const navigation = useNavigation();
usePreventRemove(dirty, ({ data }) => {
  confirmDiscard(() => navigation.dispatch(data.action));
});
```

The package skips the prompt when removing screens on Release with Completion, Failure, release of an Invocation, or Restart. The app never needs to inspect action types. The [sample editor](../../examples/journal/src/features/JournalFeature/components/Editor/hooks/useJournalDraft/useJournalDraft.ts) decides whether to save or discard a draft.

If another guard blocks a forced removal, the binding remounts the navigation container with the retained routes and queues navigation until ready. The binding disconnects the old container before invoking handlers. Until the replacement mounts, `isReady()` returns `false` and both `getRootState()` and `getCurrentRoute()` return `undefined`. Remounting can reset component-local state. Persist important changes outside the screen.

### Type registration

The library flattens the per-Flow `ScreenList` into [React Navigation](https://reactnavigation.org/docs/typescript/)’s global `ReactNavigation.RootParamList`. The `RootNavigator` the app registers in [step 1](#1-register-the-screens) supplies the navigator kind, screen options, and ordinary routes. The library exports `RootStackParamList` with the routes and params from both declarations.

- Extend `FlowList` with `typeof flows` once per Feature as shown in [step 4](#4-invoke-another-flow). Export new Flows from `flows/index.ts`. Flow names must be unique within the app.
- Ordinary screens such as `Launch` also extend `ScreenParams` in their own type file, here `LaunchScreen.type.ts`. The ordinary screens passed as the second argument to `Feature.from` appear only in the stack.
- Omitting a screen from `ScreenParams` produces a type error at `Feature.from`. Use `undefined` for no parameters and `NoteScreenParams | undefined` when the caller may omit the entire params object. Declaring a type without exporting its component creates no route.
- `ScreenList["HomeFlow"]` includes only routes present in both HomeFlow’s screen barrel and `ScreenParams`. `Home` takes no params and `Note` requires `NoteScreenParams`. `FlowScreenProps<"HomeFlow", "Note">` determines the route name, `route.params` and execution type together. Reading a screen’s own props from the inferred root list while defining them creates a circular dependency.

As in the [home screen](#3-access-the-flow-from-a-screen), call `const navigation = useNavigation();` and then `navigation.push("Note", { text: "Hello" })`. Omitting `text` or passing a number produces a type error. The same checks apply to `navigate` and `replace`. Autocomplete lists all root routes. To reach a different Flow’s screen, invoke that Flow.

The library adds stack methods to the default return type of `useNavigation()` only when `RootNavigator` is a stack. The default describes a screen inside that root stack. Use `useNavigation<T>()` for methods specific to a nested navigator or to restrict routes to `ScreenList["HomeFlow"]`. Type declarations neither add methods at runtime nor change which Flow owns a route.

### Deep links

Decide which screens are valid entry points. A URL can open an existing notice screen directly. An internal post screen needs the state prepared by its Flow, even if a URL contains a post ID. Route old links to that screen through the Flow's entry point too ([COMP-16]).

| Incoming path | Behavior in this example |
| --- | --- |
| `/notice` | The router opens the registered ordinary screen. |
| `/posts/42`, `/flows/posts/42` | Both invoke `PostViewFlow` with `{ postId: "42" }`. The Flow loads the post and opens its screen. |
| `/posts`, `/flows/posts/` | Required input is missing. Keep the internal screen closed. |
| Other paths | Pass paths outside the reserved namespaces to the router. |

`onLink(url, application)` runs before the router turns a native URL into a screen. `application` is the current ApplicationFlow Execution, including the typed methods defined on that class. Return `true` synchronously to consume the URL, or `false` to pass it to the router's `linking` configuration. Check the domain, path, and required input in your app. The router applies `prefixes` to URLs it receives. Without `linking`, returning `false` opens no screen. If `onLink` throws, `onError` receives the error with the ApplicationFlow's name and processing stops for that URL.

This example sets `NoticeScreen.linking = "notice"` for notices and handles post URLs in `onLink`. An unconditional `reset` to home at startup can replace a notice opened by the router. Decide when to preserve the initial route.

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
          application.invoke(PostFeature.PostViewFlow, {
            input: { postId },
            onFailed: [Failure.Cancelled.handle(() => {})],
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

- In this static example, set `NoticeScreen.linking = "notice"` only on ordinary screens such as `Notice`. In a dynamic setup, register only ordinary screens in `linking.config.screens`. Generating paths with `enabled: "auto"` may expose internal screens. If no routes need links, omit `linking` and pass only `onLink`.
- The container reads the launch URL once. Subsequent URLs go through the same handler. A Flow started by a launch URL can request navigation before the container is ready. Its request waits for readiness. When startup is asynchronous, the ApplicationFlow decides when to invoke the target. The [sample app](../../examples/journal/src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts) retains the last requested ID until the library signals readiness with a Completion. If a new URL reaches the app or router while the initial lookup is pending, the late startup URL is ignored.
- Supply `linking.getInitialURL` and `linking.subscribe` to use a custom source. The default is React Native's [Linking](https://reactnative.dev/docs/linking). URLs excluded by `linking.filter` reach neither handler. Avoid subscribing to the same URLs again in the ApplicationFlow.
- Omit `onLink` to pass `linking` through unchanged. Setting `linking.enabled` to `false` disables both paths. This example handles incoming native URLs. Internal `navigate` calls, `Link` components, and restored navigation state bypass the URL handler. Invoke the Flow to reach its internal screens.
- Handle Cancellation in the ApplicationFlow when the user backs out of the post ([COMP-15]). Register additional Failure Handlers as needed. See [native deep linking setup](https://reactnavigation.org/docs/deep-linking/) to configure the app.

### Nested navigators

Nested navigators such as tabs and drawers follow the rules in [Which Flow owns a screen](#which-flow-owns-a-screen).

- When a Flow opens a route that contains a nested navigator, as in `this.navigation.navigate("Main", { screen: "Feed" })`, the Flow owns that route. It also owns the first route inside the navigator because that route has no predecessor.
- In a tab navigator, each tab route after the first inherits ownership from the preceding route. All tabs therefore belong to the Flow that owns the route containing the tab navigator. Switching tabs doesn't change ownership.
- If a different Flow needs to open a screen inside a nested navigator, have that Flow open it through `this.navigation`. Opening it directly from a screen gives ownership to the preceding route's Flow under rule 2.
- Releasing a parent preserves nested screens owned by other executions. `ForeignFlow` holds the remaining navigator until its last nested screen is released.
- If removing the routes of released Flow Executions leaves a nested navigator empty, the navigator loses its state. React Navigation then rebuilds it from its initial route.
- If a Flow calls `navigate` to a tab that already exists in a tab navigator, only the focus moves to that tab and no new route is created. The tab route keeps its owner, and the Flow ends right away with a Cancellation because it has no screen. To have a Flow own the tab screens, have that Flow open a new route that contains the tab navigator, as in `this.navigation.navigate("Main", { screen: "Profile" })`.
- Until the root sees the first nested screen, `useFlow` looks up the enclosing route through its parent navigator. If neither route has an identifiable owner, it raises `FlowContractError`.

## Adding Flows to an existing app

If your app already uses React Navigation, you can migrate incrementally. Connect the root navigation to the Flows, then move one task at a time into a Flow. In this example, the app already has an order screen, and payment is the first task to move. `AppStackParamList` holds the existing order routes. For static configuration, pass the route’s entry from that list to `StaticScreenProps`. Use `useNavigation()` to access navigation.

1. **Keep the existing screens.** The static configuration below retains `Orders` and `OrderDetail`. Register `RootNavigator` as in [step 1](#1-register-the-screens) and connect `createFlowNavigation(AppStack)` as in [step 6](#6-connect-the-root-navigation-to-the-flows). The ApplicationFlow opens no screens yet, so the initial order screen belongs to `ForeignFlow`.
2. **Move one task into a Flow.** Put `PaymentFlow` and its screens from the [payment example](#61-biometric-authentication) in `PaymentFeature`. Export this Feature from `features/index.ts`. The group created by `Feature.from` registers the payment screens and supplies their execution.
3. **Invoke the Flow from an existing screen.** The existing Pay button gets the execution with `useFlow(ForeignFlow)` and calls its `invoke` to invoke `PaymentFlow`.
4. **Repeat.** Each step leaves fewer screens to migrate. Once you've moved them all, have the ApplicationFlow invoke the first Flow, and remove the screens that call `useFlow(ForeignFlow)`.

```ts
// src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts
import { Flow } from "@taeyoon0137/flow-react-navigation";

class ApplicationFlow extends Flow {
  // The order screens start under ForeignFlow.
  protected run() {}
}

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

import { Failure, ForeignFlow, useFlow } from "@taeyoon0137/flow-react-navigation";

import { PaymentFeature } from "@/features/PaymentFeature";

import type { OrderDetailScreenProps } from "./OrderDetailScreen.type";

const OrderDetailScreen = ({ route }: OrderDetailScreenProps) => {
  // This route inherits the owner of the initial Orders screen.
  const foreignFlow = useFlow(ForeignFlow);
  const pay = () =>
    foreignFlow.invoke(PaymentFeature.PaymentFlow, {
      input: { orderId: route.params.orderId },
      onFailed: [Failure.handle(() => {})], // back on the order screen either way
    });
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

If you keep the dynamic configuration, connect your existing `NavigationContainer` as in [step 6](#6-connect-the-root-navigation-to-the-flows). Combine the existing order routes with the Feature routes and register this stack’s type as `RootNavigator`.

```ts
// src/apps/AppStack/AppStack.type.ts (alongside AppStackParamList)
import type { StaticParamList } from "@react-navigation/native";
import type * as features from "@/features";

export type FeatureRoutes = StaticParamList<{ config: { groups: typeof features } }>;
```

```ts
// src/apps/AppStack/AppStack.ts (dynamic configuration)
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import type { AppStackParamList, FeatureRoutes } from "./AppStack.type";

const AppStack = createNativeStackNavigator<AppStackParamList & FeatureRoutes>();

export default AppStack;
```

With dynamic configuration, register each `Stack.Screen` in JSX. For example, pass `PaymentFeature.screens.PaymentConfirm.screen` as the `component` for `PaymentConfirm`. Passing the original component skips the ownership check and the `flow` prop. Read any screen options from the same group entry.

Keep these rules in mind during the migration.

- Handle every Failure from a Flow invoked from an existing screen. An unhandled Failure becomes a Failure of `ForeignFlow`, and every existing screen that belongs to `ForeignFlow` is removed. The ApplicationFlow handles Cancellation. If no screens remain, navigation returns to its initial state. Any other Failure goes up to the ApplicationFlow and terminates the app.
- Don't open a Flow's screen directly by route name from an existing screen. The new route has no payment execution to inherit, so the ownership check fails.
- If an existing `linking` path points to a screen you moved into a Flow, remove the path and take that URL by opening a Flow, as in [Deep links](#deep-links).

## Recommended folder structure

The [sample app](../../examples/journal/README.en.md) keeps each Feature's Flows, screen registration and private components together. The following layout omits intermediate barrels and some files inside directories.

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
    │   ├── flows/ApplicationFlow/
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

- Use `src/index.ts` as the only application entry. `AppContainer` configures the device environment and providers. `App` connects the ApplicationFlow and link handler to the navigator. `AppStack` combines each Feature’s screens and sets the stack’s shared options. `AppStack.type.ts` registers the navigator as `RootNavigator`.
- Give each Feature a directory in `features/` and each Flow a directory under its Feature's `flows/`. Put the screens that each Flow opens in its `screens/` directory.
- Only `JournalScreen` uses `EntryRow`, so it lives in `JournalScreen/components/`. Move a component to the Flow when multiple screens share it, to the Feature when multiple Flows share it, and to `src/` when multiple Features share it. Apply the same rule to hooks and utilities. Creation and editing share `Editor` in `JournalFeature/components/`. Only the editor uses `useJournalDraft`, so it lives in `Editor/hooks/`.
- Each screen directory contains the implementation, type declarations, and barrel, as in `ComposeScreen.tsx`, `ComposeScreen.type.ts`, and `index.ts`. For a Flow-owned screen, put the props alias first, followed by the params type and the `declare module` block extending `ScreenParams`. Ordinary screens receive no `flow` prop. Place `// Module augmentation` immediately above each augmentation.
- Define components as `const` arrow functions. Place types in the adjacent `Name.type.ts`, starting with the main type and documenting its properties.
- End a class or component file with a separate `export default Name;` statement. The adjacent `index.ts` gives it its public name. Parent barrels use `export *` for the public modules they aggregate. A named export added to one of those modules needs no additional forwarding.
- Put types shared by Flow contracts in the Feature's type file. For example, `JournalFeature.type.ts` defines `Entry`, the Completion value of `ComposeFlow` and the input of `EditFlow`. Callers use `import { JournalFeature, type Entry } from "@/features/JournalFeature"` for both. Keep storage formats and internal execution state within their respective units.
- A Feature's public barrel exposes its Flows and public types. The root `features/index.ts` exports only the Features for `groups`. When invoking a Flow in another Feature, import from that Feature's barrel directly. Going through the root barrel would load the caller again.

```ts
// features/JournalFeature/flows/ComposeFlow/index.ts
export { default as ComposeFlow } from "./ComposeFlow";

// features/JournalFeature/flows/index.ts
export * from "./ComposeFlow";
export * from "./EditFlow";
export * from "./JournalFlow";
export * from "./ReadFlow";

// features/JournalFeature/JournalFeature.type.ts
import type * as flows from "./flows";

type JournalFlows = typeof flows;

// Module augmentation
declare module "@taeyoon0137/flow-react-navigation" {
  interface FlowList extends JournalFlows {}
}

// features/JournalFeature/index.ts
export * from "./flows";
export { default as JournalFeature } from "./JournalFeature";
export * from "./JournalFeature.type";

// features/JournalFeature/JournalFeature.ts
import { Feature } from "@taeyoon0137/flow-react-navigation";

import * as flows from "./flows";

const JournalFeature = Feature.from(flows);

export default JournalFeature;
```

## Examples

These examples implement three cases from [Chapter 6 of the specification](../../docs/en/06-example.md). They omit imports, screen component details, and networking functions. They assume you've [defined the shared Failure codes](#share-failure-codes) and connected each Feature’s `flows` barrel to `FlowList`. Each screen extends `ScreenParams` in its type file and is exported through its Flow’s `screens` barrel.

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
class FingerprintScanFlow extends Flow<{ reason: string }, Credential> {
  static readonly screens = screens;

  readonly failures = [NotEnrolled, LockedOut];

  protected run() {
    this.navigation.navigate("FingerprintScan", { reason: this.input.reason });
  }

  scanned = this.action((_, credential: Credential) => this.complete(credential, { release: true }));
  lockedOut = this.action(() => this.fail(new LockedOut({ retryAfterSeconds: 30 })));
}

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
      onScanned={fingerprintScanFlow.scanned}
      onLockedOut={fingerprintScanFlow.lockedOut}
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
class BiometricAuthenticateFlow extends Flow<{ reason: string }, Credential> {
  readonly failures = [Unavailable];

  protected async run() {
    const method = await detectBiometricMethod(this.signal);
    if (method === null) return this.fail(new Unavailable());
    // No onFailed: NotEnrolled, LockedOut, and Cancellation bubble to the caller.
    this.invoke(scanFlows[method], {
      input: { reason: this.input.reason },
      onCompleted: (credential) => this.complete(credential),
    });
  }
}

export default BiometricAuthenticateFlow;

// src/features/AuthenticateFeature/index.ts
export { default as AuthenticateFeature } from "./AuthenticateFeature";
export type * from "./AuthenticateFeature.type";
export * from "./flows";

// src/features/AuthenticateFeature/AuthenticateFeature.ts
import * as flows from "./flows";

const AuthenticateFeature = Feature.from(flows);

export default AuthenticateFeature;

// src/features/PaymentFeature/flows/PaymentFlow/PaymentFlow.ts
class PaymentFlow extends Flow<{ orderId: string }, { receiptId: string }> {
  static readonly screens = screens;

  protected run() {
    this.navigation.push("PaymentConfirm", { orderId: this.input.orderId });
  }

  /** "Pay" on the confirm screen. */
  pay = this.action(() => {
    this.invoke(AuthenticateFeature.BiometricAuthenticateFlow, {
      input: { reason: "Approve payment" },
      onCompleted: this.payWith,
      onFailed: [
        LockedOut.handle(() =>
          this.invoke(AuthenticateFeature.PasswordAuthenticateFlow, {
            input: { reason: "Approve payment" },
            onCompleted: this.payWith,
            onFailed: [Failure.Cancelled.handle(() => {})], // stay on the confirm screen
          }),
        ),
        Failure.Cancelled.handle(() => {}), // stay on the confirm screen
      ],
    });
  });

  private paymentStarted = false;

  /** Only the first credential starts payment for this execution. */
  private payWith = async (credential: Credential) => {
    if (this.paymentStarted) return;
    this.paymentStarted = true;
    const receiptId = await requestPayment(this.input.orderId, credential, this.signal);
    this.navigation.navigate("PaymentDone", { receiptId });
    this.complete({ receiptId });
  };
}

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
const PaymentConfirmScreen = ({ flow: paymentFlow }: PaymentConfirmScreenProps) => {
  return <Button title="Pay" onPress={paymentFlow.pay} />;
};

export default PaymentConfirmScreen;
```

- `BiometricAuthenticateFlow` doesn't register `onFailed`, so `NotEnrolled`, `LockedOut`, and Cancellation bubble up to `PaymentFlow` unchanged ([COMP-14]).
- Dismissing the fingerprint scan sheet ends `FingerprintScanFlow` with a Cancellation. The Cancellation passes through `BiometricAuthenticateFlow` to the Cancellation Handler in `PaymentFlow`, leaving the user on the payment confirmation screen.
- The payment example delegates the choice of authentication method to `BiometricAuthenticateFlow`. A caller that requires a fingerprint can invoke `FingerprintScanFlow` directly, even from another Feature.

### 6.3 Application startup

```tsx
// src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts
class ApplicationFlow extends Flow {
  protected run() {
    this.invoke(ApplicationInitFlow, {
      onFailed: [
        SessionExpired.handle(() => this.restart()),
        Failure.handle((failure) => this.invoke(ErrorBoundaryFlow, { input: failure })),
      ],
    });
  }
}

export default ApplicationFlow;

// src/features/ApplicationFeature/flows/ApplicationInitFlow/ApplicationInitFlow.ts
class ApplicationInitFlow extends Flow {
  readonly successors = [ApplicationMainFlow];

  protected async run() {
    await loadSettings();
    await checkSession(this.signal);
    this.complete(undefined, { handoff: { to: ApplicationMainFlow } });
  }
}

export default ApplicationInitFlow;

// src/features/ApplicationFeature/ApplicationFeature.ts
import * as flows from "./flows";
import * as screens from "./screens";

const ApplicationFeature = Feature.from(flows, screens);

export default ApplicationFeature;

// src/apps/App/App.tsx
const Navigation = createFlowNavigation(AppStack);

const App = () => {
  return <Navigation application={ApplicationFlow} />;
};

export default App;
```

- The `handoff` option on `complete` starts a Successor Flow as the current Flow produces a Completion ([COMP-5]). Only Flows listed in `successors` can be targets of a Handoff.
- By default, a Successor Flow’s Completion has no receiver. To forward the Completion Handler, set `forwardCompletion: true` in `handoff` if the value types are compatible or supply a conversion function if they differ ([COMP-6]).
- After the Handoff, `ApplicationMainFlow` is a child of `ApplicationFlow` in the Execution Tree. The Failure Handlers in `ApplicationFlow` therefore receive Failures from `ApplicationMainFlow`. `SessionExpired` restarts the app with `restart()`, and any other Failure is passed to `ErrorBoundaryFlow`.

### 6.4 Post upload

The screen passes `onUpload={postUploadFlow.upload}` to the form. The form calls `onUpload(draft)`. Closing the last screen before starting the upload cancels the execution without a Handoff. Once the request starts, the returned promise keeps the execution Live even if the screen closes. Explicit Release signals the operation to abort. Only a successful upload hands off to `PostViewFlow`.

```ts
// src/features/PostFeature/flows/PostUploadFlow/PostUploadFlow.ts
class PostUploadFlow extends Flow<{ draft: Draft }, Post> {
  static readonly screens = screens;

  readonly failures = [UploadRejected];
  readonly successors = [PostViewFlow];

  protected run() {
    this.navigation.navigate("PostCompose", { draft: this.input.draft });
  }

  /** "Upload" on the compose screen. */
  upload = this.action(async (signal, draft: Draft) => {
    const result = await uploadPost(draft, signal);
    if (signal.aborted) return;
    if (!result.ok) return this.fail(new UploadRejected({ reason: result.reason }));
    this.complete(result.post, { release: true, handoff: { to: PostViewFlow, input: { postId: result.post.id } } });
  });
}

export default PostUploadFlow;

// src/features/PostFeature/flows/HomeFlow/HomeFlow.ts
class HomeFlow extends Flow {
  static readonly screens = screens;

  protected run() {
    this.navigation.reset({ index: 0, routes: [{ name: "Home" }] });
  }

  /** "Write" on the home screen. */
  write = this.action((_, draft: Draft) => {
    this.invoke(PostUploadFlow, {
      input: { draft },
      onCompleted: (post, { handedOff }) => {
        postStore.prepend(post);
        if (!handedOff) {
          this.invoke(PostViewFlow, {
            input: { postId: post.id },
            onFailed: [Failure.Cancelled.handle(() => {})],
          });
        }
      },
      onFailed: [
        UploadRejected.handle((failure) => showToast(failure.value.reason)),
        Failure.Cancelled.handle(() => {}),
      ],
    });
  });
}

export default HomeFlow;
```

- The `handedOff` flag in the second argument to `onCompleted` tells you whether a Handoff occurred with the Completion. `postStore.prepend` updates the list observed by the home screen. On Handoff, the Successor Flow displays the post. `HomeFlow` invokes `PostViewFlow` directly only when there was no Handoff.
- If child Invocations are still running, `release: true` releases them too. An explicit matching Handler takes priority over the default Handler for Cancellations caused by cleanup. To let a child continue, close only the relevant screens.
- When the user goes back from `PostViewFlow`, the Cancellation goes to `HomeFlow`, its parent in the Execution Tree. The Cancellation Handler in `HomeFlow` runs, leaving the user on the home screen.

## Package source layout

[`packages/core`](../core) in this repository implements the rules for Flow Invocation, Outcome delivery, and Termination. The build bundles that code into this package, so it's the only Flow package your app needs to install. The files below connect Flows to React Navigation.

```text
src
├── index.ts                         Public API
├── classes/
│   ├── Feature/                     Collects screens and public Flows from the module
│   ├── Flow/                        Flow with this.navigation and the FlowNavigation type
│   ├── ForeignFlow/                 Owns routes without an opening or inherited Flow
│   └── NavigationHost/              Associates routes with Flow Executions
│       └── functions/
│           ├── bindNavigation.ts
│           ├── navigationState.ts
│           └── routeOwners.ts
├── components/
│   └── ConnectedNavigationContainer/ Owns the host for one mounted application
├── contexts/
│   └── NavigationHostContext.ts     NavigationHost shared by useFlow and usePreventRemove
├── functions/
│   └── createFlowNavigation.tsx     Connects the root navigation component to the Flows
├── hooks/
│   ├── useFlow/                     Returns the Flow Execution that owns the screen
│   ├── useFlowLinks/                Passes native URLs to the app's handler and the router
│   └── usePreventRemove/            Distinguishes ordinary navigation from Release
└── types/                           Defines screens, props, and global route types
```

The public API includes `Flow`, `ForeignFlow`, `Feature`, `Failure`, `createFlowNavigation`, `useFlow`, and `usePreventRemove`. The package also exports three error classes (`FlowContractError`, `ReleasedError`, and `ApplicationTerminatedError`) and the `FlowNavigationProps`, `FlowScreenProps`, `FlowList`, `ScreenList`, `ScreenParams`, and `RootStackParamList` types.

## Rule mapping

This table covers the rules implemented by this package. For the remaining rules, see the [rule mapping for `packages/core`](../core/README.en.md#rule-mapping). Paths are relative to `src/`.

| Rule | Location | Implementation |
| --- | --- | --- |
| [FEAT-1], [FEAT-4] | `classes/Feature/` | Collects public Flow classes and builds a navigation group without starting an execution. |
| [ACT-1] | `classes/NavigationHost/`, `classes/ForeignFlow/` | A route belongs to one Flow Execution. A Flow owns the routes it opens through `navigation`. A route opened directly from a screen takes the ownership of the preceding route or, with no preceding route, of the route that contains the navigator. Any other route belongs to the Live `ForeignFlow` Execution, or to a new one the ApplicationFlow invokes. |
| [ACT-6] | `classes/NavigationHost/` | A route keeps its Flow Execution Live while it remains in the navigation state. A navigation request made before the container is ready also keeps the Flow Live until the request runs. |
| [ACT-7], [ACT-9], [ACT-10] | `classes/NavigationHost/`, `hooks/usePreventRemove/` | Removes released routes with `resetRoot` and restores the remaining routes if removal is blocked. A navigator stays if another execution still needs a nested screen. |
| [FLOW-8], [FLOW-14] | `classes/NavigationHost/` | Tells the runtime which routes the user removed. The runtime treats a Flow Execution that ends without an Outcome as having produced a Cancellation. |
| [FLOW-10] | `classes/NavigationHost/` | Tells the runtime when a route leaves the navigation state, so that a Flow Execution left with nothing that keeps it Live terminates. A navigation request made before the container is ready, and the routes the body of `ForeignFlow` takes, are attached to their Flow Execution before its Termination is judged. |
| [FLOW-13] | `classes/NavigationHost/` | Removes the routes of a Flow Execution that produced a Failure. |
| [FLOW-18] | `components/ConnectedNavigationContainer/`, `classes/NavigationHost/`, `classes/ForeignFlow/` | Acts as the runtime environment and invokes the ApplicationFlow once, before it renders the container. The ApplicationFlow Execution invokes `ForeignFlow`, which takes the routes no Flow opened. |
| [FLOW-20] | `classes/NavigationHost/` | If a navigation request held until the container is ready throws, that Flow Execution produces a Crash. |
| [COMP-10] | `classes/NavigationHost/` | On Restart, restores the container to the state it was in when it became ready. The routes are recreated with new keys, so they belong to the new Execution Tree. |
| [COMP-14] | `classes/NavigationHost/`, `classes/ForeignFlow/` | Registers only a Cancellation Handler when it invokes `ForeignFlow`. Any other Failure `ForeignFlow` produces therefore bubbles to the ApplicationFlow. |
| [COMP-16] | `hooks/useFlowLinks/`, `classes/NavigationHost/` | `onLink` invokes the target Flow through the ApplicationFlow. The router handles direct entry to existing screens. |

## Not implemented

- **App-specific URL parsing and input validation.** Register ordinary screen paths in `linking` and parse Flow URLs in the app's `onLink`.
- **Saving and restoring navigation state.** Restored routes belong to `ForeignFlow`. Flow Executions aren't restored.
- **Tests.** There are no tests yet.

## License

[MIT](../../LICENSE)
