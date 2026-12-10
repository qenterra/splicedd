import { getVersion } from "@tauri-apps/api/app";
import { open } from "@tauri-apps/plugin-shell";
import { cfg, mutateCfg } from "./config";
import { IN_TAURI, invoke } from "./native";
import { createLogger } from "./log";

const log = createLogger("updater");

/**
 * The release notes for a single version, shown in the update dialog's changelog.
 */
export interface ReleaseNotes {
  /** The version these notes describe, e.g. "1.2.0". */
  version: string;

  /** The release tag, e.g. "v1.2.0". */
  tag: string;

  /** The raw markdown body of the GitHub release. May be empty. */
  notes: string;
}

/**
 * Describes an available update, as determined by `checkForUpdates`.
 */
export interface UpdateInfo {
  /** The version of the update, e.g. "1.2.0". */
  version: string;

  /** The release tag of the update, e.g. "v1.2.0". */
  tag: string;

  /** The version we're currently running, e.g. "1.1.1". */
  currentVersion: string;

  /** The GitHub page of the release, for manual downloads. */
  releaseUrl: string;

  /**
   * The release notes for every version between the one we're running and the
   * update, newest first, so the user can see everything they've missed.
   */
  changelog: ReleaseNotes[];
}

interface GithubRelease {
  tag_name: string;
  html_url: string;
  draft: boolean;
  prerelease: boolean;
  body: string | null;
}

function parseVersion(version: string) {
  return version.replace(/^v/, "").split(".").map(x => parseInt(x, 10) || 0);
}

/** Orders two version strings: negative if `a` < `b`, positive if `a` > `b`. */
function compareVersions(a: string, b: string) {
  const x = parseVersion(a);
  const y = parseVersion(b);

  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diff = (x[i] ?? 0) - (y[i] ?? 0);
    if (diff != 0)
      return diff;
  }

  return 0;
}

function isNewer(candidate: string, current: string) {
  return compareVersions(candidate, current) > 0;
}

/**
 * Checks GitHub for a newer release of Splicedd. Returns `null` when we're
 * up to date, when update checks are disabled, or when the user chose to
 * skip the latest version.
 */
// /src-tauri/src/updater.rs
export async function checkForUpdates(): Promise<UpdateInfo | null> {
  if (!IN_TAURI || !cfg().checkUpdates) {
    log.debug("update check skipped", { enabled: cfg().checkUpdates });
    return null;
  }

  const releases = await invoke<GithubRelease[]>("fetch_releases");

  // Only stable releases are offered as updates, newest first.
  const stable = releases
    .filter(x => !x.draft && !x.prerelease)
    .sort((a, b) => compareVersions(b.tag_name, a.tag_name));

  const latest = stable[0];
  if (latest == null)
    return null;

  if (latest.tag_name == cfg().skippedUpdateVersion) {
    log.info("the latest version was skipped by the user", { latest: latest.tag_name });
    return null;
  }

  const currentVersion = await getVersion();
  log.info("checked for updates", { currentVersion, latest: latest.tag_name, releases: releases.length });

  if (!isNewer(latest.tag_name, currentVersion))
    return null;

  const changelog: ReleaseNotes[] = stable
    .filter(x => isNewer(x.tag_name, currentVersion))
    .map(x => ({
      version: x.tag_name.replace(/^v/, ""),
      tag: x.tag_name,
      notes: (x.body ?? "").trim()
    }));

  return {
    version: latest.tag_name.replace(/^v/, ""),
    tag: latest.tag_name,
    currentVersion,
    releaseUrl: latest.html_url,
    changelog
  };
}

/** Opens the fork's release page so the user can install the appropriate bundle manually. */
export async function openUpdateRelease(update: UpdateInfo) {
  log.info("opening release page", { version: update.version, url: update.releaseUrl });
  await open(update.releaseUrl);
}

/**
 * Stops the given update from being suggested again. Newer versions will
 * still be suggested.
 */
export async function skipUpdate(update: UpdateInfo) {
  await mutateCfg({ skippedUpdateVersion: update.tag });
}

/**
 * Disables update checks entirely. Can be re-enabled from the settings.
 */
export async function disableUpdateChecks() {
  await mutateCfg({ checkUpdates: false });
}
