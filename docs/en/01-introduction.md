# 1. Introduction

**Abstract**

When application code opens a screen directly, changing the screen structure can require changes at the call site. This specification presents Flow-based design, an approach to dividing a digital application's functionality by purpose and composing those capabilities. A Contract tells the caller what input to supply and what Outcomes the Flow produces directly. The Flow handles the operations that its purpose requires, including displaying screens and sending network requests. The specification defines when execution can continue after a Flow produces a Completion and how Outcomes travel between Flows. It applies these rules to biometric authentication, application startup, and uploading a post.

## 1.1 Background

Consider an application that requires biometric approval for a payment. If the application organizes its code around screens, the payment code opens an authentication screen and uses the value returned when that screen closes. If the user abandons authentication, the payment code must also know how that screen signals cancellation.

Splitting the authentication screen into a sheet and a dialog requires an edit at every call site that opened the screen. Other callers that need biometric authentication must also account for the way that screen returns its result. If a transition involves a network request, a permission prompt, or a handoff to another application, it is unclear which screen should own that work.

## 1.2 Proposal

In Flow-based design, the payment code invokes a biometric authentication Flow and supplies the reason for authentication. That Flow checks which methods the device supports and starts the appropriate procedure. When authentication completes, the payment code receives a value in the agreed format and proceeds with the payment. The call stays the same if the authentication screens change.

The design has three building blocks.

| Building block | Role |
| --- | --- |
| Flow | The smallest unit of functionality an application can perform. Each Flow serves one purpose. |
| Feature | Groups Flows for organizational purposes. The Feature itself is never executed. |
| Action | An individual operation within a Flow, such as presenting a screen, sending a network request, or invoking another Flow. |

The two Flows in the diagram belong to the same Feature. The Flow on the left starts at its entry point and carries out its Actions in order. At the Flow Invocation Action, the dotted line leads to the entry point of the Flow on the right. When that Flow produces a Completion, the Outcome returns to the Action that invoked it, and the Flow on the left uses the Outcome to proceed to its next Action.

```mermaid
flowchart LR
    subgraph F[Feature]
        subgraph FL1[Flow]
            S1((Entry)) --> A1[/Action/]
            A1 --> A2[/Action: Flow Invocation/]
            A2 --> A3[/Action/]
            A3 --> E1((Completion))
        end
        subgraph FL2[Flow]
            S2((Entry)) --> B1[/Action/]
            B1 --> B2[/Action/]
            B2 --> E2((Completion))
        end
    end
    A2 -. invocation .-> S2
    E2 -. Outcome .-> A2
```

A User Flow describes what the user experiences across several Flows. A Scenario takes one case from a User Flow and lays out the user's experience in a single sequence. Neither is a building block. Both serve as tools for designing and verifying Flows.

## 1.3 Scope

The definitions apply to any digital application that has screens and supports user interaction. Most examples come from mobile applications. The text identifies decisions left to the implementer. The following topics fall outside its scope.

- Implementation in a particular language, framework, or platform
- Visual design of screens
- Server-side design

## 1.4 Conventions

- Core terms such as Feature, Flow, and Action are capitalized. The [Glossary](glossary.md) defines them.
- Normative statements begin with a rule ID such as **[FLOW-1]**. Statements without an ID provide explanations, rationale, or examples.
- Code examples use language-independent pseudocode and are non-normative.

## 1.5 Structure

[Chapter 2](02-flow.md) defines the input a Flow accepts and the Outcomes it produces directly, then shows how a Feature groups related Flows. [Chapter 3](03-action.md) follows the Actions inside an invoked Flow. [Chapter 4](04-execution.md) examines which Actions can remain Live and when the user can return to the same execution.

[Chapter 5](05-composition.md) describes the relationships between executions and explains who receives Completion and Failure when Flows work together. [Chapter 6](06-example.md) applies the rules to three cases and checks the payment design against Scenarios that describe the user's experience. [Chapter 7](07-related-concepts.md) compares other approaches to the same problems. The [Glossary](glossary.md) collects the definitions for reference.

[Next chapter · 2. Flow Contracts and Features](02-flow.md)
