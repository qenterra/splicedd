# Changelog

## [Unreleased]

## [2.5.1] - 2026-12-17

### Added

- Create local collections for sounds and packs, select multiple sounds, and search within favorites and collections using sound filters. Favorite-pack searches include their sounds.
- Open dedicated pack and creator pages, including descriptions provided by Splice.
- Pause or resume all downloads, switch between active and completed downloads, and follow progress from the sidebar.

### Changed

- Save audio without overwriting existing files, including on volumes that do not support hard links. On filesystems without exclusive rename, a sudden power loss can leave an incomplete file.
- Choose the initial interface language from system preferences, while keeping a manual language choice.
- Refine the layout, copy, search controls, tooltips, empty states, and loading placeholders.

## [2.5.0] - 2026-12-17

### Added

- Export individual samples and packs as WAV, FLAC, WavPack, or the original MP3 preview. FLAC and WavPack include lossless compression presets.
- Queue individual sounds and download multiple packs and samples concurrently with a configurable global limit. Save packs and sounds to local Favorites.

### Changed

- Flatten pack sample paths into their loops and one-shot folders. Download history can be cleared or edited without deleting audio files.
- Move Settings into the navigation, add Russian language and system/light/dark appearance choices, and align the interface with the Soft Graphite palette.
- Remove developer controls and the log viewer from Settings; errors now show a short, actionable message.

## [2.4.0] - 2026-12-10

### Added

- Queue pack downloads from the pack list or an open pack. Choose the entire pack, loops only, or one-shots only, and review progress or retry failures on the Downloads page.
- Pause or cancel an active pack download, pause the queue after its current job, reorder queued packs, and remove failed jobs from history. A stopped download keeps saved files for the next attempt.
- Manually mark a pack as downloaded, or remove that mark later.
- Save packs under `Artist - Pack name/loops` and `Artist - Pack name/one-shots` in the sample folder selected in Settings. Completed downloads are checked against the saved files, including packs saved by the previous version.
- Show samples immediately when no search or filters are active and provide a clear button in search fields.

### Changed

- Replace the interface's character illustrations and update the Settings credits.

[2.5.1]: https://github.com/qenterra/splicedd/compare/v2.5.0...v2.5.1
[2.5.0]: https://github.com/qenterra/splicedd/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/qenterra/splicedd/tree/v2.4.0

## [2.3.0] - 2026-12-09

### Added

- Download every sample in a pack to a chosen folder, with progress and a summary of saved, existing, and failed files.

### Changed

- Release notifications now open this fork's release page for manual installation. The app no longer launches a downloaded installer.

[2.3.0]: https://github.com/qenterra/splicedd/compare/v2.2.1...v2.3.0
