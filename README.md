# <img src="./src-tauri/icons/128x128.png" width="64"/> splicedd
**Splicedd** is an alternative frontend for the popular [Splice](https://splice.com/features/sounds) sample library. It does not require any kind of authentication, and contains all of the most important features of the regular desktop app (including drag-and-drop).

<p align="center">
  <a href="https://github.com/qenterra/splicedd/releases/latest"><code>Download the latest release</code></a>
  <br><br>
  <img src="./etc/screenshot.png">
</p>

Basic demo  | Drum loop demo 
------------|---------------
<video src="https://github.com/ascpixi/splicedd/assets/44982772/4406e3a2-1361-4198-baf9-cca5b4fb62af"> | <video src="https://github.com/ascpixi/splicedd/assets/44982772/02dda4ce-d61c-4240-8759-bbd18c31de24">

This fork lets you queue individual sounds, entire packs, loops, or one-shots. Downloads appear on a dedicated page, resume after a restart, and save pack audio directly under `Artist - Pack name/loops` or `Artist - Pack name/one-shot` inside the sample folder configured in Settings. Existing files are skipped. Settings control the number of simultaneous sample transfers and encodes across the queue. Individual queued samples use a UUID in their filename to avoid collisions. Clearing download history does not remove audio files.

Save sounds and packs to Favorites using the heart button. Favorites are stored locally on this device and are not synced with a Splice account. The app can notify you of newer releases, but has no in-app updater: installation is manual from this fork's release page.

Settings are available in the navigation. The interface supports English and Russian, and can follow the system appearance or use a fixed light or dark theme.

Choose WAV, FLAC, WavPack, or MP3 in Settings. FLAC and WavPack offer fast, balanced, and smaller-file lossless compression presets; these change size and encoding time, not audio quality. MP3 saves the preview without re-encoding and does not apply the processing setting. WAV, FLAC, and WavPack contain the processed preview, so they cannot restore information lost in the MP3 source. Check whether your DAW supports the chosen format.

Building from source requires CMake and Clang/libclang for the bundled WavPack encoder, in addition to the usual Tauri prerequisites.
With CMake 4, set `CMAKE_POLICY_VERSION_MINIMUM=3.5` when building the bundled WavPack library.

## macOS
Splicedd isn't notarized by Apple, so macOS will block it the first time you open it. To allow it, either:
- open **System Settings → Privacy & Security**, scroll down and click **Open Anyway** next to the message about Splicedd, or
- run `xattr -dr com.apple.quarantine /Applications/Splicedd.app` in the Terminal.

You only need to do this once.

## Reporting issues
If something goes wrong, please describe the problem and how to reproduce it in a [bug report](https://github.com/qenterra/splicedd/issues/new).
