# 3. Action

## 3.1 Flow Executions and Actions

**[FLOW-9]** Each Invocation of a Flow creates one Flow Execution. Repeated Invocations of the same Flow create distinct Flow Executions. A Handoff also creates one Flow Execution for the Successor Flow.

**[ACT-1]** An Action is an individual operation within a Flow. Every Action belongs to exactly one Flow Execution.

**[ACT-2]** An Action is not a unit of functionality in its own right. It runs only as part of the Flow it belongs to.

## 3.2 Classes of Action

**[ACT-3]** Actions are classified by what they interact with.

| Class | Interacts with | Kinds |
| --- | --- | --- |
| View Action | The user | Screen (Page), Sheet, Dialog |
| System Action | Systems outside the application | Networking (communication with servers), Local (on-device resources such as storage and hardware), External (other applications, external pages) |
| Flow Invocation | Another Flow | — |

A View Action presents information to the user and accepts input. A System Action interacts with a server, the device, or another application. A Flow Invocation is an Action that runs another Flow and receives its Outcomes. A Flow uses a Handoff to start the next Flow without receiving its Outcomes. A Handoff is not an Action ([Section 5.1](05-composition.md#51-invocation-and-handoff)).

**[ACT-4]** A Flow Invocation is an Action.

Suppose the user presses “Pay” on a payment confirmation screen to begin biometric authentication. The first Action is the Screen accepting the user's input. The second is the payment Flow invoking the authentication Flow. Both Actions belong to the execution of the payment Flow.

## 3.3 How Actions Connect Inside a Flow

**[ACT-5]** The Actions in a Flow form a flowchart that begins at the entry point. How each Action ends determines the next Action or the Flow's Outcome.

Each arrow shows what lets the Flow proceed. For example, choosing “proceed” on the guidance screen starts another Flow. The guidance screen can remain available for the user to return to after the Invocation ([ACT-6]).

```mermaid
flowchart TD
    S((Entry)) --> A[/Networking: check availability/]
    A -->|available| B[/Screen: guidance/]
    A -->|unavailable| F((Failure))
    A -->|network error| F
    B -->|proceed| C[/Flow Invocation/]
    B -->|back| X((Cancellation))
    C -->|Completion| D((Completion))
    C -->|Failure| B
```

From the entry point, follow the path labeled “available → proceed → Completion.” It passes through three Actions. The server confirms availability, the user chooses to proceed from the guidance screen, and the invoked Flow produces a Completion. This Flow then produces its own Completion. The effect of a Failure depends on where it occurs. A network error causes this Flow to produce a Failure, while a Failure from the invoked Flow leads back to the guidance screen.

**[ACT-11]** A Flow need not include any View Actions.

A Flow can fulfill its purpose without a screen if it only needs to look up data, communicate with a server, or check a condition and invoke the appropriate Flow. Even within one Flow, only some paths may need a screen. If a stored session is valid, for example, a Flow can produce a Completion immediately and present a login screen only when the session is invalid. The same Contract governs the Outcomes this Flow produces directly on either path ([FLOW-3]).

[Next chapter · 4. Flow Execution Lifetime and State](04-execution.md)
