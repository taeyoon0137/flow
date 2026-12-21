---
"@taeyoon0137/flow-core": minor
"@taeyoon0137/flow-react-navigation": minor
---

Version 1.2.0 changes the public API and requires migration. Replace class-based Flow and Feature declarations with createFlow and createFeature. Prepare calls with useFlow in React or prepare inside an entry point. Pass default handlers when preparing, then call start(input, overrides). Use an onFailed object for all handlers. Spread a class handler such as ...LockedOut.handle(showTimeout) into it for propagated failures. Both forms receive the failure payload. Each invocation keeps its own handlers. In React Navigation, use createFlow with a generic input and completion contract. Declare failures and successors once as named objects. Use fail.Kind(payload) and pass handoff.Target(input) to complete or complete.release. FlowScreenProps infers the owner, route and state. Screen events, subscriptions and requests follow the existing React and client lifecycle. Entry points and result handlers keep their execution live until their returned promises settle. Entry cleanup runs on termination.

Register the Feature barrel once through FeatureList. Declare route inputs in ScreenParams. FlowScreenProps takes only the Flow and screen names, and useNavigation infers the same parameters. Update execution state with setState, use complete.release() for completion with release, and define failures with Failure.define. Failure.Cancelled.ignore handles cancellation explicitly. Import usePreventRemove from React Navigation. Runtime error classes are no longer exported by the binding.
