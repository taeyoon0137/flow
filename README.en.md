# Flow

[한국어](README.md)

**Flow-based design** divides a digital application's functionality by purpose. Each Flow declares a Contract for the input it accepts and the Outcomes it produces directly. Payment code, for example, requests biometric authentication and uses the Outcome to decide how to proceed. The invoked Flow chooses the authentication method and the screens involved.

This specification explains when a Flow can continue after it produces a Completion and how Completion and Failure are delivered when several Flows work together.

## Reading

1. [Introduction](docs/en/01-introduction.md)
2. [Flow Contracts and Features](docs/en/02-flow.md)
3. [Action](docs/en/03-action.md)
4. [Flow Execution Lifetime and State](docs/en/04-execution.md)
5. [Composing Flows](docs/en/05-composition.md)
6. [Examples](docs/en/06-example.md)
7. [Related Concepts](docs/en/07-related-concepts.md)
8. [Glossary](docs/en/glossary.md)

For React Native, start with [What the app declares](packages/react-navigation/README.en.md#what-the-app-declares). The [Yeobaek sample app](examples/journal/README.en.md) shows how [Core](packages/core/README.en.md) and [React Navigation](packages/react-navigation/README.en.md) work together when writing, saving and reading a journal entry.

## Versions

Published documents live on the `main` branch and are versioned with `vX.Y.Z` tags. The `develop` branch holds work in progress.

## License

[MIT](LICENSE)

## Contributing

The writing process and conventions are described in [AGENTS.md](AGENTS.md) (Korean). Run the consistency check before and after a change.

```bash
pnpm check
```
