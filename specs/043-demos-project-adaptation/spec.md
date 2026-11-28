# Feature Specification: Adapt Smoosic and Demos for Regression Testing and Feature Demos

**Feature Branch**: `043-demos-project-adaptation`

**Created**: 2026-11-28

**Status**: Draft

**Input**: User description: "I'd like to start to adapt the current project to the related Demos project in '../Demos' directory. That project is currently a little behind Smoosic 2.0.4 because some signatures have changed. We will use that project to create real visual and logical regression tests, as well as demo features of Smoosic."

## Background

Smoosic (this repository) is the music notation library and application. The Demos project is a sister repository of small web pages that use Smoosic only through its public, packaged interface, the way an outside developer would. Its pages today are the full editor, a synchronous score demo, an asynchronous (real-time) score demo, a custom menu and dialog demo, a file-conversion demo, and two pages that load a score from a file or from MusicXML.

The Demos project was written against an older Smoosic. Since then some public signatures have changed (for example, changing the page layout through the score view now also needs the previous layout), so the demos no longer build cleanly against the current release. Nothing yet tells the Smoosic maintainers when a change breaks the Demos.

This feature is a first step. It brings the two projects back into step and lays the base for the Demos project to become the home of the regression tests that need a real browser and for showing off Smoosic features. It does not try to cover all of Smoosic.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Demos build and run against the current Smoosic (Priority: P1)

A maintainer or outside developer gets the Demos project, installs it and builds it. It builds without errors against the current Smoosic release, and every demo page opens, shows its score and behaves as its description says.

**Why this priority**: Nothing else is possible until the Demos work. Tests built on a broken demo base would fail for the wrong reasons, and the demos are also the first example code a new Smoosic user reads.

**Independent Test**: Follow the Demos README on a clean checkout: install, build, start the local server and open each demo page. The build reports no errors and each page shows a rendered score with no error message in the page or the browser console.

**Acceptance Scenarios**:

1. **Given** a clean checkout of the Demos project and the current Smoosic release, **When** the maintainer builds it, **Then** the build finishes with no type errors and no warnings caused by the Smoosic interface.
2. **Given** the built Demos, **When** the maintainer opens each of the demo pages, **Then** each page renders its score, and the scripted steps in the synchronous and asynchronous demos run to the end.
3. **Given** the asynchronous demo, **When** it reaches the step that changes the page layout, **Then** the layout changes as the demo's comment describes, using the current way of making that change.
4. **Given** any other place where a demo uses an interface that has changed, **When** the demos are built and run, **Then** it uses the current form and the demo's visible result is unchanged.
5. **Given** the Demos project has changes that are not yet committed, **When** it is brought up to date, **Then** those changes are kept and not overwritten.

---

### User Story 2 - Logical regression checks through the public interface (Priority: P2)

A maintainer runs one command in the Demos project and gets a pass or fail answer for a set of logical checks. Each check loads a known score or builds one, does something a user or an application developer would do through the public Smoosic interface (open and save in each supported format, edit notes, change measures, undo), and compares the result to what is expected.

**Why this priority**: Smoosic's own tests exercise the source directly. These checks add the view of a consumer of the published library, where a missing or changed export, or a broken packaging, shows up. They need no pixel comparison, so they are stable and cheap to run.

**Independent Test**: Run the logical checks in the Demos project against the current release. All pass. Then change the expected result of one check; it fails, and the report names the check and what differed.

**Acceptance Scenarios**:

1. **Given** the reference scores, **When** each is saved in a supported format and loaded again, **Then** the reloaded score has the same structure (staves, measures, notes, pitches and durations) as the original.
2. **Given** a reference score and a scripted edit through the public interface, **When** the edit runs, **Then** the score has the expected content afterwards, and undo restores the original.
3. **Given** the checks are run with no network access, **When** they start, **Then** they use only scores stored in the Demos project and do not fail because a remote file or sound sample cannot be fetched.
4. **Given** one check fails, **When** the run ends, **Then** the other checks still run, and the final report lists every failed check by name with the expected and actual result.

---

### User Story 3 - Visual regression checks (Priority: P2)

A maintainer runs the visual checks in the Demos project. Each reference score is drawn in a real browser at a fixed size, and the picture is compared with a stored baseline picture. Differences are reported by score and page. When a rendering change is intended, the maintainer reviews the differences and replaces the baselines on purpose.

**Why this priority**: Smoosic's constitution gives rendering regression a lower priority than logic, but a drawing change that nobody intended (a moved beam, a collided symbol, a changed spacing) can only be caught by looking at the drawing. The Demos project is where that kind of test is meant to live.

**Independent Test**: With no change to Smoosic, run the visual checks twice in a row. Both runs report no differences. Then make a small deliberate change to the way one reference score is drawn; the next run reports a difference for that score and shows the baseline, the new picture and where they differ.

**Acceptance Scenarios**:

1. **Given** stored baselines for the reference scores, **When** the visual checks run against an unchanged Smoosic, **Then** every score matches its baseline.
2. **Given** a change that moves or alters something in the drawing, **When** the visual checks run, **Then** the affected scores are reported as different, each with the baseline, the new picture and a view of the difference.
3. **Given** a reported difference that is intended, **When** the maintainer approves it, **Then** the baseline is replaced for those scores only, and the next run passes.
4. **Given** a score that spans several pages, **When** it is checked, **Then** each page is compared separately and a difference names the page.
5. **Given** the drawing of a score is not finished (fonts or asynchronous rendering still in progress), **When** the picture would be taken, **Then** the check waits until rendering is complete, so that timing does not cause false differences.

---

### User Story 4 - Know early when a Smoosic change breaks the Demos (Priority: P2)

Before a Smoosic release, the maintainer runs one command that builds the Demos against the local, unreleased Smoosic and runs the logical and visual checks. A change to a public signature that the demos use shows up as a failure at that point, not after publishing.

**Why this priority**: Today's out-of-date Demos are the result of nobody being told when signatures changed. Closing that gap keeps the Demos and the tests useful.

**Independent Test**: In a scratch copy, change a public signature that a demo uses, run the command and see a clear failure that names the demo file and the signature. Undo the change and the command passes.

**Acceptance Scenarios**:

1. **Given** the Demos project and a local build of Smoosic, **When** the maintainer runs the combined check, **Then** the Demos are built against that local build, not the published one, and the logical and visual checks run.
2. **Given** Smoosic changes a public signature used by a demo, **When** the combined check runs, **Then** it fails and names the file and the problem.
3. **Given** a release is made, **When** the Smoosic change notes are written, **Then** they list public signature changes, so that a Demos maintainer can see what to update.

---

### User Story 5 - Demos that show recent features (Priority: P3)

A person looking at Smoosic's demos can see what the recent releases added. A small number of demos show features with a short scripted example, in the same style as the existing synchronous and asynchronous demos, and they are also reference scores for the regression checks.

**Why this priority**: Showing features is the other stated aim, but it is of less urgency than getting the base working and the checks running. A few demos are enough for this first step.

**Independent Test**: Open the new demos from the demo index. Each one runs without errors and shows its feature in the finished score, and the same score is in the regression check set.

**Acceptance Scenarios**:

1. **Given** the demo index, **When** a person opens a new feature demo, **Then** it runs the scripted steps and ends with a score that shows the feature.
2. **Given** a feature demo's score, **When** the regression checks run, **Then** that score is included in both the logical and the visual checks.

---

### Edge Cases

- A demo or check depends on a remote file (a score, a sound sample, a stylesheet) and the machine is offline or the file has moved. The logical checks must not depend on the network; the demo pages may degrade, as the README already says for pages opened straight from disk, but must not throw errors that stop the score from rendering.
- Different machines have different fonts, browser versions and display scaling, which change a drawing slightly. The visual checks must use a fixed browser setup and size and a stated tolerance, so that the same Smoosic gives the same answer on every machine used for the checks.
- Rendering and playback setup are asynchronous. A check that looks too soon must not report a difference or a failure caused only by timing.
- A reference score is long and spans several pages, or has several staves, voices, tuplets, repeats and endings, lyrics or text. Each must be checked at a reasonable size without making a run unreasonably slow.
- The Demos project has uncommitted work (a newer Smoosic version number, a rebuilt output file). Bringing it up to date must not discard that work.
- A visual baseline is out of date because of an intended rendering change. The maintainer must be able to see the differences and approve them deliberately; baselines must never be replaced silently.
- A new Smoosic release changes behavior but not a signature. The logical and visual checks, not the build, are what catch it.
- The published Smoosic release and the local, unreleased build differ. It must always be clear which of the two a run used.

## Requirements *(mandatory)*

### Functional Requirements

**Bringing the projects back in step**

- **FR-001**: The Demos project MUST build with no errors against the current Smoosic release.
- **FR-002**: Every demo page MUST open and render its score, and the scripted steps of the demos MUST run to the end, using the current Smoosic interface.
- **FR-003**: Where a demo used an interface whose signature has changed, the demo MUST be changed to the current form and keep its visible behavior; this includes the layout change in the asynchronous demo.
- **FR-004**: Updating the Demos project MUST NOT discard changes in it that are not yet committed.
- **FR-005**: Anything the demos need from Smoosic that is not available through its public exports MUST be made available there, without breaking existing users of the library.
- **FR-006**: The Demos documentation MUST say which Smoosic version it matches and how to build and run each demo.

**Logical checks**

- **FR-007**: The Demos project MUST provide one command that runs all logical checks and reports pass or fail for each, with the expected and actual result for each failure.
- **FR-008**: The logical checks MUST use Smoosic only through its public, packaged interface.
- **FR-009**: The logical checks MUST cover, for a starter set of reference scores: saving and loading in each file format the library supports, scripted edits and their undo, and the structure of the result (staves, measures, notes, pitches, durations).
- **FR-010**: The logical checks MUST NOT need network access, and the reference scores MUST be stored in the Demos project.
- **FR-011**: A failed check MUST NOT stop the other checks from running.

**Visual checks**

- **FR-012**: The Demos project MUST provide one command that draws each reference score page in a real browser at a fixed size and compares it to a stored baseline.
- **FR-013**: A difference MUST be reported by score and page, with the baseline, the new picture and a view of where they differ.
- **FR-014**: The visual checks MUST wait until a score has finished rendering before the picture is taken.
- **FR-015**: Baselines MUST only be replaced by an explicit approval step, for the chosen scores only.
- **FR-016**: The visual checks MUST give the same result for the same Smoosic on every run on the machines used for the checks: a stated browser setup, a stated tolerance, and no network dependence.
- **FR-017**: The reference score set MUST include examples of at least: several staves, more than one voice, tuplets, chords, ornaments and articulations, lyrics or text, repeats and endings, different time and key signatures, different clefs, and a score of more than one page.

**Detecting drift**

- **FR-018**: The Demos project MUST provide a way to build and test against a local, unreleased Smoosic build instead of the published one, and every report MUST say which one was used.
- **FR-019**: One combined command MUST build the Demos, run the logical checks and run the visual checks, and fail if any of them fail.
- **FR-020**: The Smoosic change notes MUST list public signature changes that could break users of the library.

**Feature demos**

- **FR-021**: The Demos project MUST add feature demos for at least two recent Smoosic features, each as a scripted example that ends in a score showing the feature, linked from the demo index.
- **FR-022**: Each feature demo's score MUST be part of the reference set for the logical and the visual checks.

### Key Entities

- **Demo**: A page and script in the Demos project that uses Smoosic through its public interface to show a feature or a way of using the library.
- **Reference score**: A score stored in the Demos project, used by demos and by the checks. It has a name, the features it covers, and the pages that are compared.
- **Logical check**: A named test that does something through the public interface and compares the resulting score or data with an expected result.
- **Visual baseline**: A stored picture of one page of a reference score, drawn under the fixed browser setup, with which later drawings are compared.
- **Difference report**: For each differing page, the score name, page number, baseline, new picture and difference view, and whether it was approved.
- **Smoosic source**: Either the published release or the local, unreleased build that the Demos are built and tested against.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a clean checkout, following the Demos README, a maintainer reaches a successful build and all demo pages showing their scores with no error messages in under 10 minutes.
- **SC-002**: 100% of the demo pages, including the new feature demos, render and finish their scripted steps with no uncaught errors.
- **SC-003**: The whole set of logical checks finishes in under 5 minutes, and a deliberately broken expectation in any one check is reported by name, with expected and actual result.
- **SC-004**: With no change to Smoosic, 10 consecutive runs of the visual checks report no differences (no false alarms).
- **SC-005**: A deliberate small change to the drawing of one reference score is reported as a difference for that score and page in 100% of trial runs.
- **SC-006**: The reference set covers every feature category listed in FR-017, with at least 6 scores.
- **SC-007**: A trial change to a public signature that a demo uses is caught by the combined command in 100% of trials, with the failing file and signature named, before any release step.
- **SC-008**: The logical checks give the same results with the network turned off as with it on.

## Assumptions

- "Adapt the current project to the Demos project" means both repositories are in scope: Smoosic is changed where the Demos need something from it, and the Demos project is changed to match the current Smoosic. The work in the Demos project is done in the sibling directory `../Demos`.
- "Start to" means this feature is a first increment. It sets up the base (working demos, a first set of logical and visual checks, a way to catch drift, and a few feature demos). Wider coverage is added later in further features.
- The target is the current Smoosic release (2.0.5 in the source, referred to as 2.0.4 in the request); the Demos package file has an uncommitted bump to 2.0.5.
- The Demos project continues to use only the public, packaged interface of Smoosic. It does not import Smoosic source files directly.
- Smoosic's own source-level tests stay in the Smoosic repository. Only checks that need the packaged library or a real browser go in the Demos project, as the Smoosic constitution describes.
- Visual checks use a single, fixed browser and size on the maintainer's machine or a CI machine. Cross-browser comparison is out of scope.
- Choosing the comparison method, the browser tool, the exact tolerance and where baselines are stored is left to planning.
- The starter reference scores and the two or more feature demos are chosen from the recent Smoosic features (beam groups, measure fill, delete special, preserve music on time signature change, and similar); which ones is decided in planning.
- Audio playback is out of scope for the checks; pages may skip or degrade sound loading when it cannot be done.
- Publishing the Demos to a website, and changes to the other sister repositories, are out of scope.
