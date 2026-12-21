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
3. [ComposeScreen](src/features/JournalFeature/flows/ComposeFlow/screens/ComposeScreen/ComposeScreen.tsx) passes `initialDraft`, `onDraftChange` and `onSave` to [Editor](src/features/JournalFeature/components/Editor/Editor.tsx). [ComposeFlow](src/features/JournalFeature/flows/ComposeFlow/ComposeFlow.ts) creates a session for each execution. The screen passes `state.draft.write` to `onDraftChange` and a local `handleSave` to `onSave`. The `createFlow<{ completed: Entry }>()` contract declares the saved entry type. ComposeFlow registers `successors: { ReadFlow }` once. The screen calls `complete.release(result, handoff.ReadFlow({ id: result.id }))` only after the write succeeds. A failed write keeps the editor open for another attempt. Only the editor uses [useJournalDraft](src/features/JournalFeature/components/Editor/hooks/useJournalDraft/useJournalDraft.ts). It receives a save callback and needs no Flow execution. Only the journal list uses [EntryRow](src/features/JournalFeature/flows/JournalFlow/screens/JournalScreen/components/EntryRow/EntryRow.tsx), so the row stays inside `JournalScreen/components/`.
4. [JournalFeature](src/features/JournalFeature/JournalFeature.ts) passes the [Flow barrel](src/features/JournalFeature/flows/index.ts) to `createFeature`. Export a Flow there once to expose it through the [public barrel](src/features/JournalFeature/index.ts) and register its screens. Register the Feature barrel once in [AppStack.type.ts](src/apps/AppStack/AppStack.type.ts) to infer the Flows and screens.
5. Use `import { JournalFeature, type Entry } from "@/features/JournalFeature"` to import the Feature and its [contract types](src/features/JournalFeature/JournalFeature.type.ts) together. An `Entry` from a `ComposeFlow` Completion can serve as the input of `EditFlow`. The [root barrel](src/features/index.ts) re-exports the same Feature object for the navigator.

Start with `JournalFlow` to let the user browse or write from the list. Invoke `ComposeFlow` to start writing immediately. Pass a saved entry directly to `EditFlow` to revise it, or invoke `ReadFlow` with an ID to read it first. Each Flow's `@remarks` and `@see` explain when to choose it and link related Flows.
Inside a component, `useFlow(ComposeFlow, { onCompleted, onFailed })` prepares a call and the button starts it with `composeFlow.start()`. In an entry point, ApplicationFlow calls `prepare(JournalFeature.JournalFlow, options).start()`. Each call owns a separate execution. The editor returns `state.close` from its entry point so a released session cannot write to the storage queue later.

Whichever Flow starts first, the [store](src/features/JournalFeature/stores/notebook.ts) restores entries and drafts before the screen opens. Concurrent invocations and writes share the same initial read. A failed read leaves stored data intact and the next request retries it.

The editor uses React Navigation’s [`usePreventRemove`](../../packages/react-navigation/README.en.md#presentation-and-gesture-options) to protect unfinished work. It asks whether to keep a draft on ordinary navigation and skips that prompt when the Flow releases the screen after saving.

[EntryScreen](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/EntryScreen.tsx) handles bookmarking, deletion and sharing directly. If the user goes back during a bookmark write, the reader execution does not wait for the result. The store finishes the write and notifies the list. React Effect cleanup clears the autosave timer and `AppState` subscription.

Each create or edit execution restores its [draft](src/features/JournalFeature/stores/createDraftSession.ts) once. Autosave responds only to input in that editor. If another screen changes the same draft, saving or discarding changes in the earlier editor preserves the newer draft.

Before writing, the store checks the original title and body and the editor’s last saved draft. A conflicting edit or deletion prevents the write and Handoff. The editor keeps the text available to copy and explains the conflict. A bookmark change alone is preserved when the edit is saved.

Each screen has a type file exported from its barrel. [ComposeScreen.type.ts](src/features/JournalFeature/flows/ComposeFlow/screens/ComposeScreen/ComposeScreen.type.ts) needs only `FlowScreenProps<"ComposeFlow", "Compose">` for a screen without parameters.

The [screen barrel](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/index.ts) exports [EntryScreen](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/EntryScreen.tsx) as `Entry`, which the library uses as the route name. The [screen type file](src/features/JournalFeature/flows/ReadFlow/screens/EntryScreen/EntryScreen.type.ts) declares `Entry: EntryScreenParams` once in `ScreenParams`. `FlowScreenProps<"ReadFlow", "Entry">` combines those params with the reader execution. [ReadFlow](src/features/JournalFeature/flows/ReadFlow/ReadFlow.ts) passes the `id` with `navigation.push("Entry", { id: input.id })`. The screen reads the current entry from `route.params.id`. `ScreenList["ReadFlow"]` contains just this Flow’s routes. [RootStackParamList](../../packages/react-navigation/src/types/RootStackParamList.type.ts) includes each Flow’s screens and the stack’s ordinary `Launch` route. Screens call `useNavigation()` to get route and parameter checks for `navigate`, `push`, and `replace`. [useScreenOptions](src/features/JournalFeature/hooks/useScreenOptions/useScreenOptions.ts) uses the same hook to set native stack header options.

Use `onFailed: { Cancelled: Failure.Cancelled.ignore }` to stay on the calling screen after cancellation. Other failures propagate to the caller ([COMP-14]).

ApplicationFlow uses `setState` for recovery and pending links. Its screens update without manual subscriptions. The edit screen calls `complete.release()` to report the save and release its view.

## Open a link

With the sample entries present, open `flowjournal://entry/woods` or the older path `flowjournal://read/night`. The [link handler](src/features/ApplicationFeature/utils/handleLink.ts) validates the ID and asks the application to invoke the reader. During startup the app retains only the last requested ID until the library is ready. The reader explains missing entries. Malformed paths are ignored.

The [React Navigation guide](../../packages/react-navigation/README.en.md#deep-links) covers direct entry to ordinary and Flow-owned screens.
