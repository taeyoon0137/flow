/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useLayoutEffect, useMemo, useRef } from "react";
import { Linking } from "react-native";

import type { LinkHandler, NavigationHost } from "@/classes";
import type { FlowLinkingOptions } from "./useFlowLinks.type";

/**
 * ### useFlowLinks
 *
 * Uses the same native URL source for Flows and the router. The initial lookup is shared across
 * Strict Mode effect replays. All navigation happens outside render.
 *
 * @param host - The container's host.
 * @param linking - The router's original linking options.
 * @param onLink - Optional handler for Flow-owned links.
 * @returns Linking options that only forward unconsumed URLs to the router.
 */
export function useFlowLinks(
  host: NavigationHost,
  linking: FlowLinkingOptions | undefined,
  onLink: LinkHandler | undefined,
): FlowLinkingOptions | undefined {
  const initial = useRef<Promise<string | null | undefined> | undefined>(undefined);
  const enabled = onLink !== undefined && linking?.enabled !== false;
  const handler = useRef(onLink);
  const filter = useRef(linking?.filter);
  const receivedLink = useRef(false);
  useLayoutEffect(() => {
    handler.current = enabled ? onLink : undefined;
    filter.current = linking?.filter;
    return () => {
      handler.current = undefined;
    };
  }, [enabled, onLink, linking?.filter]);

  const source = useMemo(() => {
    if (!enabled) return;
    /**
     * ### consume
     *
     * Applies the router's filter before offering an accepted URL to the application ([COMP-16]).
     *
     * @param url - The original native URL.
     * @param startup - Whether this URL came from the asynchronous launch lookup.
     * @returns True if filtered out, superseded or handled by the application.
     */
    const consume = (url: string, startup: boolean) => {
      // A slow initial lookup must not replace a newer deep link ([COMP-16]).
      if (!handler.current || (startup && receivedLink.current)) return true;
      if (filter.current && !filter.current(url)) return true;
      const handled = host.handleLink(url, handler.current);
      if (!startup && (handled || linking)) receivedLink.current = true;
      return handled;
    };
    /**
     * ### subscribe
     *
     * Shares a single URL subscription between the application and the router.
     *
     * @param forward - Receives links that still need screen matching.
     * @returns The source's unsubscribe callback, if it provides one.
     */
    const subscribe = (forward: (url: string) => void) => {
      /**
       * ### receive
       *
       * Forwards an incoming link only if the application leaves it to the router.
       *
       * @param url - The URL delivered by the active subscription.
       */
      const receive = (url: string) => {
        if (!consume(url, false)) forward(url);
      };
      if (linking?.subscribe) return linking.subscribe(receive);
      const subscription = Linking.addEventListener("url", ({ url }) => receive(url));
      return () => subscription.remove();
    };
    return { consume, subscribe };
  }, [enabled, host, linking]);

  useLayoutEffect(() => {
    if (!source) return;
    if (!initial.current) {
      // Preserve the native container's timeout for platforms where getInitialURL can hang.
      const read =
        linking?.getInitialURL ??
        (() =>
          Promise.race([
            Linking.getInitialURL(),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 150)),
          ]));
      initial.current = Promise.resolve()
        .then(read)
        .then((url) => (url && source.consume(url, true) ? null : url))
        .catch((error: unknown) => {
          console.error(error);
          return null;
        });
    }
    // With no router paths, only Flow URLs are handled.
    if (!linking) return source.subscribe(() => {});
  }, [source, linking]);

  return useMemo(() => {
    if (!source || !linking) return linking;
    // consume already applied the original filter, once, before querying the app.
    /**
     * ### getInitialURL
     *
     * Reuses the startup lookup across repeated subscriptions.
     *
     * @returns The shared lookup, or undefined before the first request.
     */
    const getInitialURL = () => initial.current;
    return { ...linking, filter: undefined, getInitialURL, subscribe: source.subscribe };
  }, [linking, source]);
}
