<p align="center">
  <img
    src="src-tauri/icons/icon-256.png"
    width="128"
    height="128"
    alt="Splicedd app icon"
  >
</p>

# Splicedd

Splicedd is a desktop client for browsing Splice sounds and saving sample previews for use in music production. This fork adds pack downloads, a download queue, local favorites, export formats, and an English and Russian interface.

[Download](https://github.com/qenterra/splicedd/releases/latest) · [Features](#features) · [Getting started](#getting-started) · [Audio formats](#audio-formats) · [Documentation](docs/readme.md) · [Wiki](https://github.com/qenterra/splicedd/wiki) · [Development](#development) · [Support](#support)

> Splicedd is an independent fork of [ascpixi/splicedd](https://github.com/ascpixi/splicedd). It is not affiliated with Splice. Saved audio comes from MP3 previews; it is not the original licensed sample file.

## Interface

![Splicedd sound browser in dark appearance, showing search filters and a list of example samples](docs/assets/sounds-dark.png)

![Splicedd settings in light appearance, showing language, sample folder, download concurrency, and audio format controls](docs/assets/settings-light.png)

Screenshots show the current interface with the application's synthetic browser-preview data. They do not show a live Splice connection.

## Features

- Search and preview sounds and packs with filters for instruments, genres, key, and tempo.
- Queue individual sounds, complete packs, loops, or one-shots. Review progress, retry failed items, and remove entries or clear history without deleting saved audio.
- Download and process multiple samples at once with a configurable global concurrency limit. Existing files are skipped.
- Save sounds and packs to local Favorites and drag saved samples into a DAW.
- Export MP3 previews or processed WAV, FLAC, and WavPack files. Choose lossless compression presets for FLAC and WavPack.
- Use English or Russian and choose light, dark, or system appearance.

## Status

Splicedd 2.5.1 is the current public release.

## Requirements

Splicedd 2.5.1 is available for Apple silicon Macs running macOS 11 or later as a [disk image](https://github.com/qenterra/splicedd/releases/latest). Windows and Linux release builds are not provided. Internet access is needed to browse and retrieve previews. The application does not require a Splice sign-in.

The macOS build is ad hoc signed and is not notarized. macOS may block its first launch; review the warning and use **System Settings → Privacy & Security → Open Anyway** if you choose to run it. Compatibility with every DAW and operating-system configuration has not been verified.

## Install

Download the [macOS DMG](https://github.com/qenterra/splicedd/releases/latest), open it, and drag Splicedd to Applications. Updates are installed manually.

## Getting started

1. Download the installer or archive for your platform from [Releases](https://github.com/qenterra/splicedd/releases/latest) and install or open the application.
2. In **Settings**, choose a sample folder, audio format, and the number of simultaneous downloads.
3. Browse **Sounds** or **Packs** and preview the material you need. Use the download button to save a sound or queue a pack.
4. Open **Downloads** to manage the queue, or use the heart button to keep a sound or pack in **Favorites**.

Pack files are saved under `Artist - Pack name/loops` and `Artist - Pack name/one-shot` inside the chosen sample folder. Favorites and download history are stored locally and do not sync with a Splice account.

For update, removal, and source-build instructions, see the [documentation](docs/readme.md).

## Audio formats

| Format | What is saved |
| --- | --- |
| MP3 | The received MP3 preview without re-encoding or additional processing. |
| WAV | The decoded and processed preview as uncompressed audio. |
| FLAC | The decoded and processed preview with lossless compression. |
| WavPack | The decoded and processed preview with lossless compression. |

FLAC and WavPack presets trade encoding time for file size; they do not change the decoded audio. Lossless export preserves the processed preview, but cannot recover information already lost when the source was encoded as MP3. Choose a format your DAW supports.

## Privacy and security

Searches and preview requests connect to Splice and its content hosts. Optional update checks contact GitHub; updates are installed manually. Settings, favorites, and download history are stored locally in the application's configuration directory, and downloaded audio is saved in the folder you choose. The application also writes local diagnostic logs. Review logs before sharing them because they may contain local paths or other contextual information.

## Development

The desktop application uses React, TypeScript, Rust, and Tauri. See [Development](docs/development.md) for prerequisites, local commands, and the limits of the browser preview.

## Limitations

- Splice service behavior can change independently of this project.
- MP3 previews are lossy; WAV, FLAC, and WavPack exports are not original source masters.
- The 2.5.1 release has not been verified against a live Splice session or a DAW in every supported environment.
- Update notifications open the release page; there is no automatic installer.

## Support

For reproducible bugs and feature requests, open an [issue](https://github.com/qenterra/splicedd/issues). For product help, contact [support@qenterra.com](mailto:support@qenterra.com). Include the application version, your operating system, and steps to reproduce the problem. Remove credentials, private paths, and other sensitive data from any attachments.

## Contact

- Product support, product help, and technical questions: [support@qenterra.com](mailto:support@qenterra.com).
- Proposals, general enquiries, and commercial matters: [contact@qenterra.com](mailto:contact@qenterra.com).
- Vulnerabilities: follow the private reporting process in [SECURITY.md](SECURITY.md).

## License and credits

Splicedd was created by [ascpixi](https://github.com/ascpixi/splicedd); this fork is maintained by [QenTerra](https://github.com/qenterra). The project is distributed under the [GNU General Public License v3.0](LICENSE). See the [third-party notices](src-tauri/third-party-notices.txt) for bundled components. Splice and its associated marks belong to their respective owners.
