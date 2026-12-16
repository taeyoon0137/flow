/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * ### ProblemReport
 *
 * Collects the problems the checks find and prints them.
 */
class ProblemReport {
  /**
   * ### problems
   *
   * The problems found so far, each led by the path of its file.
   */
  private readonly problems: string[] = [];

  /**
   * ### add
   *
   * Records a problem.
   *
   * @param path - The file the problem is in, relative to the repository root.
   * @param message - What is wrong.
   */
  add(path: string, message: string): void {
    this.problems.push(`${path}: ${message}`);
  }

  /**
   * ### print
   *
   * Prints the problems, or `summary` when there are none.
   *
   * @param summary - What was checked, printed when nothing is wrong.
   * @returns The exit code: 1 when there are problems, 0 otherwise.
   */
  print(summary: string): number {
    if (this.problems.length === 0) {
      console.log(`OK  ${summary}`);
      return 0;
    }
    for (const problem of this.problems) console.log(`FAIL  ${problem}`);
    console.log(`\n${this.problems.length} problem(s)`);
    return 1;
  }
}

export default ProblemReport;
