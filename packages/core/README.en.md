# @taeyoon0137/flow-core

[한국어](README.md)

An **example** implementation of the execution semantics of [Flow-based design](../../README.en.md), independent of any router. It depends on neither React nor a router. Drawing views and moving between them is the job of a router binding.

> [!WARNING]
> This package is an example that shows how the rules of the specification behave in real code. It is published to npm, but **we recommend using it for testing purposes only.**
>
> Flow deals with abstractions, so much has to be adapted to each environment: error handling, state management, and how views are tied to executions. This implementation reflects its author's preferences. To use it in a real product, **fork it and adapt it.** Its API may change without notice.

## Who uses it

Applications do not use this package directly. They install one router binding and import only from it. The binding includes this package in its build, so an application never installs this package separately or keeps its version in step.

The readers of this package are the people who write router bindings.

| Router binding | Router |
| --- | --- |
| [`@taeyoon0137/flow-react-navigation`](../react-navigation) | react-navigation for React Native |

To bind another router, follow [Writing a router binding](#writing-a-router-binding).

## Layout

```text
src/
├── index.ts                  public API
├── functions/                createFlow, isFlow
├── types/                    FlowDefinition, Completion
└── classes/
    ├── Errors/               ApplicationTerminatedError, FlowContractError, ReleasedError
    ├── Failures/             Failure, Cancelled, Crashed
    ├── Execution/            Execution and its sub-unit Invocation
    └── FlowRuntime/          FlowRuntime
```

- `src` contains `index.ts` and the `classes`, `functions` and `types` folders.
- Each class has a unit folder: the implementation (`Name.ts`), the unit's types (`Name.type.ts`), and a barrel (`index.ts`). Shared definitions and completion contracts live in `types/`. Prepared calls and their arguments live in `Invocation.type.ts`.
- Classes used by one unit only live under that unit (`classes/`), as `Execution`'s `Invocation` does.
- The rules of one execution (running entry points and Handlers, delivering Outcomes and Bubbling, Invocation and Handoff, judging Termination and Release) are private members of `Execution`. `FlowRuntime` keeps only what concerns the application as a whole: starting the ApplicationFlow, Restart, the end of the application, attaching and detaching views, and reporting errors.
- Classes of one family are grouped in a folder named after the family, in the plural (`Errors`, `Failures`).
- A neighbouring unit in the same folder is imported by relative path (`../Failures`); a farther one through the alias (`@/classes/Execution`).
- `index.ts` exports the public names one by one.

## Public API

The public values are `createFlow`, `isFlow`, and classes. Types are exported by name only where a router binding needs them.

### Flow

A Flow is one immutable definition returned by `createFlow`. A definition never runs; whenever it is invoked, the runtime creates a new execution (`Execution`) and runs the entry point ([FLOW-9]). The variables in the entry point's closure are the Flow State ([FLOW-15]).

```ts
createFlow<Input, Completed>((execution) => { ... }, { name?, successors?, failures? })
```

`Input` and `Completed` are the Contract's input and completion types ([FLOW-2]). A router binding uses this Core function to write its own binding; an application defines Flows with the function the binding provides (such as `createFlow` in the React binding).

| Option | Meaning | Rules |
| --- | --- | --- |
| `name` | The name used in error reports. Defaults to the entry point function's name. Set it explicitly to keep a stable name after minification. | — |
| `failures` | Direct Failure classes. Omit when empty. | [FLOW-2], [FLOW-7] |
| `successors` | The Successor Flows it may hand off to. | [COMP-8] |

The entry point receives an `execution` with these members.

| Member | Meaning | Rules |
| --- | --- | --- |
| `input` | The input the caller passed. | [FLOW-2] |
| `prepare(Target, defaults).start(input, overrides)` | Invokes another Flow. The returned handle's `release()` releases that Invocation. | [COMP-1], [COMP-2], [COMP-3], [ACT-10] |
| `complete(value, { release, handoff })` | Emits a Completion. `release` releases every Action; `handoff` hands off to a Successor Flow. | [FLOW-6], [FLOW-12], [ACT-9], [COMP-5], [COMP-6] |
| `fail(failure)` | Emits a Failure: a class `failures` lists, `Failure.Cancelled`, or `Failure.Crashed`. | [FLOW-7], [FLOW-13] |
| `restart()` | Requests a Restart. | [COMP-10] |

`execution.prepare(Target)` returns a `PreparedFlow` bound to the caller, and each `start` begins an independent Invocation. `input` is required exactly when the target takes input, and the runtime rejects a Failure outside the Contract with `FlowContractError`.

```ts
const SessionCheckFlow = createFlow<void, Session>(
  async (execution) => {
    const session = await fetchSession();
    if (session) execution.complete(session);
    else execution.fail(new SessionExpired());
  },
  { name: "SessionCheckFlow", failures: { SessionExpired } },
);

export default SessionCheckFlow;
```

The ApplicationFlow is not a separate kind: it is the definition passed to `runtime.start(ApplicationFlow)` ([FLOW-18]). Its execution starts without input, stays Live even with no Live Actions, and ends the application when it emits a Failure it does not handle ([FLOW-10], [FLOW-19], [COMP-15]).

Use `execution.prepare(EditorFlow, { onCompleted: showEntry }).start()` for a Flow without input. Pass input directly to `start(input, overrides)`. Each call checks its own handlers before the defaults. A named handler such as `onFailed: { LockedOut: showTimeout }` receives the payload. Use `Failure` as the last key to receive any remaining failure instance. Spread `...LockedOut.handle(showTimeout)` into the same object to match a failure that bubbles from a descendant. Only the first match runs.

An error thrown by an entry point or a Handler, and a rejected promise, becomes a `Failure.Crashed` of that execution ([FLOW-20]). The caller handles it like a failure in the entry point.

### Work owned by an execution

The runtime waits for promises returned by entry points and result handlers. They keep the execution live even after the last view leaves, whether or not they deliver a completion ([ACT-6]). The UI framework manages ordinary screen events and subscriptions.

### Completion and child cleanup

`complete` calls the Completion Handler. A Live execution can complete again. A subsequent Failure follows the usual delivery rules ([FLOW-12], [COMP-2]).

This implementation creates a Successor Flow Execution and registers it with the same Invocation before calling the Completion Handler. It then releases existing Actions if requested and runs the successor's entry point. If the Handler releases the whole Invocation or requests a Restart, the released successor never runs.

The implementation provides a default Handler for Cancellations caused by releasing child Invocations on Completion. An explicit matching Handler takes precedence. Otherwise cleanup simply finishes. This default does not apply to back navigation or a direct call to `release()` on the handle. To let a child continue, keep its Invocation and close only the relevant screens ([ACT-9]).

### Failure

Share one definition such as `const LockedOut = Failure.define("LockedOut")<{ retryAfterSeconds: number }>`. Use `onFailed: { Cancelled: Failure.Cancelled.ignore }` to consume only cancellation. Without a matching handler, cancellation propagates ([COMP-14]).

Each kind of Failure is a class that extends `Failure` ([FLOW-7]). The type argument is the format of its value, and `code` is the name used in logs and error messages. Handlers are registered for a class and receive the Failures of every class that extends it, so an intermediate class is a range of codes ([COMP-3]).

| Member | Meaning | Rules |
| --- | --- | --- |
| `code` (required) | The name of the kind of Failure. | [FLOW-7] |
| `value` | The value the Failure carries. | [FLOW-7] |
| `Failure.Cancelled` | Cancellation. An execution that ends without an Outcome counts as having emitted it. | [FLOW-8], [FLOW-14] |
| `Failure.Crashed` | A Crash. An error thrown by an entry point or a Handler becomes a Crash of that execution, with the error as its value. | [FLOW-20] |

### Feature

Core has no Feature class. A Feature is a set of Flows that never runs ([FEAT-1]), and the runtime never reads it ([FEAT-4]). An object that groups the definitions is enough, and presenting the set in a form the router accepts is the binding's job. In the [React Navigation binding](../react-navigation/README.en.md#what-the-app-declares), `createFeature` collects the public Flows and their screens into a group object.

Callers choose the Flow that matches their purpose. Use `@remarks` on the Flow to explain when to invoke it directly and `@see` to link related Flows. Reserve `@deprecated` for APIs callers should stop using.

### FlowRuntime

Runs the Flows. A router binding creates it and keeps it from the application.

| Member | Meaning | Rules |
| --- | --- | --- |
| `new FlowRuntime({ host, onError, onApplicationTerminated })` | `host` is the router side of the boundary. `onError` hears of errors thrown by Flow code. `onApplicationTerminated` is called when an unhandled Failure ends the application. The runtime keeps the object and reads the callbacks from it each time it needs them, so when a binding changes a callback on that object, the runtime calls the new one from then on. | [FLOW-19], [FLOW-20] |
| `start(application)` | Starts the ApplicationFlow once. Its definition must take no input. | [FLOW-18] |
| `dispose()` | Releases the entire tree when the environment goes away. Even during a Restart, `dispose()` prevents further Outcome delivery and stops the next execution from running. | [FLOW-10] |
| `attachView(flow, key)` | Attaches a view to that Flow Execution; the execution stays Live while it is attached. | [ACT-6] |
| `detachView(flow, key)` | Reports that a view is gone. An execution left with nothing that keeps it Live ends, and emits Cancellation if it never emitted an Outcome. | [ACT-7], [FLOW-10], [FLOW-14] |
| `rootFlow` | The ApplicationFlow Execution, or `null` before `start` and after `dispose`. A router binding invokes through its `prepare(Target).start()` the Flows the runtime environment starts. | [FLOW-18] |
| `reportError(error, flow)` | Reports an error in deferred navigation to `onError`. The router binding then delivers the Crash. | [FLOW-20] |
| `FlowRuntime.of(execution)` | The runtime that created the execution, for adding router features. | — |

Without `onError`, an error that became a Crash is still not thrown again. A Crash from an invoked Flow bubbles if unhandled ([COMP-14]). A Crash from a Successor Flow stops at its parent ([COMP-7]). A Crash left unhandled by the ApplicationFlow ends the application ([COMP-15]). If `onError` throws or returns a rejected promise, the runtime logs that reporting error and continues handling the original Crash. Without `onApplicationTerminated`, an `ApplicationTerminatedError` is thrown outside the runtime's call stack.

### Errors

| Class | Meaning |
| --- | --- |
| `FlowContractError` | A use that breaks a Contract or a rule. The message says what was wrong. |
| `ReleasedError` | An Outcome or an Invocation from an execution that has ended. The runtime ignores it when it escapes from an entry point or a Handler. |
| `ApplicationTerminatedError` | An unhandled Failure ended the application, and there is no `onApplicationTerminated`. |

## Writing a router binding

A router binding does three things: it attaches views to Flow Executions and detaches them, it removes the views the runtime releases, and it wraps `createFlow` to add router features. Build it in this order.

### 1. What to keep

A view is a Live Action of its Flow Execution while the user can see it or return to it ([ACT-6]). So a binding keeps to the following.

- A view a Flow opens is attached to that Flow Execution (`attachView`).
- When a view leaves the router, whether the user went back or code removed it, it is reported (`detachView`).
- Every view of an execution the runtime releases is removed (`ViewHost.releaseViews`).
- On a Restart, the router returns to its initial state (`ViewHost.reset`).
- The optional `ViewHost.onTerminate(flow)` runs once per execution, even for a Flow without views. Use it to clean up subscriptions when the execution ends.

### 2. Implement ViewHost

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

`releaseViews` is called on a Failure ([FLOW-13]), on `complete`'s `release` ([ACT-9]), and when an Invocation is released ([ACT-10]). Failure Handlers run after removal. A Completion Handler starts before the optional release, and the runtime does not wait for an asynchronous Handler to finish before releasing views. Remove the views before `releaseViews` returns. Remove only the views attached to the execution at that moment, and keep any view the same execution opens afterwards. The runtime has already detached those views from the execution before the call, so you don't need to report them with `detachView`.

### 3. Start the runtime

```ts
const host = new MyHost();
host.runtime.start(ApplicationFlow); // ApplicationFlow is a createFlow definition
```

Create and start the runtime in the one setup at the root of the application. Start it only once.

### 4. Attach and detach views

```ts
// right after a Flow opens a view
host.runtime.attachView(flow, routeKey);

// when that view leaves the router
host.runtime.detachView(flow, routeKey);
```

Attach before the code that opened the view finishes. If an entry point opens a view and returns at once, an execution with no attached view ends right there. If the router shows views later, attach a temporary key in between.

### 5. Wrap the Flow definition

```ts
export function createFlow<Input = void, Completed = void>(
  entry: (execution: MyExecution) => void,
  options?: FlowOptions,
) {
  return coreCreateFlow<Input, Completed>((execution) => {
    const host = hostOf(FlowRuntime.of(execution));
    return entry(host.extend(execution));
  }, options);
}
```

Router features are added to the entry point's `execution` by the binding's own function wrapping `createFlow`. `FlowRuntime.of(execution)` finds the execution's runtime, and through it the binding's state. Re-export this function, `Failure`, the function that groups Flows into a Feature (`createFeature`), and the means for screens to reach their Flow. With this package included in the build, an application installs the binding alone.

## Rule mapping

| Rule | Location | Implementation |
| --- | --- | --- |
| [FEAT-1] | — | Core has no Feature class. A Feature is an object that groups definitions and never runs or is invoked; the binding provides it as `createFeature`. |
| [FEAT-2] | — | Nothing prevents putting one Flow in two Features; Core does not know Features. |
| [FEAT-3] | — | Nothing prevents putting another Feature in a Feature, for the same reason. |
| [FEAT-4] | `classes/FlowRuntime/` | The runtime never reads the Feature. |
| [FLOW-1] | `functions/` | One definition returned by `createFlow` is one Flow. |
| [FLOW-2] | `types/`, `classes/Execution/` | Input and Completion types (type arguments of `createFlow`), Failure classes (`failures`), Successor Flows (`successors`). |
| [FLOW-3] | `types/`, `classes/Execution/` | Callers use only the Contract set by the target definition's type arguments and `failures`. |
| [FLOW-4] | `functions/`, `classes/Execution/` | The entry point passed to `createFlow` is the only one. |
| [FLOW-5] | `classes/Execution/` | A Failure missing from `failures` throws `FlowContractError` at runtime. |
| [FLOW-6] | `classes/Execution/` | An Outcome is `complete` or `fail`. |
| [FLOW-7] | `classes/Failures/Failure/` | One class per kind of Failure; the type argument sets the value format and `code` names it. |
| [FLOW-8] | `classes/Failures/Cancelled/` | Any Flow can emit it without a Contract entry (`fail(new Failure.Cancelled())`). |
| [FLOW-9] | `classes/Execution/` | Every Flow Invocation and Handoff creates a new execution; a definition never runs. |
| [FLOW-10] | `classes/Execution/` | Terminates when no code runs, no view is attached, and no Flow Invocation is Live. The ApplicationFlow is the exception. |
| [FLOW-11] | `classes/Execution/` | There is no method that terminates an execution. |
| [FLOW-12] | `classes/Execution/` | May complete more than once while Live. |
| [FLOW-13] | `classes/Execution/` | Emitting a Failure releases every Action, terminates, then delivers it; no further Handler runs. |
| [FLOW-14] | `classes/Execution/` | An execution that ends without an Outcome delivers Cancellation. |
| [FLOW-15] | `classes/Execution/` | The variables in the entry point's closure are the Flow State. |
| [FLOW-16] | — | No means to read the caller's Flow State is provided; the rule allows such a reference but does not require one. |
| [FLOW-17] | — | Plain module state is enough for global information, so there is no API. |
| [FLOW-18] | `classes/FlowRuntime/`, `classes/Execution/` | The Flow definition the application starts with is the ApplicationFlow. Only the runtime environment invokes it; a Flow that tries throws `FlowContractError`. |
| [FLOW-19] | `classes/FlowRuntime/` | `onApplicationTerminated`. A Restart does not end it. |
| [FLOW-20] | `classes/Failures/Crashed/`, `classes/Execution/` | An error thrown by the entry point or an Outcome Handler becomes a `Failure.Crashed` of the execution the code belongs to, with the error as its value; `onError` hears of it if given, and the error is not thrown again. |
| [ACT-1] | `classes/Execution/` | Views and Flow Invocations belong to one Flow Execution. |
| [ACT-2] | `classes/Execution/` | A Flow Invocation starts only through `execution.prepare(Target).start`. |
| [ACT-3] | `classes/Execution/`, `classes/Execution/classes/Invocation/` | A View is a screen attached by the router. A Flow Invocation is an `Invocation`. Core does not infer System Actions from arbitrary application calls. |
| [ACT-4] | `classes/Execution/classes/Invocation/` | A Flow Invocation is an Action. |
| [ACT-5] | `classes/Execution/` | The flowchart is the code of the entry point and the Handlers. |
| [ACT-6] | `classes/Execution/`, `classes/Execution/classes/Invocation/`, `classes/FlowRuntime/` | A view while attached, code while running, a Flow Invocation while the invoked Flow or one of its Successor Flows is Live. |
| [ACT-7] | `classes/Execution/classes/Invocation/`, `classes/FlowRuntime/` | `release()` on the handle `start` returns, `ViewHost.releaseViews`. |
| [ACT-8] | `classes/Execution/` | Releases only with `release: true`. |
| [ACT-9] | `classes/Execution/` | `complete(value, { release: true })`; some views are closed by the router's navigation code. |
| [ACT-10] | `classes/Execution/classes/Invocation/`, `classes/Execution/` | Releases the invoked Flow and every Successor Flow, children terminating first. |
| [ACT-11] | `classes/Execution/` | No view is required. |
| [COMP-1] | `classes/Execution/` | `prepare(Target).start`. |
| [COMP-2] | `classes/Execution/` | Handlers run even without Live Actions; Termination is judged after they finish (after the promise settles). Bubbling happens inside the handling. |
| [COMP-3] | `classes/Execution/` | Runs only the first match, checking call-specific handlers before defaults. |
| [COMP-4] | `classes/Execution/` | The target becomes a child of the caller. |
| [COMP-5] | `types/`, `classes/Execution/` | Registers the successor before delivering the Completion and runs its entry point if still Live. |
| [COMP-6] | `types/`, `classes/Execution/` | `forwardCompletion`. A different format is a type error that requires a converter. A Handler handed on can be handed on again at the next Handoff. |
| [COMP-7] | `classes/Execution/` | A Successor Flow's Failure looks only at the Handlers of the Flow Invocation it continues; without a match it does not bubble. |
| [COMP-8] | `types/`, `classes/Execution/` | Handing off to a target missing from `successors` throws `FlowContractError`. The runtime checks definition identity and rejects every Handoff if the list is omitted. |
| [COMP-9] | `classes/Execution/classes/Invocation/` | `handedOff`. |
| [COMP-10] | `classes/FlowRuntime/` | Closes and releases the tree, resets the host, then starts a new ApplicationFlow. The new ApplicationFlow Execution becomes the current tree before its entry point runs, so a Restart that its entry point requests discards the new tree in turn. |
| [COMP-11] | `classes/Execution/` | A Successor Flow shares the parent of the Flow that handed off. |
| [COMP-12] | `classes/FlowRuntime/` | No current Flow is designated. |
| [COMP-13] | `classes/Execution/` | A matching Handler handles it. |
| [COMP-14] | `classes/Execution/` | Without a matching Handler, the same Failure instance bubbles. Cleanup on Completion provides a default Cancellation Handler. |
| [COMP-15] | `classes/Execution/` | If the ApplicationFlow does not handle it, the application ends. |
| [COMP-16] | `classes/Execution/` | A Flow's entry point subscribes to external events with ordinary code; the Flow stays Live while the entry point’s promise is pending. |
| [COMP-17] | — | A Scenario is a design artifact, not an implementation target. |
| [COMP-18] | — | So is a User Flow. |
| [COMP-19] | — | Neither runs. |
| [COMP-20] | `classes/Execution/` | A Handoff by the ApplicationFlow throws `FlowContractError`. Its Completion has no receiver. `release: true` releases its Actions while the root stays Live. |
| [COMP-21] | `classes/Execution/` | A Completion nobody handed on is delivered nowhere. |

Paths are relative to `src/`.

## Not implemented

- Scenario and User Flow ([COMP-17]–[COMP-19]). They are design artifacts and are never executed.
- Access control. The runtime does not restrict calls based on Feature membership ([section 2.4](../../docs/en/02-flow.md#visibility)).
- Presenting views and moving between them. Router bindings do that.

## Verification

Run `pnpm build` and then `pnpm test` at the repository root. The checks cover asynchronous work after the last view leaves and child cleanup during a Handoff.

## License

[MIT](../../LICENSE)
