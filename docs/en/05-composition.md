# 5. Composing Flows

## 5.1 Invocation and Handoff

**[COMP-1]** A Flow may invoke another Flow.

When a payment requires biometric authentication, the payment Flow invokes the biometric authentication Flow. Other callers can reuse the same authentication Flow. How two Flows are connected depends on whether one needs the other's Outcome. If it does, it invokes the other Flow; if not, it hands off to it.

**[COMP-4]** In a Flow Invocation, the caller receives and handles the target Flow's Outcome, then proceeds based on that Outcome.

Approving a payment by fingerprint involves two Flow Invocations. The payment Flow needs the authentication Outcome before it can proceed with payment. The biometric authentication Flow, in turn, needs the fingerprint scan Outcome before it can report the authentication Outcome.

**[COMP-5]** A Handoff occurs when a Flow produces a Completion and starts the next Flow at the same time. The Flow started by the Handoff is the Successor Flow. A Handoff is not a Flow Invocation. It does not change who receives the Completion. If the Flow producing the Completion was invoked, its caller receives the Completion. If that Flow itself started through a Handoff, its Completion goes to the Completion Handler it received, if any ([COMP-6]). The Flow that hands off does not receive the Successor Flow's Outcomes.

Uploading a post from the home screen and opening it immediately afterward involves both an Invocation and a Handoff. The home Flow invokes the upload Flow. Once the upload succeeds, the upload Flow delivers its Completion to the home Flow as it hands off to the Flow that displays the post. Even if the post fails to open, the upload has already succeeded.

## 5.2 Execution Tree

**[COMP-11]** Flow Executions form an Execution Tree rooted in the execution of the ApplicationFlow. In a Flow Invocation, the target Flow Execution becomes a child of the caller's execution. In a Handoff, the Successor Flow's execution has the same parent as the execution of the Flow that handed off to it. This parent stays the same across successive Handoffs.

**[COMP-20]** The ApplicationFlow cannot perform a Handoff.

The two Flow Executions in a Handoff share a parent. As the root of the Execution Tree, the ApplicationFlow execution has no parent. To start the application over, use a Restart ([COMP-10]).

In the diagram, solid lines join parents to children. The dotted line shows the Handoff from `ApplicationInitFlow` to `ApplicationMainFlow`. Both executions have the ApplicationFlow as their parent.

```mermaid
flowchart TD
    R([ApplicationFlow]) --> I([ApplicationInitFlow])
    R --> M([ApplicationMainFlow])
    I -. Handoff .-> M
    M --> P([PaymentFlow])
    M --> N([NotificationSyncFlow])
    P --> B([BiometricAuthenticateFlow])
```

**[COMP-12]** Several Flow Executions can be Live at once, and a single Flow Execution can have several children at once. The Execution Tree alone defines the structure among Flow Executions. No execution is designated as the current Flow.

Payment and notification synchronization can run at the same time in this example. When the user enters information on the payment screen, focus belongs to the View Action that presented that screen.

## 5.3 Outcome Handlers

**[COMP-2]** When invoking a Flow, the caller registers Handlers by kind of Outcome. A Completion Handler can run several times for a single Invocation. Even if the Flow Execution receiving the Outcome has no Live Actions left, the matching Handler runs. The Flow Execution is checked for Termination only after it finishes processing the Outcome. If a Failure bubbles because no Handler matches it, the check takes place after Bubbling finishes ([COMP-14]).

If the user returns to a screen in a Flow that has already produced a Completion and proceeds again, the same Invocation can yield a second Outcome ([FLOW-12]). A synchronous call that returns a single value or an asynchronous call that settles only once cannot deliver that second Outcome.

When another Completion arrives, the caller is responsible for cleaning up after the work it did in response to the previous one. For example, if returning to an earlier screen has already released all later screens, the caller has no screens left to clean up.

**[COMP-3]** A Failure Handler is registered for a specific code or a range of codes. When a Failure arrives, Handlers are checked in registration order. Only the first Handler that matches the code runs.

The pseudocode below shows the payment Flow's Handlers. A fingerprint lockout leads to password authentication. Cancellation leaves the user on the payment confirmation screen. Registering the Handler for a specific code first ensures that it runs even if a later Handler covers a broader range that includes the code.

```text
call BiometricAuthenticateFlow(reason: "Approve payment")
  on completed(result)   -> proceed with the payment
  on failed(LockedOut)   -> offer password authentication
  on failed(Cancelled)   -> stay on the payment confirmation screen
  on failed(any other)   -> offer another way to authenticate
```

## 5.4 Handoff and Completion

In the example of uploading and then viewing a post, each of the two Flows can produce a Completion. The home Flow receives the upload Completion ([Section 6.4](06-example.md#64-post-upload)).

**[COMP-8]** A Flow that can perform a Handoff declares this capability and names the Successor Flow in its Contract.

**[COMP-9]** A Completion carries predefined information indicating whether a Handoff accompanied it.

In the post example, the upload Flow's Contract names the Flow that displays the post as the Successor Flow. At runtime, the information in the upload Completion lets the home Flow decide whether to present another screen. If the upload Flow has already handed off to the Flow that displays the post, the home Flow simply refreshes its list so the two screens do not overlap.

**[COMP-6]** By default, no one receives the Successor Flow's Completion. During a Handoff, a Flow may pass the Handler that receives its own Completion to the Successor Flow. For a Flow started by an Invocation, that is the Completion Handler its caller registered. For a Flow started by a Handoff, it is the Completion Handler passed on to it. A Handler can therefore be passed on through any number of Handoffs. Only a Handler passed on in this way receives the Successor Flow's Completion. If the Successor Flow's Completion value has a different format from the one the Handler accepts, the Handler cannot be passed on unchanged. The value must be converted to the expected format before it reaches the Handler.

For example, if the upload Flow passes on no Completion Handler, the Flow that displays the post can produce a Completion with no recipient. The upload Completion the home Flow already received still stands.

**[COMP-21]** If a Flow received no Completion Handler, its own Completion has no recipient even when it performs another Handoff. A Completion with no recipient is never delivered and has no effect on the parent in the Execution Tree.

Suppose the home Flow invokes the product details Flow. As the product details Flow produces a Completion, it releases all its Actions and hands off to the payment Flow. It does not pass on a Completion Handler. When the payment Flow also produces a Completion and releases all its Actions, the user returns to the home screen. The home Flow does not receive the payment Flow's Completion, and nothing in the home Flow changes because of it.

## 5.5 Handling Failures and Bubbling

A Flow Execution that produces a Failure releases all its Actions ([FLOW-13]). What happens at the receiving end depends on whether that execution was invoked or started by a Handoff, and on the registered Handlers.

**[COMP-13]** A Flow that receives a Failure handles it if it has a matching Handler. Once it handles the Failure, it continues without failing itself.

**[COMP-14]** If the caller receives a Failure from the invoked Flow and has no matching Handler, it produces that Failure as its own. It preserves the code and value. This is called Bubbling.

During Bubbling, the receiving Flow Execution produces the Failure as its own before the check for Termination ([COMP-2]). Even if the Flow Invocation was its last Live Action, the execution has already produced an Outcome by then. The rule for Termination without an Outcome ([FLOW-14]) therefore does not apply, and the original Failure does not turn into a Cancellation.

For example, a fingerprint lockout causes `FingerprintScanFlow` to produce `LockedOut`. Its caller, `BiometricAuthenticateFlow`, has no matching Handler. At each step up the tree in the diagram, the execution that produced the Failure releases all its Actions and terminates ([FLOW-13]). When the `LockedOut` Handler in `PaymentFlow` runs, Bubbling stops and password authentication begins.

```mermaid
flowchart BT
    C([FingerprintScanFlow]) -- Failure: LockedOut --> B([BiometricAuthenticateFlow])
    B -- no Handler: Bubbling --> A([PaymentFlow])
    A -- handled: password authentication --> A
```

If the payment confirmation screen is still in place, the payment Flow can start password authentication from that screen. If it has already released the screen or never presented one, the Handler still runs and determines the next Action ([ACT-9], [COMP-2]).

The same rules apply to Cancellation. If the user should stay on the caller's screen after navigating back out of the invoked Flow, the caller needs a Cancellation Handler. An implementation can have Flows with a Live View Action handle Cancellation by default, so there is no need to write the same Handler each time. This choice is up to the implementer.

**[COMP-7]** When a Successor Flow produces a Failure, its parent in the Execution Tree receives it ([COMP-11]). The parent looks for a matching Failure Handler among the Handlers it registered for the Flow Invocation that led to the Handoff. It does not check Handlers registered for other Flow Invocations. If no Handler matches, the Failure does not bubble. The Successor Flow's execution simply terminates. If the ApplicationFlow receives this Failure and leaves it unhandled, however, the application terminates under [COMP-15].

In the post example, the home Flow invokes the upload Flow, which then hands off to the Flow that displays the post. The upload Flow and the Successor Flow are both children of the home Flow, so the home Flow receives a Failure if the post fails to open. The home Flow has already acted on the upload Completion and can proceed independently of the Outcome of opening the post. Even without a matching Handler, it therefore does not produce that Failure as its own. If the receiving parent is the ApplicationFlow, [COMP-15] applies.

Even when the Failure does not bubble, the usual rules for Termination still apply to the parent. Suppose the Successor Flow's execution terminates, leaving the parent with no Live Actions. If the parent has never produced an Outcome, it is considered to have produced a Cancellation ([FLOW-14]). This Cancellation is delivered along the same path and follows the same rules as any other Failure the parent produces. If the parent is the ApplicationFlow, this case does not arise, because its execution stays Live even with no Live Actions ([FLOW-10]).

If the invoked Flow can perform a Handoff, consider how the caller should respond if the Successor Flow fails. The designer decides whether to register a Handler for that Failure and which screen to show the user afterward, based on the needs of the service.

**[COMP-15]** If the ApplicationFlow receives a Failure and leaves it unhandled, the application terminates. This rule applies to Failures from both invoked Flows and Successor Flows ([COMP-7]).

In a well-designed application, Flows below the ApplicationFlow handle most Failures. A Failure should rarely reach the ApplicationFlow. If one does, the ApplicationFlow can receive it and pass it to a Flow dedicated to handling errors, such as `ErrorBoundaryFlow`.

The table compares where the target Flow's Outcomes go in the fingerprint and post examples.

| Outcome delivery | Invocation of the fingerprint scan Flow | Handoff to the Flow that displays the post |
| --- | --- | --- |
| The target produces a Completion | The biometric authentication Flow receives it and completes authentication. | The home Flow's Completion Handler receives it only if the upload Flow passed it on. |
| The target produces a Failure | The biometric authentication Flow receives it. | The home Flow receives it as the parent of the Flow that opens the post. |
| The recipient has no matching Failure Handler | The biometric authentication Flow produces the Failure as its own and passes it to the payment Flow ([COMP-14]). | The Failure stops at the home Flow. |

## 5.6 Termination and Release in the Execution Tree

A parent in the Execution Tree remains Live while its child is Live, so it cannot terminate before the child. A Flow Invocation remains a Live Action in the parent while the invoked Flow Execution is Live. It also remains Live while any execution reached from that Flow Execution through one or more Handoffs is Live ([ACT-6], [FLOW-10]).

A Handoff is not an Action, so a Flow cannot keep its own execution Live simply by handing off. That execution stays Live if it still has a Live Action, such as a screen the user can return to.

Suppose A invokes B, and B either invokes C or hands off to C. Assume that A is not the ApplicationFlow and that A and B have no other Live Actions. Also assume that no Handler starts a new Action on receiving an Outcome.

- **B invokes C.** While C is Live, its parent B and in turn A remain Live. The executions terminate in the order C, B, A.
- **B hands off to C.** Once the Handoff is complete, B has no Live Actions left and terminates. A, the parent of C, stays Live while C is Live and terminates after C.

Under these assumptions, C's Termination and the Terminations that follow from it are processed at the same time. If B invoked C, then C, B, and A appear to terminate together. If B handed off to C, then C and A appear to terminate together. B already terminated when it finished the Handoff ([ACT-6], [COMP-2]).

**[ACT-10]** Releasing a Flow Invocation releases all Actions of the invoked Flow Execution. It also releases all Actions of every Flow Execution reached from the invoked execution through one or more Handoffs. Each child in the Execution Tree terminates before its parent.

Suppose the payment Flow invokes the address Flow and then produces a Failure while the user is entering an address. Release starts at the payment Flow. Releasing all its Actions releases the Invocation of the address Flow. This in turn releases all the address Flow's Actions. The address Flow terminates first, followed by the payment Flow. These two Terminations are also processed at the same time and appear simultaneous to the user.

If the address Flow has yet to produce an Outcome, its Termination counts as a Cancellation ([FLOW-14]). The payment Flow has already failed and runs no Handler for it ([FLOW-13]). Designs generally avoid having a parent fail while its child is still in progress.

A Restart replaces the entire tree while the application is running.

**[COMP-10]** In a Restart, the runtime environment discards the current Execution Tree and invokes the ApplicationFlow anew. Any Flow Execution can request a Restart at any time. A Restart is not a Flow Invocation. All Actions in the previous tree are released, and every Flow Execution in that tree terminates. During this process, no Outcomes are delivered and no Handlers run within the previous tree. The new execution of the ApplicationFlow becomes the root of a new Execution Tree and is unaffected by the Release of the previous tree.

For example, when the user signs out from the settings screen, the settings Flow can request a Restart. The runtime environment releases all Actions in the previous tree, including the settings screen, and invokes the ApplicationFlow anew. Any execution in the previous tree that never produced an Outcome is considered to have produced a Cancellation ([FLOW-14]). Because no Outcomes are delivered within that tree during a Restart, the previous execution of the ApplicationFlow never receives that Cancellation. As a result, [COMP-15] does not apply.

## 5.7 Entry from Outside

**[COMP-16]** When entry originates outside the application, as with a push notification or a deep link, a System Action belonging to a Live Flow Execution receives it. That Flow invokes the Flow appropriate to the entry.

External entry is handled within the Execution Tree. Typically, a Flow with no screen keeps a single System Action Live to wait for external events. Each time an event arrives, the Flow invokes the corresponding Flow.

## 5.8 Scenario and User Flow

Suppose two users reach the fingerprint prompt from the payment confirmation screen. One authenticates and sees the payment completion screen. The other cancels and returns to the confirmation screen. Tracing what each user experiences gives two paths through the same task.

**[COMP-17]** A Scenario follows one concrete case across Flow boundaries. It lists the Actions the user experiences in a single sequence, in the order they occur. The sequence has no branches and excludes Actions the user does not see.

**[COMP-18]** A User Flow overlays the Scenarios for a single task and shows where they branch.

**[COMP-19]** Scenarios and User Flows are never executed and cannot be invoked. They only describe what users experience when Flows are composed.

| Concept | What it represents | Branches | Scope |
| --- | --- | --- | --- |
| Flow | A unit that serves one purpose and can be invoked. | Yes | One Flow, including Actions the user does not see. |
| User Flow | The Scenarios for one task, overlaid. | Yes | Spans Flows and includes only what the user sees. |
| Scenario | What the user experiences in one case, in order. | No | Spans Flows and includes only what the user sees. |

Both payment Scenarios include screens belonging to `PaymentFlow` and `FingerprintScanFlow`. Between those two Flows, `BiometricAuthenticateFlow` selects the authentication method. It presents no screen and therefore appears in neither Scenario ([ACT-11]). The two paths are traced in full in [Section 6.2](06-example.md#62-scenarios).

## 5.9 How Design Proceeds

Even before it is clear which parts of a design can be reused, a designer can describe what a user experiences in a specific case. The following non-normative procedure uses those accounts to identify Flow boundaries.

1. Write Scenarios for cases in which the task goes as intended. Add cases where it fails and where the user leaves partway through.
2. Overlay the Scenarios to draw a User Flow. Combine the steps they share and mark the points where their paths diverge as branches.
3. Identify individual Flows in the User Flow, either as you draw it or afterward. A sequence that serves an independent purpose or recurs across several User Flows is a candidate.
4. Define the Contract for each Flow and fill in the Actions the user does not see.
5. Verify the design against the original Scenarios. When the Flows invoke one another, check that the user's experience matches each Scenario.

The same process applies to an existing application. Observe how it behaves, record the Scenarios, and follow the remaining steps in order.

[Next chapter · 6. Examples](06-example.md)
