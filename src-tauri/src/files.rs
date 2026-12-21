use std::borrow::Cow;
use std::fs::{self, OpenOptions};
#[cfg(any(target_os = "macos", test))]
use std::fs::File;
use std::io::Write;
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Instant;

use serde::Deserialize;
use tauri::ipc::{InvokeBody, Request};

use crate::logging::ms;

/// Logs the error that a command is about to fail with.
pub fn fail<T>(message: String) -> Result<T, String> {
    log::error!("{message}");
    Err(message)
}

static TEMP_SEQUENCE: AtomicU64 = AtomicU64::new(0);

/// Fallback for filesystems lacking exclusive rename and hard links.
/// The destination is exclusively created; a failed copy is removed. A sudden
/// power loss can still leave an incomplete destination on these filesystems.
#[cfg(any(target_os = "macos", test))]
fn copy_no_replace(temp: &Path, target: &Path) -> std::io::Result<()> {
    let mut source = File::open(temp)?;
    let mut destination = OpenOptions::new().write(true).create_new(true).open(target)?;
    let result = std::io::copy(&mut source, &mut destination).and_then(|_| destination.sync_all());
    drop(destination);
    if result.is_err() { let _ = fs::remove_file(target); }
    result
}

/// Publish without replacing a destination; use a compatible fallback when needed.
#[cfg(target_os = "macos")]
fn publish_no_replace(temp: &Path, target: &Path) -> std::io::Result<()> {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;
    unsafe extern "C" {
        fn renamex_np(from: *const std::ffi::c_char, to: *const std::ffi::c_char, flags: std::ffi::c_uint) -> std::ffi::c_int;
    }
    let source = CString::new(temp.as_os_str().as_bytes()).map_err(|_| std::io::ErrorKind::InvalidInput)?;
    let destination = CString::new(target.as_os_str().as_bytes()).map_err(|_| std::io::ErrorKind::InvalidInput)?;
    // RENAME_EXCL (macOS 10.12+) atomically fails if the destination exists.
    if unsafe { renamex_np(source.as_ptr(), destination.as_ptr(), 0x00000004) } == 0 { Ok(()) }
    else {
        let error = std::io::Error::last_os_error();
        // macOS ENOTSUP/EINVAL: some filesystems cannot honor RENAME_EXCL.
        if matches!(error.raw_os_error(), Some(45 | 22)) { copy_no_replace(temp, target) }
        else { Err(error) }
    }
}

#[cfg(not(target_os = "macos"))]
fn publish_no_replace(temp: &Path, target: &Path) -> std::io::Result<()> {
    fs::hard_link(temp, target)
}

/// Publish a fully written file without replacing an existing destination.
fn write_sample_safely(base: &Path, relative: &Path, data: &[u8]) -> Result<(), String> {
    if relative.as_os_str().is_empty() || !relative.components().all(|c| matches!(c, Component::Normal(_))) {
        return Err("Invalid sample path".into());
    }
    let base = fs::canonicalize(base).map_err(|e| format!("Invalid sample folder: {e}"))?;
    let mut parent = base.clone();
    let relative_parent = relative.parent().ok_or("Missing parent folder")?;
    for component in relative_parent.components() {
        let Component::Normal(name) = component else { return Err("Invalid sample path".into()); };
        let next = parent.join(name);
        match fs::create_dir(&next) {
            Ok(()) => {},
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {},
            Err(error) => return Err(format!("Cannot create sample folder: {error}")),
        }
        let metadata = fs::symlink_metadata(&next).map_err(|e| format!("Cannot access sample folder: {e}"))?;
        if !metadata.is_dir() || metadata.file_type().is_symlink() {
            return Err("Sample folder contains a symbolic link or is not a directory".into());
        }
        parent = next;
    }
    let target = parent.join(relative.file_name().ok_or("Missing filename")?);
    for _ in 0..32 {
        let sequence = TEMP_SEQUENCE.fetch_add(1, Ordering::Relaxed);
        let temp = parent.join(format!(".splicedd-{}-{sequence}.tmp", std::process::id()));
        let mut file = match OpenOptions::new().write(true).create_new(true).open(&temp) {
            Ok(file) => file,
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(format!("Cannot create temporary file: {error}")),
        };
        let result = (|| {
            file.write_all(data).map_err(|e| format!("Cannot write sample: {e}"))?;
            file.sync_all().map_err(|e| format!("Cannot finish writing sample: {e}"))?;
            drop(file);
            publish_no_replace(&temp, &target).map_err(|e| format!("Cannot save sample without replacing an existing file: {e}"))?;
            Ok(())
        })();
        let _ = fs::remove_file(&temp);
        return result;
    }
    Err("Cannot allocate a temporary sample file".into())
}

/// The header that describes where to write the body of a `write_sample_file` request to.
const SAMPLE_FILE_HEADER: &str = "sample-file";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SampleFile {
    base_dir: String,
    relative_path: String,
}

fn parse_sample_file(request: &Request) -> Result<SampleFile, String> {
    let header = request.headers().get(SAMPLE_FILE_HEADER)
        .ok_or_else(|| format!("Missing the {SAMPLE_FILE_HEADER} header"))?;

    serde_json::from_slice(header.as_bytes())
        .map_err(|e| format!("Malformed {SAMPLE_FILE_HEADER} header: {e}"))
}

/// Reads the bytes that make up the body of a request.
pub fn read_body<'a>(request: &'a Request) -> Result<Cow<'a, [u8]>, String> {
    match request.body() {
        InvokeBody::Raw(bytes) => Ok(Cow::Borrowed(bytes)),

        // When the webview can't use the custom IPC protocol, everything ends up being JSON.
        InvokeBody::Json(value) => Vec::<u8>::deserialize(value)
            .map(Cow::Owned)
            .map_err(|e| format!("Malformed sample data: {e}")),
    }
}

/// Writes the body of the request to a file. Samples can be really big, so they're sent over
/// as raw bytes, as opposed to a JSON array of numbers.
#[tauri::command]
pub async fn write_sample_file(request: Request<'_>) -> Result<(), String> {
    let SampleFile { base_dir, relative_path } = match parse_sample_file(&request) {
        Ok(file) => file,
        Err(e) => return fail(e),
    };

    let buffer = match read_body(&request) {
        Ok(buffer) => buffer,
        Err(e) => return fail(e),
    };

    // By the time we get here, the (potentially huge) buffer has already been sent over
    // and deserialized. Comparing the time of this message to the one logged by the
    // frontend just before invoking the command tells how long that took.
    log::debug!("write_sample_file: received {} bytes for {relative_path:?}", buffer.len());

    let started = Instant::now();

    let ext = Path::new(&relative_path).extension().and_then(|x| x.to_str()).unwrap_or("").to_ascii_lowercase();
    if !["wav", "mp3", "flac", "wv"].contains(&ext.as_str()) {
        return fail(format!("Unsupported audio file extension (got {relative_path:?})"));
    }

    let full_path = PathBuf::from(&base_dir).join(&relative_path);
    write_sample_safely(Path::new(&base_dir), Path::new(&relative_path), &buffer)?;

    log::info!(
        "wrote {} bytes to {full_path:?} in {}",
        buffer.len(), ms(started.elapsed())
    );

    Ok(())
}

/// Checks if a file exists, and that it isn't empty. Empty files are either the remains of
/// a failed download, or placeholders left behind by older versions of Splicedd.
#[tauri::command]
pub async fn file_exists(base_dir: String, relative_path: String) -> Result<bool, String> {
    let mut full_path = PathBuf::from(base_dir);
    full_path.push(relative_path);

    match fs::metadata(&full_path) {
        Ok(meta) if meta.len() == 0 => {
            log::warn!("file_exists: {full_path:?} exists, but is empty");
            Ok(false)
        },
        Ok(meta) => {
            log::debug!("file_exists: {full_path:?} exists ({} bytes)", meta.len());
            Ok(true)
        },
        Err(e) => {
            log::debug!("file_exists: {full_path:?} isn't accessible: {e}");
            Ok(false)
        }
    }
}

#[tauri::command]
pub async fn verify_download_files(base_dir: String, paths: Vec<String>) -> Result<bool, String> {
    use std::path::Component;

    if paths.is_empty() {
        return Ok(false);
    }

    let base = PathBuf::from(base_dir);
    Ok(paths.iter().all(|relative| {
        let path = Path::new(relative);
        if !path.components().all(|component| matches!(component, Component::Normal(_))) {
            return false;
        }
        fs::metadata(base.join(path)).is_ok_and(|meta| meta.is_file() && meta.len() > 0)
    }))
}

#[tauri::command]
pub async fn dir_exists(path: String) -> Result<bool, String> {
    let exists = !path.trim().is_empty() && PathBuf::from(&path).is_dir();
    log::trace!("dir_exists: {path:?} -> {exists}");
    Ok(exists)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir() -> PathBuf {
        let id = TEMP_SEQUENCE.fetch_add(1, Ordering::Relaxed);
        let root = std::env::var_os("SPLICEDD_TEST_TMPDIR").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
        let path = root.join(format!("splicedd-write-test-{}-{id}", std::process::id()));
        fs::create_dir(&path).unwrap();
        path
    }

    #[test]
    fn existing_files_are_never_replaced_and_temporary_files_are_removed() {
        let base = temp_dir();
        fs::write(base.join("sound.wav"), b"original").unwrap();
        assert!(write_sample_safely(&base, Path::new("sound.wav"), b"replacement").is_err());
        assert_eq!(fs::read(base.join("sound.wav")).unwrap(), b"original");
        assert_eq!(fs::read_dir(&base).unwrap().count(), 1);
        fs::remove_dir_all(base).unwrap();
    }

    #[test]
    fn saves_complete_files_and_rejects_traversal() {
        let base = temp_dir();
        write_sample_safely(&base, Path::new("pack/sound.wav"), b"complete").unwrap();
        assert_eq!(fs::read(base.join("pack/sound.wav")).unwrap(), b"complete");
        assert!(write_sample_safely(&base, Path::new("../escape.wav"), b"bad").is_err());
        fs::remove_dir_all(base).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn rejects_symlinked_directories_without_creating_files_outside_base() {
        let base = temp_dir();
        let outside = temp_dir();
        std::os::unix::fs::symlink(&outside, base.join("link")).unwrap();
        assert!(write_sample_safely(&base, Path::new("link/new/sound.wav"), b"bad").is_err());
        assert_eq!(fs::read_dir(&outside).unwrap().count(), 0);
        fs::remove_dir_all(base).unwrap();
        fs::remove_dir_all(outside).unwrap();
    }

    #[test]
    fn fallback_copies_complete_data_without_overwriting() {
        let base = temp_dir();
        let source = base.join("source.tmp");
        let target = base.join("sound.wav");
        fs::write(&source, b"complete").unwrap();
        copy_no_replace(&source, &target).unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"complete");
        assert!(copy_no_replace(&source, &target).is_err());
        assert_eq!(fs::read(&target).unwrap(), b"complete");
        assert!(copy_no_replace(&base.join("missing"), &base.join("new.wav")).is_err());
        assert!(!base.join("new.wav").exists());
        fs::remove_dir_all(base).unwrap();
    }

    #[test]
    fn competing_fallback_writes_do_not_replace_each_other() {
        let base = temp_dir();
        let threads: Vec<_> = (0..8).map(|id| {
            let base = base.clone();
            std::thread::spawn(move || {
                let source = base.join(format!("{id}.tmp"));
                fs::write(&source, &[id; 32]).unwrap();
                copy_no_replace(&source, &base.join("sound.wav"))
            })
        }).collect();
        let successes = threads.into_iter().map(|thread| thread.join().unwrap()).filter(Result::is_ok).count();
        assert_eq!(successes, 1);
        let data = fs::read(base.join("sound.wav")).unwrap();
        assert_eq!(data.len(), 32);
        assert!(data.iter().all(|byte| *byte == data[0]));
        fs::remove_dir_all(base).unwrap();
    }

    #[test]
    fn competing_writes_preserve_one_complete_file() {
        let base = temp_dir();
        let threads: Vec<_> = (0..8).map(|id| {
            let base = base.clone();
            std::thread::spawn(move || write_sample_safely(&base, Path::new("sound.wav"), &[id; 32]))
        }).collect();
        let successes = threads.into_iter().map(|thread| thread.join().unwrap()).filter(Result::is_ok).count();
        assert_eq!(successes, 1);
        let data = fs::read(base.join("sound.wav")).unwrap();
        assert_eq!(data.len(), 32);
        assert!(data.iter().all(|byte| *byte == data[0]));
        assert_eq!(fs::read_dir(&base).unwrap().count(), 1);
        fs::remove_dir_all(base).unwrap();
    }
}
