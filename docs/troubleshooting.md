# Troubleshooting

## The app is blocked on first launch

The 2.5.0 macOS app is ad hoc signed and not notarized. If you trust the official download, use **Open Anyway** in **System Settings → Privacy & Security** after macOS blocks it.

## Search or preview does not load

Check your internet connection and try again. Search and previews depend on Splice services, which can change independently of this fork. The browser development preview uses synthetic data and cannot validate the live service.

## A download fails

Check that the configured sample folder exists and is writable, then retry the item in Downloads. Existing files are skipped; clearing history does not remove the files already saved.

## A DAW cannot open an export

Check whether the DAW supports the selected file format. Try WAV if FLAC or WavPack is unsupported. All exports are based on MP3 previews and are not original lossless source files.

For other issues, include the app version, platform, steps, and a sanitized error in a [bug report](https://github.com/qenterra/splicedd/issues). Use [private reporting](../SECURITY.md) for security issues.
