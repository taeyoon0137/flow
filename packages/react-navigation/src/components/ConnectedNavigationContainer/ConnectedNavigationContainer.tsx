/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useLayoutEffect, useRef, useState } from "react";

import { NavigationHost } from "@/classes";
import { NavigationHostContext } from "@/contexts";
import { useFlowLinks } from "@/hooks";

import ForeignFlow from "@/functions/ForeignFlow";

import type { NavigationState } from "@react-navigation/native";
import type { ApplicationFlow } from "@taeyoon0137/flow-core";
import type { LinkHandler } from "@/classes";
import type { ConnectedNavigationContainerProps, ContainerReplacement } from "./ConnectedNavigationContainer.type";

/**
 * ### ConnectedNavigationContainer
 *
 * The container, connected to the Flows through one `NavigationHost` for as long as it is
 * mounted.
 *
 * @typeParam Root - The ApplicationFlow that types the link handler.
 * @param props - The navigator and its props.
 * @param props.container - The React Navigation container to mount.
 * @param props.options - The container's props, except `ref`, and the Flows' own.
 * @param props.options.application - The ApplicationFlow. Only the one given on the first mount is
 *   started.
 * @param props.options.onError - Hears of each error thrown by a Flow's code. Omitted, the errors are
 *   reported nowhere but in the Crashes they become.
 * @param props.options.onApplicationTerminated - Hears of the failure that ends the application.
 *   Omitted, an `ApplicationTerminatedError` is thrown outside the runtime's call stack.
 * @param props.options.onLink - Optional native link handler, run before screen matching ([COMP-16]).
 * @param props.options.linking - The original container's link configuration and optional URL source.
 * @param props.options.onReady - Called after the container is ready and the Flows have seen its routes.
 * @param props.options.onStateChange - Called with each new navigation state, after the Flows have seen
 *   it.
 * @returns The container, providing the host to `useFlow`; nothing on the first render, before
 *   the ApplicationFlow has started.
 */
const ConnectedNavigationContainer = <Root extends ApplicationFlow>({
  container: Container,
  options: { application, onError, onApplicationTerminated, onLink, linking, onReady, onStateChange, ...props },
}: ConnectedNavigationContainerProps<Root>) => {
  // The host and its runtime live as long as the component.
  const [replacement, setReplacement] = useState<ContainerReplacement>();
  const [host] = useState(
    () =>
      new NavigationHost(ForeignFlow, (state) =>
        setReplacement((previous) => ({ key: (previous?.key ?? 0) + 1, state })),
      ),
  );
  // The callbacks may change on every render; the runtime calls the latest ones.
  useLayoutEffect(() => host.setCallbacks({ onError, onApplicationTerminated }));

  const [started, setStarted] = useState(false);
  const mounted = useRef(false);
  // The ApplicationFlow starts before the container first renders, so the screens of the routes
  // it renders first find their ForeignFlow Execution when they first call `useFlow`.
  useLayoutEffect(() => {
    mounted.current = true;
    host.start(application);
    setStarted(true);
    return () => {
      mounted.current = false;
      // Strict Mode immediately reattaches the same host. A real unmount leaves it detached.
      queueMicrotask(() => {
        if (!mounted.current) host.dispose();
      });
    };
  }, [host, application]);
  // The host starts exactly the application supplied when it first mounted.
  const links = useFlowLinks(host, linking, onLink as LinkHandler | undefined);
  if (!started) return null;

  return (
    <NavigationHostContext.Provider value={host}>
      <Container
        {...props}
        key={replacement?.key ?? 0}
        initialState={replacement?.state ?? props.initialState}
        ref={host.navigationRef}
        linking={links}
        onReady={() => {
          host.handleReady();
          if (!replacement) onReady?.();
        }}
        onStateChange={(state: Readonly<NavigationState> | undefined) => {
          host.handleStateChange();
          onStateChange?.(state);
        }}
      />
    </NavigationHostContext.Provider>
  );
};

export default ConnectedNavigationContainer;
