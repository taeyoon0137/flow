# Glossary

This glossary is the source of the terms. Each row corresponds to the row in the same position in the Korean glossary.

## Building Blocks

| Term | Definition |
| --- | --- |
| **Feature** | A set of Flows. The Feature itself never runs. |
| **Flow** | The smallest unit of functionality an application can perform. Each Flow serves one purpose. |
| **ApplicationFlow** | The Flow responsible for the application as a whole. Its execution remains Live even when it has no Live Actions. Except during a Restart, the application terminates when the ApplicationFlow terminates. |
| **RootFlow** | Another name for the ApplicationFlow. |
| **Action** | An individual operation within a Flow. |
| **View Action** | An Action that interacts with the user. Screen, Sheet, and Dialog are View Actions. |
| **System Action** | An Action that interacts with a system outside the application. Networking, Local, and External are System Actions. |
| **Flow Invocation** | An Action that runs another Flow and receives its Outcomes. |

## Structure of a Flow

| Term | Definition |
| --- | --- |
| **Contract** | A specification of a Flow's input, the kinds of Outcomes it produces directly, and the format of the value each Outcome carries. If the Flow can hand off to another Flow, the Contract also names the Successor Flow. |
| **Outcome** | A Completion or Failure that a Flow produces. |
| **Completion** | An Outcome indicating that the Flow achieved its purpose. |
| **Failure** | An Outcome indicating that the Flow did not achieve its purpose. A Failure carries a code identifying its kind. A Flow Execution that produces a Failure releases all its Actions. |
| **Cancellation** | A predefined Failure common to all Flows. It indicates that the attempt to carry out the Flow was abandoned. |
| **Crash** | A predefined Failure common to all Flows. It indicates that an unexpected error kept the Flow from proceeding. |
| **Flow Execution** | The unit of execution created each time a Flow is invoked or started by a Handoff. |
| **Live** | The state of an Action or Flow Execution in which something can still happen. |
| **Termination** | The state of a Flow Execution with no Live Actions and no received Outcome left to process. The ApplicationFlow is an exception. Its execution stays Live even with no Live Actions. A Flow has no "terminate" operation. |
| **Release** | The removal of an Action. A released Action is no longer Live. |
| **Flow State** | Information belonging to a single Flow Execution. The Actions in that execution read and write it. |

## Composing Flows

| Term | Definition |
| --- | --- |
| **Handler** | A callback the caller registers by kind of Outcome. A Failure Handler covers a specific code or a range of codes. Failure Handlers are checked in registration order, and only the first match runs. |
| **Handoff** | A Handoff occurs when a Flow starts the next Flow as it produces a Completion. A Handoff is not a Flow Invocation. The Flow that hands off does not receive the Successor Flow's Outcomes. |
| **Successor Flow** | A Flow started by a Handoff. In the Execution Tree, its execution shares a parent with the execution of the Flow that handed off to it. If the Successor Flow produces a Failure, that parent receives it. The Failure does not bubble even if the parent has no matching Handler. If the parent is the ApplicationFlow and leaves the Failure unhandled, the application terminates. |
| **Execution Tree** | The tree formed by Flow Executions. Its root is the execution of the ApplicationFlow. |
| **Restart** | An operation in which the runtime environment discards the current Execution Tree and invokes the ApplicationFlow anew. Any Flow Execution can request a Restart. A Restart is not a Flow Invocation. No Outcomes are delivered within the discarded tree. |
| **Bubbling** | When the caller receives a Failure from the invoked Flow and has no matching Handler, it produces that Failure as its own and passes it to its parent in the Execution Tree. |
| **Scenario** | The sequence of Actions a user experiences across Flow boundaries in one particular case. A Scenario has no branches and never runs. |
| **User Flow** | A user experience design artifact that combines the Scenarios for one task and shows where they branch. |
