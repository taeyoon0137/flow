# 6. Examples

Consider an application that uses biometric authentication to approve payments. When devices support different methods, what should the payment Flow request, and which Outcomes should it handle? The first example traces authentication from the payment code and checks which screen the user reaches after a successful fingerprint scan or after going back during the scan. The application startup and post upload examples then show who receives a Successor Flow's Outcomes.

The examples and pseudocode are non-normative. Other designs can serve the same purposes.

## 6.1 Biometric Authentication

### Contract

The payment code invokes `BiometricAuthenticateFlow` to authenticate the user. The listing gives its Contract alongside that of `FingerprintScanFlow`, which performs fingerprint authentication.

```text
flow BiometricAuthenticateFlow
  input      reason: Text
  completed  credential: Credential
  failed     Unavailable

flow FingerprintScanFlow
  input      reason: Text
  completed  credential: Credential
  failed     NotEnrolled | LockedOut
```

Both Flows take a reason for authentication and produce a `Credential` on Completion. They differ in the Failures they produce directly. The Contract of `BiometricAuthenticateFlow` lists `Unavailable`, and the Contract of `FingerprintScanFlow` lists `NotEnrolled` and `LockedOut`. Both omit Cancellation because it is common to every Flow. ([FLOW-7], [FLOW-8])

The caller depends only on the Contract of `BiometricAuthenticateFlow` and the Failure codes shared throughout the application. The methods the device supports and the screens that appear during authentication fall outside the Contract. ([FLOW-3])

### Calling the Flow

```text
flow PaymentFlow
  ...
  Screen: payment confirmation
    on "Pay" ->
      call BiometricAuthenticateFlow(reason: "Approve payment")
        on completed(credential) -> proceed to the payment request
        on failed(LockedOut)     -> invoke the password authentication Flow
        on failed(Cancelled)     -> stay on the payment confirmation screen
```

On Completion, `PaymentFlow` proceeds with the payment request. By the time it receives `LockedOut` or Cancellation, all biometric authentication screens have been released. From the payment confirmation Screen, `PaymentFlow` starts password authentication for `LockedOut` or stays on that Screen for Cancellation. ([FLOW-13], [COMP-13])

Of the Failures it receives, this caller handles `LockedOut` and Cancellation itself and leaves the rest to its parent. The payment example in [Section 5.3](05-composition.md#53-outcome-handlers) also registered a Handler for the remaining codes to offer another authentication method. Both callers handle `LockedOut` even though the biometric authentication Contract does not list it. To see where that code comes from, consider how the authentication Flows work together.

### Feature Structure

This Feature groups the Flow that accepts biometric authentication requests, three Flows that perform face, fingerprint, and iris scans, and one Flow that performs password authentication.

```text
AuthenticateFeature
├── BiometricAuthenticateFlow   authenticates biometrically
├── FacialScanFlow              authenticates by face
├── FingerprintScanFlow         authenticates by fingerprint
├── IrisScanFlow                authenticates by iris
└── PasswordAuthenticateFlow    authenticates by password
```

### How the Flow Works

At the entry point in the diagram, a single Local Action checks which methods the device supports. The Flow can produce an Outcome at several points. ([FLOW-4], [FLOW-5])

```mermaid
flowchart TD
    S((Entry)) --> A[/Local: check the methods the device supports/]
    A -->|face| B1[/Flow Invocation: FacialScanFlow/]
    A -->|fingerprint| B2[/Flow Invocation: FingerprintScanFlow/]
    A -->|iris| B3[/Flow Invocation: IrisScanFlow/]
    A -->|none| F((Failure: Unavailable))
    B1 -->|Completion| C((Completion))
    B2 -->|Completion| C
    B3 -->|Completion| C
```

If the device supports no method, `BiometricAuthenticateFlow` produces `Unavailable` directly. Otherwise, it invokes the Flow for a supported method. The diagram shows the path on which the invoked Flow produces a Completion. A fingerprint scan illustrates both possible Outcomes.

- **Completion.** When `FingerprintScanFlow` authenticates the user, `BiometricAuthenticateFlow` passes on the Completion as its own. A successful face or iris scan follows the same path. ([COMP-4])
- **Failure.** If `FingerprintScanFlow` produces `NotEnrolled`, `LockedOut`, or Cancellation, `BiometricAuthenticateFlow` has no Failure Handler, so it reports the Failure as its own, preserving the code and value. Through Bubbling, its caller can receive a Failure that the Contract does not list. ([COMP-14], [FLOW-7])

This is how `LockedOut` reaches the Handler in `PaymentFlow` that starts password authentication. For `Unavailable` or `NotEnrolled`, Bubbling continues one level further. With no matching Handler, `PaymentFlow` releases its own Actions and passes the same Failure to its parent in the Execution Tree. ([COMP-14])

The only Actions in `BiometricAuthenticateFlow` are the check for supported methods and the Flow Invocations. Every authentication screen the user sees therefore belongs to a Flow that `BiometricAuthenticateFlow` invokes. ([ACT-11])

## 6.2 Scenarios

Consider the payment from Section 6.1 in the order the user experiences it. In the first Scenario, the user approves the payment by fingerprint. In the second, the user goes back during the scan. The right column identifies the Flow that owns each Action.

```text
Scenario: approving a payment by fingerprint

1. Screen: payment confirmation   PaymentFlow
2. Sheet: fingerprint scan        FingerprintScanFlow
3. Screen: payment complete       PaymentFlow
```

```text
Scenario: going back during the fingerprint scan

1. Screen: payment confirmation   PaymentFlow
2. Sheet: fingerprint scan        FingerprintScanFlow
3. Screen: payment confirmation   PaymentFlow
```

The two Scenarios follow the same path through the fingerprint Sheet, then show different screens in the third step. Each Scenario is free of branches. Together they form a User Flow that branches at the fingerprint scan. ([COMP-17], [COMP-18])

The check for supported methods and the payment request are absent because the user cannot see them. `BiometricAuthenticateFlow` presents no screen of its own and appears in neither Scenario. ([COMP-17], [ACT-11])

The same payment confirmation Screen appears in the first and last steps of the second Scenario. When the user goes back during the scan, `FingerprintScanFlow` produces a Cancellation and releases the fingerprint Sheet. `BiometricAuthenticateFlow` reports the Cancellation as its own Failure. At the [call site in Section 6.1](#calling-the-flow), `PaymentFlow` handles it. To check the design against the Scenario, look at where the user ends up. It should be the original payment confirmation Screen. ([FLOW-13], [COMP-13], [COMP-14])

## 6.3 Application Startup

In the biometric example, `PaymentFlow` invokes the authentication Flow and uses its Outcome to proceed with payment. During application startup, the initialization Flow reads the settings, checks the session, and hands off to the main Flow, which provides the application's core functionality. If the main Flow later fails, who receives its Failure?

```text
flow ApplicationFlow
  call ApplicationInitFlow()
    on failed(any) -> call ErrorBoundaryFlow(error)

flow ApplicationInitFlow
  handoff    ApplicationMainFlow

  Local: read stored settings
  Networking: check the session
  handoff ApplicationMainFlow()
```

`ApplicationInitFlow` hands off to `ApplicationMainFlow` as it finishes its preparations. Only the order of execution links these two Flows, so `ApplicationInitFlow` does not receive the main Flow's Outcomes. After the Handoff, the initialization Flow Execution terminates because it has no Live Actions left. The original Invocation of `ApplicationInitFlow` by `ApplicationFlow` stays Live as long as the main Flow Execution is Live. ([COMP-5], [ACT-6])

In the Execution Tree, both Flows are children of `ApplicationFlow`. If `ApplicationMainFlow` fails, its parent receives the Failure. The parent's `on failed(any)` Handler passes any Failure that reaches it to `ErrorBoundaryFlow`. If `ApplicationFlow` leaves a Failure it receives unhandled, the application terminates. ([COMP-7], [COMP-11], [COMP-15])

When `ApplicationMainFlow` terminates, `ApplicationFlow` stays Live even if it has no Live Actions left. ([FLOW-10])

## 6.4 Post Upload

When a user uploads a post from the home screen, the new post appears in the home list and the user sees the post itself. In this design, `HomeFlow` refreshes the list when it receives the upload's Completion. `PostViewFlow`, which runs after the upload, presents the post.

```text
flow PostUploadFlow
  input      draft: Draft
  completed  post: Post
  failed     UploadRejected
  handoff    PostViewFlow

flow HomeFlow
  Screen: home
    on "Write" ->
      call PostUploadFlow(draft)
        on completed(post, handedOff) -> refresh the home list
        on failed(UploadRejected)   -> explain why it was rejected
        on failed(Cancelled)        -> stay on home
```

The `handoff` entry in the Contract names the Successor Flow. The `handedOff` value in a Completion indicates whether a Handoff accompanied that Completion. When `PostUploadFlow` produces a Completion, releases all its screens, and hands off to `PostViewFlow`, `HomeFlow` refreshes its list without presenting a new screen. The execution of `PostUploadFlow` terminates after the Handoff. ([COMP-8], [COMP-9], [COMP-5], [ACT-9], [ACT-6])

Who receives the Outcome that `PostViewFlow` subsequently produces?

- **Completion.** `PostUploadFlow` did not pass on a Completion Handler, so no one receives this Completion. ([COMP-6])
- **Failure.** The screens of `PostViewFlow` are released and the user returns home. Its parent in the Execution Tree, `HomeFlow`, receives the Failure. If it is a Cancellation, the registered Handler runs and the user stays on the home screen. If there is no matching Handler, the Failure goes no further and leaves `HomeFlow` unaffected. ([COMP-7], [COMP-11])

If the user cancels while viewing the post, the Outcome of the completed upload still stands. The new post remains in the home list.

[Next chapter · 7. Related Concepts](07-related-concepts.md)
