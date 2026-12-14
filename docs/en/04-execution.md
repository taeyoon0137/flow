# 4. Flow Execution Lifetime and State

Suppose a user submits an address during payment and then goes back to edit it. Whether the edit continues the original execution or requires a new one depends on which Actions are still Live.

## 4.1 Live Actions and Release

**[ACT-6]** An Action is Live under the conditions listed for its class.

| Class | Condition for being Live |
| --- | --- |
| View Action | The user can see it or return to it. |
| System Action | The operation is in progress. |
| Flow Invocation (Nested Invocation) | The invoked Flow Execution is Live, or any Flow Execution reached from it through Chained Invocation is Live. |
| Flow Invocation (Chained Invocation) | The invocation is in progress. It ends when the target Flow Execution is created. |

**[ACT-7]** Release means removing an Action so that it is no longer Live.

For example, opening an address screen over a payment screen leaves both screens Live as long as the user can go back to the payment screen. Releasing the address screen removes it from the places the user can return to.

## 4.2 Termination of a Flow Execution

To understand when a Flow Execution terminates, first consider why the ApplicationFlow is an exception. It is responsible for the application as a whole, so its execution remains Live even when none of its Actions are Live.

**[FLOW-18]** An application has exactly one ApplicationFlow, which is responsible for the application as a whole. The runtime environment invokes the ApplicationFlow. Every other Flow Execution originates from it, directly or indirectly. RootFlow is another name for the ApplicationFlow.

**[FLOW-10]** A Flow Execution is Live if at least one of its Actions is Live. If none of its Actions are Live, the execution has terminated. When a Flow Execution receives an Outcome, the check for Termination takes place only after it finishes processing that Outcome. Processing an Outcome means running the matching Handler ([COMP-2]). If no Handler matches a Failure, processing consists of Bubbling when the Failure came from a Nested Invocation ([COMP-14]), and there is nothing to process when it came from a Chained Invocation ([COMP-7]). An execution of the ApplicationFlow is an exception to the requirement for a Live Action. It remains Live even when none of its Actions are Live. It terminates when it produces a Failure, when a Restart discards the current Execution Tree ([COMP-10]), or when the runtime environment terminates the application.

**[FLOW-11]** Termination is a state of a Flow Execution. A Flow has no "terminate" operation.

Suppose the payment Flow invokes `AddressFlow` to collect an address. Even if all address screens have been released, the execution stays Live while an address lookup is in progress. Once the last operation finishes and no Handler remains to run, the execution holds no resources. Starting address entry again from the payment screen now requires a new invocation of `AddressFlow`.

**[FLOW-19]** When the ApplicationFlow terminates, the application terminates. During a Restart, however, the application keeps running because a new execution of the ApplicationFlow replaces the previous one ([COMP-10]).

What it means for an application to terminate depends on its runtime environment. On the web, it means closing the page. In an environment where the application cannot terminate itself, it means an abnormal exit.

## 4.3 Completion, Failure, and Termination

**[FLOW-12]** Producing a Completion is distinct from Termination. A Flow Execution may still be Live after producing a Completion. While Live, it can continue and produce another Outcome.

**[ACT-8]** Producing a Completion does not in itself release a Flow's Actions.

If the address screen remains on the stack after the user submits an address, the user can return and edit it. The same execution of `AddressFlow` then produces a second Completion carrying the revised address.

**[FLOW-13]** When a Flow Execution produces a Failure, it releases all its Actions. The execution has therefore terminated and runs no further Handlers.

If address entry fails, the execution releases its screens and any work still in progress. The payment Flow receives the Failure and decides how to proceed.

**[FLOW-14]** If a Flow Execution terminates without ever producing an Outcome, it is considered to have produced a Cancellation.

For example, if an external event releases all the Actions of `AddressFlow` and its execution terminates before its first Outcome, the caller receives a Cancellation. In this example, the payment Flow receives the Cancellation because it made a Nested Invocation of `AddressFlow` ([COMP-4]).

In a Nested Invocation, this rule ensures that the caller receives at least one Outcome by the time the target Flow Execution terminates. The caller has no such guarantee while that execution is Live. For example, a Flow Execution that stays Live waiting for external events may never produce an Outcome ([COMP-16]).

During a Restart, no Outcomes are delivered within the Execution Tree being discarded ([COMP-10]). This includes any Cancellation resulting from Termination without an Outcome.

**[ACT-9]** A Flow may provide a way to release some or all of its Actions. For any Flow other than the ApplicationFlow, the execution terminates once all its Actions have been released ([FLOW-10]).

- If the user must be unable to return to the address screen after Completion, the address Flow can release all its Actions when it produces the Completion. Once no Handler remains to run, that execution has terminated ([FLOW-10], [FLOW-11]).
- A Flow can also close its own screens during a Nested Invocation by releasing just its View Actions. The user can no longer navigate back to those screens. The Nested Invocation stays Live, so the invoking Flow remains Live and receives the nested Flow's Outcome.

## 4.4 Flow State

**[FLOW-15]** A Flow Execution may hold Flow State. The Actions belonging to that execution read and write its Flow State, which persists for as long as the execution is Live.

For example, an Action in `AddressFlow` can record the address the user entered in Flow State. Another Action in the same execution can then read or update the address. The two Actions can share the value without passing it directly to each other.

**[FLOW-16]** An invoked Flow may refer to its caller's Flow State, although this practice is discouraged.

If an invoked Flow depends on its caller's Flow State, the dependency is invisible in the Contract. This makes the Flow harder for a different caller to reuse. Two Flows that need to share information in this way generally exchange it through inputs and Outcomes or keep it available application-wide.

**[FLOW-17]** A Flow may also use application-wide information independently of Flow State.

For example, a Flow can look up a value in application-wide information when the caller omits an input. In that design, the Contract declares the input optional. Other Flows can then invoke the same Flow even if they do not have that value.

[Next chapter · 5. Composing Flows](05-composition.md)
