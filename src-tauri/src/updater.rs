use std::time::Instant;

use tauri_plugin_http::reqwest;

use crate::logging::ms;

const RELEASES_API_URL: &str = "https://api.github.com/repos/qenterra/splicedd/releases";

/// Fetches the metadata of the project's GitHub releases, newest first. The raw
/// release JSON array is returned to the frontend, which decides whether an
/// release should be shown and builds the changelog from the release notes.
///
/// This runs on the Rust side (rather than as a webview `fetch`) because the
/// GitHub API rejects requests without a `User-Agent` header, which webviews
/// don't allow overriding.
#[tauri::command]
pub async fn fetch_releases() -> Result<serde_json::Value, String> {
    let started = Instant::now();

    let resp = reqwest::Client::new()
        .get(RELEASES_API_URL)
        .header("Accept", "application/vnd.github+json")
        .header("User-Agent", "splicedd")
        .send().await
        .map_err(|e| format!("Failed to contact GitHub: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("GitHub returned HTTP {}", resp.status()));
    }

    let body = resp.text().await
        .map_err(|e| format!("Failed to read the GitHub response: {e}"))?;

    log::debug!("fetched release metadata: {} bytes in {}", body.len(), ms(started.elapsed()));

    serde_json::from_str(&body)
        .map_err(|e| format!("Failed to parse the GitHub response: {e}"))
}
