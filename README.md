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

This fork lets you queue entire packs, loops, or one-shots from the pack browser or an open pack. Downloads appear on a dedicated page, resume after a restart, and save WAV files under `Artist - Pack name/loops` or `Artist - Pack name/one-shots` inside the sample folder configured in Settings. Existing files are skipped. The app can notify you of newer releases, but installation is manual from this fork's release page.

## macOS
Splicedd isn't notarized by Apple, so macOS will block it the first time you open it. To allow it, either:
- open **System Settings → Privacy & Security**, scroll down and click **Open Anyway** next to the message about Splicedd, or
- run `xattr -dr com.apple.quarantine /Applications/Splicedd.app` in the Terminal.

You only need to do this once.

## Reporting issues
Splicedd keeps logs that help with tracking down problems. To include them in a [bug report](https://github.com/qenterra/splicedd/issues/new):
1. turn on **Developer mode** in the settings,
2. reproduce the problem,
3. click **View logs** in the settings, then **Open folder**, and attach `splicedd.log`. If you've restarted Splicedd in the meantime (e.g. because it crashed), attach the most recent `splicedd_<date>.log` too.

The logs include your searches, sample names, and folder paths (with your home folder replaced by `~`).
