# Yeobaek

[한국어](README.md)

A local journal built with React Native and React Navigation. Start a page, close it, resume it, then save and edit the same entry to see how the three interactions differ.

| Interaction | Screen and Flow behavior |
| --- | --- |
| Close while writing | Keeping or discarding the draft cancels composition and returns to the library. |
| Save a new entry | A successful write clears the library filters. Composition closes and hands off to a reader. Back returns to the library. |
| Edit a saved entry | The reader invokes an editor. Saving updates the existing reader in place. |

## Run

Start at the repository root. iOS requires Xcode and CocoaPods. Select a simulator from the device list.

```sh
pnpm install
pnpm build
cd examples/journal
pnpm exec expo run:ios --device
```

For Android, set up the Android SDK and an emulator, then use `pnpm exec expo run:android --device` for the last command.

The app uses the built workspace packages. Run `pnpm build` again from the root after editing package sources. Entries, bookmarks and drafts are stored locally in unencrypted AsyncStorage. Avoid entering sensitive information.

## Read the code

[What the app declares](../../packages/react-navigation/README.en.md#what-the-app-declares) lists the files involved in initial setup and in adding a screen. The package registers screens, combines route types, manages execution lifetimes and receives links. The app decides when to restore the journal, how to handle drafts and which entry a link opens.

1. The [entry point](src/index.ts) registers [AppContainer](src/apps/AppContainer/AppContainer.tsx), which provides safe areas and status bar settings. [AppStack](src/apps/AppStack/AppStack.ts) combines each Feature's screens. [AppStack.type.ts](src/apps/AppStack/AppStack.type.ts) registers the stack as `RootNavigator` once. The library adds the routes from each Flow to `ReactNavigation.RootParamList`. [App](src/apps/App/App.tsx) connects the ApplicationFlow and native links.
2. [ApplicationFlow](src/features/ApplicationFeature/flows/ApplicationFlow/ApplicationFlow.ts) invokes [JournalFlow](src/features/JournalFeature/flows/JournalFlow/JournalFlow.ts). After opening the library, `complete()` signals readiness. The library keeps that execution live for new entries ([FLOW-12]). If loading fails, ApplicationFlow opens the [recovery screen](src/features/ApplicationFeature/flows/ApplicationFlow/screens/RecoveryScreen/RecoveryScreen.tsx). A retry invokes a new JournalFlow and retains the pending link.
3. [ComposeScreen](src/features/JournalFeature/flows/ComposeFlow/screens/ComposeScreen/ComposeScreen.tsx) passes `initialDraft`, `onDraftChange` and `onSave` to [Editor](src/features/JournalFeature/components/Editor/Editor.tsx). [ComposeFlow](src/features/JournalFeature/flows/ComposeFlow/ComposeFlow.ts) owns persistence and Handoff. Only the editor uses [useJournalDraft](src/features/JournalFeature/components/Editor/hooks/useJournalDraft/useJournalDraft.ts). It receives a save callback and needs no Flow instance. Only the journal list uses [EntryRow](src/features/JournalFeature/flows/JournalFlow/screens/JournalScreen/components/EntryRow/EntryRow.tsx), so the row stays inside `JournalScreen/components/`.
4. [JournalFeature](src/features/JournalFeature/JournalFeature.ts) passes the [Flow barrel](src/features/JournalFeature/flows/index.ts) to `Feature.from`. Export a Flow there once to expose it through the [public barrel](src/features/JournalFeature/index.ts) and register its screens. The [Feature type file](src/features/JournalFeature/JournalFeature.type.ts) extends `FlowList` with the type of the same barrel. Screens select their execution and route by name, as in `FlowScreenProps<"ComposeFlow", "Compose">`.
5. Use `import { JournalFeature, type Entry } from "@/features/JournalFeature"` to import the Feature and its [contract types](src/features/JournalFeature/JournalFeature.type.ts) together. An `Entry` from a `ComposeFlow` Completion can serve as the input of `EditFlow`. The [root barrel](src/features/index.ts) re-exports the same Feature object for the navigator.

Start with `JournalFlow` to let the user browse or write from the list. Invoke `ComposeFlow` to start writing immediately. Pass a saved entry directly to `EditFlow` to revise it, or invoke `ReadFlow` with an ID to read it first. Each Flow's `@remarks` and `@see` explain when to choose it and link related Flows.

Whichever Flow starts first, the [store](src/features/JournalFeature/stores/notebook.ts) restores entries and drafts before the screen opens. Concurrent invocations and writes share the same initial read. A failed read leaves stored data intact and the next request retries it.

The editor uses the package’s [`usePreventRemove`](../../packages/react-navigation/README.en.md#presentation-and-gesture-options) to protect unfinished work. It asks whether to keep a draft on ordinary navigation and skips that prompt when the Flow releases the screen after saving.

Each create or edit execution restores its [draft](src/features/JournalFeature/stores/createDraftSession.ts) once. Autosave responds only to input in that editor. If another screen changes the same draft, saving or discarding changes in the earlier editor preserves the newer draft.

Before writing, the store checks the original title and body and the editor’s last saved draft. A conflicting edit or deletion prevents the write and Handoff. The editor keeps the text available to copy and explains the conflict. A bookmark change alone is preserved when the edit is saved.

Every screen directory, including those for ordinary screens, has a `Name.type.ts` file and re-exports its types from `index.ts`. [ComposeScreen.type.ts](src/features/JournalFeature/flows/ComposeFlow/screens/ComposeScreen/ComposeScreen.type.ts) registers the parameterless `Compose` route as `undefined` in `ScreenParams` and defines `ComposeScreenProps`. [LaunchScreen.type.ts](src/features/ApplicationFeature/screens/LaunchScreen/LaunchScreen.type.ts) declares the startup route’s parameters too.

The [screen barrel](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/index.ts) exports [EntryScreen](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/EntryScreen.tsx) as `Entry`, which the library uses as the route name. The [screen type file](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/EntryScreen.type.ts) adds the `Entry` params to `ScreenParams`. `FlowScreenProps<"ReadFlow", "Entry">` combines those params with the reader execution. [ReadFlow](src/features/JournalFeature/flows/ReadFlow/ReadFlow.ts) passes the `id` with `this.navigation.push("Entry", { id: this.input.id })`. The screen reads the current entry from `route.params.id`. `ScreenList["ReadFlow"]` contains just this Flow’s routes. [RootStackParamList](../../packages/react-navigation/src/types/RootStackParamList.type.ts) includes each Flow’s screens and the stack’s ordinary `Launch` route. Screens call `useNavigation()` to get route and parameter checks for `navigate`, `push`, and `replace`. [useScreenOptions](src/features/JournalFeature/hooks/useScreenOptions/useScreenOptions.ts) uses the same hook to set native stack header options.

Closing an editor or reader leaves the calling screen in place. Only invocations that need this behavior specify `onFailed: [ignoreCancellation]`. The [shared handler](src/utils/ignoreCancellation.ts) consumes Cancellation and lets other failures reach the caller ([COMP-14]).

## Open a link

With the sample entries present, open `flowjournal://entry/woods` or the older path `flowjournal://read/night`. The [link handler](src/features/ApplicationFeature/flows/ApplicationFlow/utils/handleLink.ts) validates the ID and asks the application to invoke the reader. During startup the app retains only the last requested ID until the library is ready. The reader explains missing entries. Malformed paths are ignored.

The [React Navigation guide](../../packages/react-navigation/README.en.md#deep-links) covers direct entry to ordinary and Flow-owned screens.
