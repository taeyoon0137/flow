# @taeyoon0137/flow-core

## 1.2.0

### Minor Changes

- 1376b8d: Version 1.2.0 changes the public API and requires migration. Replace class-based Flow and Feature declarations with createFlow and createFeature. Prepare calls with useFlow in React or prepare inside an entry point. Pass default handlers when preparing, then call start(input, overrides). Use an onFailed object for all handlers. Spread a class handler such as ...LockedOut.handle(showTimeout) into it for propagated failures. Both forms receive the failure payload. Each invocation keeps its own handlers. In React Navigation, use createFlow with a generic input and completion contract. Declare failures and successors once as named objects. Use fail.Kind(payload) and pass handoff.Target(input) to complete or complete.release. FlowScreenProps infers the owner, route and state. Screen events, subscriptions and requests follow the existing React and client lifecycle. Entry points and result handlers keep their execution live until their returned promises settle. Entry cleanup runs on termination.
  
  Register the Feature barrel once through FeatureList. Declare route inputs in ScreenParams. FlowScreenProps takes only the Flow and screen names, and useNavigation infers the same parameters. Update execution state with setState, use complete.release() for completion with release, and define failures with Failure.define. Failure.Cancelled.ignore handles cancellation explicitly. Import usePreventRemove from React Navigation. Runtime error classes are no longer exported by the binding.

## 1.1.0

### Minor Changes

- Define typed Flow contracts with one invocation options object and ordered failure handlers.
- Keep an execution active while it owns views, child invocations, or pending work. Track promises returned by entry points, outcome handlers, and screen callbacks.
- Support repeated completion, handoff to a declared successor, cancellation, and restart. Register the successor before delivering the completion so the caller can release the entire chain.
- Expose a router-independent runtime and view host interface for bindings.
