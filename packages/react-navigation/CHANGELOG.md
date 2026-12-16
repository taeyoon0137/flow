# @taeyoon0137/flow-react-navigation

## 1.1.0

### Minor Changes

- Connect static navigators and existing navigation containers with `createFlowNavigation`. Associate each route with its owning execution.
- Register screens through `Feature.from` and inject the execution through `FlowScreenProps`. Infer screen parameters and stack actions from `FlowList`, `ScreenParams`, and the registered root navigator.
- Route native links through the active application before screen matching. Preserve the latest request while the initial URL is pending.
- Guard ordinary departures with `usePreventRemove` while allowing the runtime to release screens on completion, failure, and restart.
