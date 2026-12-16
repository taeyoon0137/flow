# 2. Flow Contracts and Features

## 2.1 Definition of a Flow

This design organizes application functionality around Flows.

**[FLOW-1]** A Flow is the smallest unit of functionality an application can perform. Each Flow serves one purpose.

For example, a Flow for writing a note can serve its purpose with a single screen. The Flow defines the task of composing and returning a note and the Contract for that task. Displaying the screen and accepting input is a View Action ([Chapter 3](03-action.md)).

## 2.2 Contract

**[FLOW-2]** A Flow declares a Contract. Its Contract consists of the input the Flow accepts when invoked, the kinds of Outcomes it produces directly, and the format of the value each Outcome carries. If the Flow can perform a Handoff, its Contract also states this and identifies the Successor Flow ([COMP-8]).

For example, a Flow that uploads a post may start a Flow that displays the new post when the upload completes. In that case, the upload Flow's Contract also names that Flow as its Successor Flow.

**[FLOW-3]** The caller depends only on the invoked Flow's Contract and the Failure codes shared throughout the application ([FLOW-7]). It cannot see how the Flow organizes its Actions. A change to that organization leaves the calling code unchanged as long as the Contract stays the same.

In the [biometric authentication example](06-example.md#61-biometric-authentication), the payment Flow supplies a reason for authentication. On Completion, it receives a credential in the format declared in the Contract. It can use that credential to proceed with payment whether the user authenticated by face or fingerprint. Other callers can request biometric authentication under the same Contract.

## 2.3 Entry and Outcomes

**[FLOW-4]** A Flow has a single entry point.

**[FLOW-5]** A Flow may produce Outcomes at several points within it. Each Outcome it produces directly must be declared in its Contract or predefined.

**[FLOW-6]** An Outcome is either a Completion or a Failure. A Completion means that the Flow achieved its purpose and carries the value specified in the Contract. A Failure means that the Flow did not achieve its purpose.

**[FLOW-7]** A Failure carries a code that identifies the kind of Failure. The Contract declares the codes for Failures the Flow produces directly and the format of the value each code carries. The Contract omits Cancellation ([FLOW-8]) and Crash ([FLOW-20]), which are predefined for all Flows. It does not declare Failures propagated by Bubbling ([COMP-14]). Each Failure code has the same meaning and format throughout the application.

When designing a caller, account for Failures that can reach it through Bubbling even if the invoked Flow's Contract does not list them. In the biometric example, the authentication Flow produces `Unavailable` directly if the device supports no authentication method. That is the only Failure code its Contract lists. If fingerprint authentication is locked, an invoked Flow produces `LockedOut`, and that Failure reaches the payment Flow.

The payment Flow can register a Handler that starts password authentication when it receives `LockedOut`. A Handler is a callback that the caller registers for a particular kind of Outcome. Each Failure code has the same meaning and value format wherever it is received, so writing that Handler requires no knowledge of how the authentication Flow works. Grouping codes into ranges also lets a recipient handle an unfamiliar code according to its range. [Section 5.5](05-composition.md#55-handling-failures-and-bubbling) describes when a Failure propagates from one Flow to another.

**[FLOW-8]** Cancellation is a predefined Failure common to all Flows. Any Flow may produce a Cancellation without declaring it in its Contract.

Cancellation means that work on the task stopped. It does not imply that the purpose was impossible to achieve. A typical example is a user leaving the Flow by navigating back. The code for Cancellation is predefined, and all the usual rules for Failures apply ([Chapter 5](05-composition.md)).

**[FLOW-20]** A Crash is a predefined Failure common to all Flows. When an unexpected error keeps a Flow Execution from proceeding, that execution is considered to have produced a Crash. Any Flow may produce a Crash without declaring it in its Contract.

A Crash stands for a problem the design did not anticipate. A typical example is a defect in the implementation that stops a Flow partway. All the usual rules for Failures apply to a Crash as well. A Flow Execution that produces a Crash releases all its Actions, so the user is not left on a screen that has stopped working ([FLOW-13]). An unhandled Crash from an invoked Flow bubbles ([COMP-14]). The parent in the Execution Tree receives a Crash from a Successor Flow. If no Handler matches, [COMP-7] applies.

## 2.4 Feature

A Feature groups Flows from a single area of functionality.

**[FEAT-1]** A Feature is a set of Flows. The Feature itself cannot be executed or invoked.

**[FEAT-2]** Every Flow belongs to exactly one Feature.

**[FEAT-3]** A Feature does not contain other Features.

**[FEAT-4]** Grouping Flows into Features has no effect on how the Flows behave. A Flow keeps the same Contract and behavior when moved to another Feature.

### Grouping Flows

The following list groups an application's Flows by area of functionality. One Feature groups the Flows involved in starting the application. Another groups the Flows for authentication. The designer decides where to draw these boundaries.

```text
ApplicationFeature
├── ApplicationFlow
├── ApplicationInitFlow
└── ApplicationMainFlow

AuthenticateFeature
├── BiometricAuthenticateFlow
├── FacialScanFlow
├── FingerprintScanFlow
├── IrisScanFlow
└── PasswordAuthenticateFlow
```

Indentation shows membership. The list places `BiometricAuthenticateFlow` and `FingerprintScanFlow` at the same level. At runtime, the former can invoke the latter. To see which Flow invokes which, look at what each Flow does, as in the [biometric authentication example](06-example.md#61-biometric-authentication).

The ApplicationFlow is responsible for the application as a whole. Like every Flow, it belongs to one Feature under [FEAT-2]. The example calls that Feature `ApplicationFeature`. It has the same status as any other Feature.

### Visibility

Feature membership alone places no limits on who can invoke a Flow. A designer can expose every Flow in a Feature and recommend which one to invoke for each purpose.

For example, invoke `BiometricAuthenticateFlow` to delegate the choice of authentication method. When fingerprint authentication is required, invoke `FingerprintScanFlow` directly. Each Flow follows its own contract. Designers can also restrict visibility when the application requires it.

[Next chapter · 3. Action](03-action.md)
