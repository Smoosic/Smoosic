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

Smoosic is highly dependent on the [Vexflow engraving library](https://github.com/0xfe/vexflow), although we currently use 
[our own branch](https://github.com/Smoosic/vexflow_smoosic).

See [changes](https://smoosic.github.io/Smoosic/changes.md) for changes, updates, initiatives etc.

There is a [demo application](https://smoosic.github.io/Smoosic/release/html/smoosic.html) that you can play around with that show the capabilities.

## What's new in Smoosic?

* Version 2.0.1 Many text-handling improvements.  New UI.   In the AI age.

See [change notes](https://smoosic.github.io/Smoosic/changes.html) for details.

This is a completely new Github project.  It contains 5 repositories (so far):

1. [Demos](https://github.com/Smoosic/Demos) It contains test and demo applications.  If you want to use Smoosic as a library in your own applications, you can start here. 
3. [Smoosic](https://github.com/Smoosic/Smoosic) library is the source code for the application and associated library, and is the main Smoosic project repository.
6. [SmoScores](https://github.com/Smoosic/SmoScores)  The repository for music written in SMO, or for the SMO application.  Scores loaded from the application library come from here.  Contributions and fixes to the default library are welcome.
1. [vexflow_smoosic](https://github.com/Smoosic/vexflow_smoosic) repository contains the vexflow engraving library described above.
2. [SmoSounds](https://github.com/Smoosic/SmoSounds) library contains .mp3 samples used for audio playback.
4. [SmoSchema](https://github.com/Smoosic/SmoSchema) contains the JSON schema of the Serializable Music Objects that Smoosic 
uses to persist files, and a validator.  It is the only copy of the schema.  Smoosic's tests use it as a dev dependency (`smoschema`), or the SmoSchema checkout beside this one if there is one, and check in strict mode that what Smoosic saves matches it.


## I'd like to help
I'd appreciate it!  Even if you are not a programmer, if you are interested in music and this project, you can contribute.

I am working on a Github project with associated issues.  Many of the issues involve programming, but not all.  If you find an issue that 
interests you, you can ask to join the Smoosic organization and submit a pull request.





 
