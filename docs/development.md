# Development

## Prerequisites

Install Node.js, Yarn Classic, Rust and the [Tauri 2 platform prerequisites](https://v2.tauri.app/start/prerequisites/). Building the bundled WavPack encoder also requires CMake and Clang/libclang. With CMake 4, set `CMAKE_POLICY_VERSION_MINIMUM=3.5` for the build.

## Run and verify

```sh
yarn install --frozen-lockfile
yarn test
yarn build
yarn tauri dev
```

Run native tests separately with `cargo test --manifest-path src-tauri/Cargo.toml`. Platform-specific system dependencies and a working Rust toolchain are required.

For a browser-only interface preview, run `yarn dev` and open the local address printed by Vite. This mode uses synthetic search results and does not provide the native filesystem, real downloads, or the live Splice helper. It is useful for layout work, not end-to-end verification.

## Screenshots

The README screenshots are captured from this browser preview at a 1200 × 800 viewport with a 2× device scale. The sounds page uses the built-in synthetic dataset; the settings screenshot uses light appearance. Refresh them when the relevant interface changes, and keep personal information and local paths out of published images.
