# 7. Related Concepts

Several approaches can separate a request for biometric authentication from the screen that performs it. To understand what each approach covers, consider what the caller specifies, how operations beyond the screen are represented, and what results the caller can expect. Two further criteria are how far failures propagate and when execution ends. This comparison is non-normative.

## 7.1 The Coordinator Pattern

In the Coordinator pattern [1][2], a screen simply tells its Coordinator what happened. The Coordinator is a separate object responsible for navigation, including presenting the next screen. A Coordinator can have child Coordinators, forming a hierarchy.

In both designs, a screen need not know the sequence it belongs to, and the units that organize that sequence form a hierarchy. A Coordinator manages screen transitions. A Flow serves one purpose and treats all the operations involved as Actions, whether they present a screen, communicate with a system, navigate outside the application, or invoke another Flow.

The distinction becomes apparent when there is a result to report. The Coordinator pattern leaves open how a Coordinator returns a result to its parent, how failures propagate, and what determines a Coordinator's lifetime. The caller of a Flow depends only on its Contract and the shared application-wide Failure codes. The Contract specifies the form of input and Outcomes, and the composition rules describe how Bubbling works. Rule [FLOW-10] specifies how Live Actions determine a Flow Execution's lifetime, including the exception for ApplicationFlow.

## 7.2 State Machines and Statecharts

A state machine describes a system in terms of its states and the transitions between them. A statechart [3] adds a hierarchy of states and allows parallel states.

A Flow's internal flowchart ([ACT-5]) can also be expressed as a state machine. Each Action corresponds to a state, and the event that lets the Flow proceed supplies the condition for a transition. For example, choosing “proceed” on the guidance screen triggers the transition to invoking another Flow ([Section 3.3](03-action.md#33-how-actions-connect-inside-a-flow)). Flows invoking other Flows correspond to a hierarchy of states. Multiple Flow Executions that are Live at the same time ([COMP-12]) correspond to parallel states.

At any given moment, a state machine describes behavior with a single state configuration. An implementer can use this representation within a Flow. Flow-based design also provides rules for dividing the application into callable units and determining the lifetime of an execution. For example, if a screen remains accessible after Completion, the user can return to it and continue within the same execution ([FLOW-12]).

A state machine specifies no separate agreement with a caller. A Flow's Contract describes the input it accepts and the Outcomes it produces directly. Access to the caller's Flow State ([FLOW-16]) and the use of application-wide information ([FLOW-17]) both fall outside the Contract.

## 7.3 Navigation Graphs

A navigation graph declares screens as nodes and the transitions between them as edges. Nesting one graph inside another groups related screens into a unit [4].

Nested graphs and Flows can both group several screens under a single entry point. In a navigation graph, the caller specifies a destination. Receiving a result from that destination requires a mechanism separate from the graph structure.

The caller of a Flow specifies a purpose. The Flow's Actions can include operations beyond the screen. For example, a caller requesting biometric authentication can receive the Outcome of the invocation without knowing how the device was checked or which screen appeared.

## 7.4 User Flows in User Experience Design

In user experience design, a User Flow describes the typical steps a person takes to achieve one specific goal within a product [5]. A common representation is a flowchart showing the user's actions and the system's responses in sequence.

This document uses User Flow in the same sense ([COMP-18]). In the [payment example](06-example.md#62-scenarios), going back during the fingerprint scan is one Scenario ([COMP-17]). Combining it with the Scenario in which the user approves the payment gives a User Flow. This diagram covers the whole task. The Flow that checks the authentication methods without presenting a screen is absent. A Flow that presents a screen under certain conditions appears only on those paths ([ACT-11]).

A User Flow is a design artifact that usually depicts a typical or ideal path. It leaves open which units implement the experience and how to invoke them. In Flow-based design, designers combine Scenarios into a User Flow and identify smaller Flows within it, each with its own purpose ([Section 5.9](05-composition.md#59-how-design-proceeds)). Their Contracts and the composition rules describe how those Flows communicate Completion and Failure, including Cancellation when the user stops partway through.

Guidance on presenting screens offers a related idea. In a design talk, Apple describes how a modal takes users out of the information hierarchy so they can focus on a self-contained task [6]. Starting and finishing one distinct task in a modal is similar to carrying out one purpose in a Flow.

## 7.5 Use Cases

A use case [7][8] expresses one unit of an application's work in terms independent of screens. In a layered architecture, the screen layer invokes the use case and displays the result it receives.

Both Flows and use cases let callers invoke a unit by purpose. For example, a caller can request biometric authentication without specifying an authentication screen.

The two approaches differ in where they handle interaction with the user. A use case contains no screens, so if it needs input partway through, the screen layer outside the use case handles it. A Flow includes the screens it needs as its own Actions. A single Flow Invocation can therefore cover a task that takes several interactions with the user.

## 7.6 Presenting a Screen for a Result

Several platforms let a caller present a screen and receive a result when it closes [9]. Invoking a screen much like a function resembles invoking a Flow.

The choice of target matters when the screens change. If the call targets a screen, splitting it into several screens or replacing it with a screenless operation changes the call site. When the call specifies a purpose such as biometric authentication, those changes stay within the Flow as long as its Contract holds ([FLOW-3]).

The two approaches also differ in when the caller receives a result. A screen returns a result once, when it closes. A Flow can leave a screen in place after producing a Completion. If the user returns to that screen and continues, the caller can receive another Outcome from the same invocation ([COMP-2]).

## 7.7 Summary

Each column compares how the approaches address one question. For example, a use case and a Flow both let the caller specify a purpose, but differ in whether they include screens needed along the way. “Not specified” means the concept leaves that question open.

| Concept | What the caller invokes | Operations beyond screens | Agreement with the caller | Failure propagation | Lifetime |
| --- | --- | --- | --- | --- | --- |
| Coordinator pattern | Coordination of screen transitions | Not specified | Not specified | Not specified | Not specified |
| State machine | Not applicable | Can be expressed | Not specified | Expressed as transitions | Expressed as states |
| Navigation graph | A destination | Not covered | A separate mechanism | Not specified | The screen stack |
| User Flow | Not applicable (a design deliverable) | Only what the user sees | Not specified | Usually not covered | Not specified |
| Use case | A purpose | Contains no screens | Input and output | Per the calling convention | One call |
| Presenting a screen for a result | A screen | Not covered | The form of the result | Part of the result | Until the screen closes |
| Flow-based design | A purpose | Included as Actions | Contract | A Failure from an invoked Flow bubbles if no Handler matches ([COMP-14]). Failures from a Successor Flow follow [COMP-7] | While a Live Action remains (except for ApplicationFlow, [FLOW-10]) |

In the [biometric authentication example](06-example.md#61-biometric-authentication), the payment code supplies a reason and proceeds with the payment when it receives the credential promised by the Contract. If the user goes back during the fingerprint scan, the same call site handles Cancellation and keeps the payment confirmation screen in place. The Contract and the application-wide Failure codes give the caller enough information to handle both cases. The authentication Flows choose the method supported by the device and manage the screens involved.

## 7.8 References

1. S. Khanlou, "The Coordinator," 2015. <https://khanlou.com/2015/01/the-coordinator/>
2. S. Khanlou, "Coordinators Redux," 2015. <https://khanlou.com/2015/10/coordinators-redux/>
3. D. Harel, "Statecharts: A visual formalism for complex systems," *Science of Computer Programming*, vol. 8, no. 3, pp. 231–274, 1987. doi:10.1016/0167-6423(87)90035-9
4. Android Developers, "Nested graphs." <https://developer.android.com/guide/navigation/design/nested-graphs>
5. Nielsen Norman Group, "User Journeys vs. User Flows." <https://www.nngroup.com/articles/user-journeys-vs-user-flows/>
6. Apple, "Explore navigation design for iOS," WWDC22. <https://developer.apple.com/videos/play/wwdc2022/10001/>
7. I. Jacobson et al., *Object-Oriented Software Engineering: A Use Case Driven Approach*. ACM Press / Addison-Wesley, 1992.
8. R. C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*. Prentice Hall, 2017.
9. Android Developers, "Get a result from an activity." <https://developer.android.com/training/basics/intents/result>
