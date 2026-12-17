# Releasing

Releases require an explicit version decision and publication authorization. `package.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, and `src-tauri/tauri.conf.json` must agree on the version. Update the changelog and run frontend and native tests on the intended commit.

The release workflow builds an Apple silicon macOS disk image and prepares a draft with checksums and build provenance. Review the draft, exact commit and tag, assets, release notes, signing, install and update behavior before publication. The 2.5.0 DMG is ad hoc signed and not notarized; do not imply Developer ID signing or notarization without evidence.

After publication, compare the commit, tag, release, assets, and checksums. Existing published assets are not replaced during ordinary releases. Document known issues and any platform or service behavior that was not tested.
