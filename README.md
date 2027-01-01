<sub>[Github site](https://github.com/Smoosic/smoosic) | [change notes](https://smoosic.github.io/Smoosic/changes.html) | [application](https://smoosic.github.io/Smoosic/release/html/smoosic.html)<sub> 
# Welcome to Smoosic
The free music notation app that runs in your browser.
![](https://imgur.com/nUIRh31.png)
# What is Smoosic?
Smoosic is a music notation application that runs in a web browser.  It supports the following features.

* scores with part extraction
* playback with instruments and samples
* real-time editing, even for large scores
* MIDI and MusicXML import and export.
* dynamic music library with links to scores, tags etc.  Inspired by iRealPro app 'ireal' format
* library mode for custom applications

Smoosic is highly dependent on the [VexFlow engraving library](https://github.com/vexflow/vexflow), and uses its npm package.  Changes Smoosic needs in VexFlow go to VexFlow first, by way of [our fork](https://github.com/Smoosic/vex5_smoosic).

Smoosic's `vexflow` dependency is the [vexflow-debug](https://www.npmjs.com/package/vexflow-debug) package, installed under the name `vexflow`: it is VexFlow's release build with source maps that hold the TypeScript, so the debugger shows VexFlow's TypeScript, under `node_modules/vexflow/src`.  `npm run build:vexflow-src` builds Smoosic with VexFlow compiled from the TypeScript in a VexFlow checkout instead, so a change in the checkout can be tried in Smoosic before VexFlow releases it.  The checkout is `../vex5_smoosic`, next to this one, unless `VEXFLOW_SRC` names another folder.  Smoosic is still type-checked against the npm package, so keep the checkout at the commit the package was built from (the build says when it is not), plus any changes you are trying.

`npm run build` writes `build/smoosic.js` and its source map, `build/smoosic.js.map`, which the browser loads only when its developer tools are open.  `npm run build:release` makes a release: it writes the declarations in `types/`, builds Smoosic, and copies the application to `release/`, which is the [application on the GitHub site](https://smoosic.github.io/Smoosic/release/html/smoosic.html).  It ends by saying how big the npm package would be.  The `files` list in `package.json` says what goes in the package.  To release, use the steps below rather than running it and `npm publish` by hand.

### Releases
A release has two steps, each a command run on an up-to-date `main`. The Demos checkout must be next to this one, or named by `DEMOS_DIR`.

1. `npm run release:prepare -- patch` (or `minor`, `major` or a version such as `2.1.0`) does the following:
   - It checks the projects, as `npm run release:check` does:
     - the Smoosic and Demos checkouts are on `main`, with no changes, nothing to push or pull, and no unmerged local branches;
     - Smoosic, Demos, SmoSchema, SmoScores and SmoSounds have no open pull requests, and no branch with commits that `main` does not have;
     - `vexflow` is an exact VexFlow release, installed as the lockfile says, and is the latest release;
     - `smoschema` is locked at SmoSchema's `main`;
     - `npm ls` finds nothing missing.
   - It sets the version in `package.json` and the lockfile, going up from the higher of `package.json` and the latest version on npm.
   - It runs `build:release`, which builds `types/` from scratch, builds `smoosic.js`, and copies it to `release/` with its map and the styles.
   - It runs the unit suites, and the Demos checks against this build. `--no-tests` skips them.
   - It pushes a `release-x.y.z` branch and opens its pull request. `--dry-run` stops before the branch and leaves the release in the working tree.
2. After that pull request is merged, `npm run release:publish` does the following:
   - It makes the release again, and stops if `release/` or `types/` come out different from what is committed.
   - It publishes to npm and pushes the tag `vx.y.z`. Log in first with `npm login`; pass `-- --otp=123456` if npm asks for a one-time password.
   - It then runs `npm run release:demos`. That command installs the new smoosic in Demos, builds `demo.js` against it, runs `npm run check` there, and opens a Demos pull request. If this part fails, the changes are left on the `smoosic-x.y.z` branch in Demos. Fix the problem there and commit the fix, then run `npm run release:demos` again. It carries on from that branch: it installs and checks again, commits the package and build files if they changed, pushes, and opens the pull request, or updates it if one is open.
   - `-- --dry-run` runs `npm publish --dry-run` and stops: nothing is published, tagged or pushed.

When the release pull request is merged, `release/` updates the [application on the GitHub site](https://smoosic.github.io/Smoosic/release/html/smoosic.html).

See [changes](https://smoosic.github.io/Smoosic/changes.md) for changes, updates, initiatives etc.

There is a [demo application](https://smoosic.github.io/Smoosic/release/html/smoosic.html) that you can play around with that show the capabilities.

## What's new in Smoosic?

* Version 2.0.1 Many text-handling improvements.  New UI.   In the AI age.

See [change notes](https://smoosic.github.io/Smoosic/changes.html) for details.

This is a completely new Github project.  It contains 5 repositories (so far):

1. [Demos](https://github.com/Smoosic/Demos) It contains test and demo applications.  If you want to use Smoosic as a library in your own applications, you can start here. 
3. [Smoosic](https://github.com/Smoosic/Smoosic) library is the source code for the application and associated library, and is the main Smoosic project repository.
6. [SmoScores](https://github.com/Smoosic/SmoScores)  The repository for music written in SMO, or for the SMO application.  Scores loaded from the application library come from here.  Contributions and fixes to the default library are welcome.
1. [vex5_smoosic](https://github.com/Smoosic/vex5_smoosic) is our fork of VexFlow, for changes on their way to VexFlow.  Smoosic used [vexflow_smoosic](https://github.com/Smoosic/vexflow_smoosic), our own copy of VexFlow 4, until it moved to VexFlow 5.
2. [SmoSounds](https://github.com/Smoosic/SmoSounds) library contains .mp3 samples used for audio playback.
4. [SmoSchema](https://github.com/Smoosic/SmoSchema) contains the JSON schema of the Serializable Music Objects that Smoosic 
uses to persist files, and a validator.  It is the only copy of the schema.  Smoosic's tests use it as a dev dependency (`smoschema`), or the SmoSchema checkout beside this one if there is one, and check in strict mode that what Smoosic saves matches it.


## I'd like to help
I'd appreciate it!  Even if you are not a programmer, if you are interested in music and this project, you can contribute.

I am working on a Github project with associated issues.  Many of the issues involve programming, but not all.  If you find an issue that 
interests you, you can ask to join the Smoosic organization and submit a pull request.





 
