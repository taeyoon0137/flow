/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { Flow, FlowRuntime } from "@taeyoon0137/flow-core";

const host = {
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
 * Holds each invocation independently of any screen.
 */
class Application extends Flow {
  name = "Application";
  failures = [];

  /**
   * ### run
   *
   * Leaves the initial invocation to the test.
   */
  run() {}
}

test("a pending screen callback survives removal of the last view [ACT-6]", async () => {
  const runtime = new FlowRuntime({ host });
  const request = Promise.withResolvers();
  const results = [];
  let editor;

  /**
   * ### Editor
   *
   * Separates the screen lifetime from the pending write.
   */
  class Editor extends Flow {
    name = "Editor";
    failures = [];

    /**
     * ### run
     *
     * Exposes the execution and attaches its only view.
     */
    run() {
      editor = this;
      runtime.attachView(this, "editor");
    }

    /**
     * ### save
     *
     * Delivers the result of the pending request.
     *
     * @returns A promise that settles after delivery, or undefined if the event is ignored.
     */
    save = this.action(async () => this.complete(await request.promise));
  }

  runtime.start(Application);
  runtime.rootFlow.invoke(Editor, { onCompleted: (value) => results.push(value) });
  editor.save();
  runtime.detachView(editor, "editor");
  assert.equal(editor.signal.aborted, false);
  request.resolve("saved");
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(results, ["saved"]);
  assert.equal(editor.signal.aborted, true);
  runtime.dispose();
});

test("releasing an unfinished child during handoff preserves the successor [COMP-9]", () => {
  const runtime = new FlowRuntime({ host });
  const results = [];

  /**
   * ### Preview
   *
   * Keeps a child invocation live while the publisher hands off.
   */
  class Preview extends Flow {
    name = "Preview";
    failures = [];

    /**
     * ### run
     *
     * Attaches the preview until explicitly released.
     */
    run() {
      runtime.attachView(this, "preview");
    }
  }
  /**
   * ### Reader
   *
   * Records when the successor starts.
   */
  class Reader extends Flow {
    name = "Reader";
    failures = [];

    /**
     * ### run
     *
     * Marks the reader as opened before its last Action ends.
     */
    run() {
      results.push("opened");
      this.complete();
    }
  }
  /**
   * ### Publisher
   *
   * Hands off while a child invocation is still active.
   */
  class Publisher extends Flow {
    name = "Publisher";
    failures = [];
    successors = [Reader];

    /**
     * ### run
     *
     * Releases the preview with the completion that starts the reader.
     */
    run() {
      this.invoke(Preview);
      this.complete("saved", { release: true, handoff: { to: Reader } });
    }
  }

  runtime.start(Application);
  runtime.rootFlow.invoke(Publisher, {
    onCompleted: (value, { handedOff }) => results.push(value, handedOff),
  });
  assert.deepEqual(results, ["saved", true, "opened"]);
  assert.equal(runtime.rootFlow.signal.aborted, false);
  runtime.dispose();
});
