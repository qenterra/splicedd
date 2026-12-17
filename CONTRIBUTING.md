# Contributing

Bug reports and focused changes are welcome. Before starting substantial work, open an issue to describe the problem and expected behavior. Keep unrelated changes separate and preserve the original project's license and attribution.

Install the prerequisites in [Development](docs/development.md), then run `yarn test` and `yarn build`. Run `cargo test --manifest-path src-tauri/Cargo.toml` for native changes when the platform prerequisites are available. Describe the change, actual checks, and any unverified platform or service behavior in the pull request.

Do not include credentials, private paths, copyrighted sample files, or personal data in fixtures and reports. Report security issues through [SECURITY.md](SECURITY.md). Contributions are made under the project's [GPL-3.0 license](LICENSE).
