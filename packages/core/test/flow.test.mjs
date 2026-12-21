/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { createFlow, FlowRuntime } from "@taeyoon0137/flow-core";

const terminated = new WeakSet();
const host = {
  /**
   * ### onTerminate
   *
   * Records each termination independently of view removal.
   *
   * @param flow - The execution that ended.
   */
  onTerminate(flow) {
    terminated.add(flow);
  },

  /**
   * ### releaseViews
   *
   * The fixture attaches keys directly and owns no native views.
   */
  releaseViews() {},

  /**
   * ### reset
   *
   * The fixture has no navigation state to restore.
   */
  reset() {},
};

/**
 * ### Application
 *
 * Holds each invocation independently of any screen. Leaves the initial invocation to the test.
 */
const Application = createFlow(() => {});

test("a pending screen callback survives removal of the last view [ACT-6]", { timeout: 2000 }, async () => {
  const runtime = new FlowRuntime({ host });
  const request = Promise.withResolvers();
  const results = [];
  let editor;

  /**
   * ### Editor
   *
   * Separates the screen lifetime from the pending write. Exposes the execution and attaches its
   * only view.
   */
  const Editor = createFlow((execution) => {
    editor = execution;
    runtime.attachView(execution, "editor");
  });

  runtime.start(Application);
  runtime.rootFlow.prepare(Editor).start(undefined, { onCompleted: (value) => results.push(value) });
  /**
   * ### save
   *
   * The service owns the pending request. Only the screen decides whether to complete.
   *
   * @returns A promise for the screen handler's continuation.
   */
  const save = async () => {
    const [result] = await Promise.all([request.promise]);
    editor.complete(result);
  };
  // The confirmation ends immediately. Only the screen's result handler remains.
  const Confirm = createFlow(({ complete }) => complete());
  editor.prepare(Confirm).start(undefined, { onCompleted: save });
  runtime.detachView(editor, "editor");
  assert.equal(terminated.has(editor), false);
  request.resolve("saved");
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(results, ["saved"]);
  assert.equal(terminated.has(editor), true);
  runtime.dispose();
});

test("releasing an unfinished child during handoff preserves the successor [COMP-9]", () => {
  const runtime = new FlowRuntime({ host });
  const results = [];

  /**
   * ### Preview
   *
   * Keeps a child invocation live while the publisher hands off. Attaches the preview until
   * explicitly released.
   */
  const Preview = createFlow((execution) => {
    runtime.attachView(execution, "preview");
  });
  /**
   * ### Reader
   *
   * Records when the successor starts. Marks the reader as opened before its last Action ends.
   */
  const Reader = createFlow((execution) => {
    results.push("opened");
    execution.complete();
  });
  /**
   * ### Publisher
   *
   * Hands off while a child invocation is still active. Releases the preview with the completion
   * that starts the reader.
   */
  const Publisher = createFlow(
    (execution) => {
      execution.prepare(Preview).start();
      execution.complete("saved", { release: true, handoff: { to: Reader } });
    },
    { successors: [Reader] },
  );

  runtime.start(Application);
  runtime.rootFlow.prepare(Publisher).start(undefined, {
    onCompleted: (value, { handedOff }) => results.push(value, handedOff),
  });
  assert.deepEqual(results, ["saved", true, "opened"]);
  assert.equal(terminated.has(runtime.rootFlow), false);
  runtime.dispose();
});
