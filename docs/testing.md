# Testing

Run frontend checks from the repository root:

```sh
yarn test
yarn build
```

Run Rust tests with `cargo test --manifest-path src-tauri/Cargo.toml`. Native tests need the platform build prerequisites described in [Development](development.md).

The browser preview uses synthetic results and cannot verify real downloads, native drag and drop, or the Splice service. Check those workflows in a packaged application when access to the relevant environment is available. Do not treat successful compilation as DAW or service compatibility verification.
