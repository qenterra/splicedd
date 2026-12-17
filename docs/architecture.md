# Architecture

Splicedd is a Tauri desktop application. The React and TypeScript interface handles browsing, favorites, queue controls, and settings. The Rust backend writes exported files and implements audio restoration and lossless encoding.

Search uses a hidden webview on the Splice service origin and communicates with the main interface through Tauri events. This dependency can stop working when the remote service changes. Pack downloads enumerate sample pages and use a shared limit for sample transfers and processing.

Settings, favorites, and download history live in the application configuration directory. Exported audio is written to the sample folder selected by the user. Clearing download history does not remove audio files.

The source audio for the current export path is the MP3 preview. MP3 export retains the received preview; WAV, FLAC, and WavPack export processed audio derived from it. None is the original lossless source file.
