# @taeyoon0137/flow-core

## 1.1.0

### Minor Changes

- Define typed Flow contracts with one invocation options object and ordered failure handlers.
- Keep an execution active while it owns views, child invocations, or pending work. Track promises returned by entry points, outcome handlers, and screen callbacks.
- Support repeated completion, handoff to a declared successor, cancellation, and restart. Register the successor before delivering the completion so the caller can release the entire chain.
- Expose a router-independent runtime and view host interface for bindings.
