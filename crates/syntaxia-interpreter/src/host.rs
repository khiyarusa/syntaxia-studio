//! Capability-based host boundary. The interpreter never touches the file
//! system or network directly; every request goes through a `Host` that can
//! deny, report a permission prompt, or serve from a sandbox.

use std::fs;
use std::path::{Component, Path, PathBuf};

use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Permission {
    FileRead,
    FileWrite,
    Network,
}

impl Permission {
    pub fn key(self) -> &'static str {
        match self {
            Permission::FileRead => "fileRead",
            Permission::FileWrite => "fileWrite",
            Permission::Network => "network",
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Permissions {
    pub file_read: bool,
    pub file_write: bool,
    pub network: bool,
}

impl Permissions {
    pub fn allows(self, permission: Permission) -> bool {
        match permission {
            Permission::FileRead => self.file_read,
            Permission::FileWrite => self.file_write,
            Permission::Network => self.network,
        }
    }

    pub fn grant(&mut self, permission: Permission) {
        match permission {
            Permission::FileRead => self.file_read = true,
            Permission::FileWrite => self.file_write = true,
            Permission::Network => self.network = true,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HostError {
    PermissionDenied(Permission),
    Unavailable(Permission),
    Failed(String),
}

pub trait Host {
    fn read_file(&mut self, path: &str) -> Result<String, HostError>;
    fn write_file(&mut self, path: &str, content: &str) -> Result<(), HostError>;
    fn fetch(&mut self, url: &str) -> Result<String, HostError>;
}

/// Default host used when no real sandbox is attached (tests, browser-style
/// runs). Ungranted permissions produce a permission request; granted
/// permissions still fail safely because no host I/O exists.
pub struct DefaultHost {
    pub permissions: Permissions,
}

impl DefaultHost {
    pub fn new(permissions: Permissions) -> Self {
        Self { permissions }
    }
}

impl Host for DefaultHost {
    fn read_file(&mut self, _path: &str) -> Result<String, HostError> {
        if self.permissions.allows(Permission::FileRead) {
            Err(HostError::Unavailable(Permission::FileRead))
        } else {
            Err(HostError::PermissionDenied(Permission::FileRead))
        }
    }

    fn write_file(&mut self, _path: &str, _content: &str) -> Result<(), HostError> {
        if self.permissions.allows(Permission::FileWrite) {
            Err(HostError::Unavailable(Permission::FileWrite))
        } else {
            Err(HostError::PermissionDenied(Permission::FileWrite))
        }
    }

    fn fetch(&mut self, _url: &str) -> Result<String, HostError> {
        if self.permissions.allows(Permission::Network) {
            Err(HostError::Unavailable(Permission::Network))
        } else {
            Err(HostError::PermissionDenied(Permission::Network))
        }
    }
}

fn is_reserved_device_name(part: &std::ffi::OsStr) -> bool {
    let Some(text) = part.to_str() else {
        return false;
    };
    let stem = text
        .split('.')
        .next()
        .unwrap_or(text)
        .trim()
        .to_ascii_uppercase();
    matches!(
        stem.as_str(),
        "CON"
            | "PRN"
            | "AUX"
            | "NUL"
            | "COM1"
            | "COM2"
            | "COM3"
            | "COM4"
            | "COM5"
            | "COM6"
            | "COM7"
            | "COM8"
            | "COM9"
            | "LPT1"
            | "LPT2"
            | "LPT3"
            | "LPT4"
            | "LPT5"
            | "LPT6"
            | "LPT7"
            | "LPT8"
            | "LPT9"
    )
}

const MAX_SANDBOX_FILE_BYTES: u64 = 1_000_000;

/// File-system host limited to a dedicated sandbox directory. It rejects
/// absolute paths, `..` traversal, symlinks escaping the sandbox, oversized
/// files and any access whose permission was not granted. Network is never
/// available here (Stage 08/16 add a real network pack).
pub struct SandboxHost {
    root: PathBuf,
    permissions: Permissions,
}

impl SandboxHost {
    pub fn new(root: PathBuf, permissions: Permissions) -> Self {
        Self { root, permissions }
    }

    fn canonical_root(&self) -> Result<PathBuf, HostError> {
        fs::create_dir_all(&self.root)
            .map_err(|_| HostError::Failed("The sandbox folder couldn't be created.".into()))?;
        fs::canonicalize(&self.root)
            .map_err(|_| HostError::Failed("The sandbox folder isn't available.".into()))
    }

    fn resolve_relative(&self, path_text: &str) -> Result<PathBuf, HostError> {
        if path_text.trim().is_empty() {
            return Err(HostError::Failed("Use a non-empty file name.".into()));
        }
        if path_text.contains('\0')
            || path_text.contains(':')
            || path_text.starts_with('/')
            || path_text.starts_with('\\')
        {
            return Err(HostError::Failed(
                "Only relative file names inside the sandbox are allowed.".into(),
            ));
        }
        let path = Path::new(path_text);
        if path.is_absolute() {
            return Err(HostError::Failed(
                "Only relative file names inside the sandbox are allowed.".into(),
            ));
        }
        for component in path.components() {
            match component {
                Component::Normal(part) => {
                    if is_reserved_device_name(part) {
                        return Err(HostError::Failed(
                            "That file name is reserved by the system. Choose another name.".into(),
                        ));
                    }
                }
                _ => {
                    return Err(HostError::Failed(
                        "The path must stay inside the sandbox folder.".into(),
                    ));
                }
            }
        }
        Ok(PathBuf::from(path_text))
    }

    fn check_inside(root: &Path, candidate: &Path) -> Result<(), HostError> {
        if candidate.starts_with(root) {
            Ok(())
        } else {
            Err(HostError::Failed(
                "The path must stay inside the sandbox folder.".into(),
            ))
        }
    }
}

impl Host for SandboxHost {
    fn read_file(&mut self, path: &str) -> Result<String, HostError> {
        if !self.permissions.allows(Permission::FileRead) {
            return Err(HostError::PermissionDenied(Permission::FileRead));
        }
        let relative = self.resolve_relative(path)?;
        let root = self.canonical_root()?;
        let candidate = root.join(relative);
        let canonical = fs::canonicalize(&candidate)
            .map_err(|_| HostError::Failed("The file was not found in the sandbox.".into()))?;
        Self::check_inside(&root, &canonical)?;
        let metadata = fs::metadata(&canonical)
            .map_err(|_| HostError::Failed("The file couldn't be inspected.".into()))?;
        if metadata.len() > MAX_SANDBOX_FILE_BYTES {
            return Err(HostError::Failed(
                "The file is too large for the playground sandbox (1 MB limit).".into(),
            ));
        }
        fs::read_to_string(&canonical)
            .map_err(|_| HostError::Failed("The file couldn't be read as text.".into()))
    }

    fn write_file(&mut self, path: &str, content: &str) -> Result<(), HostError> {
        if !self.permissions.allows(Permission::FileWrite) {
            return Err(HostError::PermissionDenied(Permission::FileWrite));
        }
        if content.len() as u64 > MAX_SANDBOX_FILE_BYTES {
            return Err(HostError::Failed(
                "The text is too large for the playground sandbox (1 MB limit).".into(),
            ));
        }
        let relative = self.resolve_relative(path)?;
        let root = self.canonical_root()?;
        let target = root.join(relative);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)
                .map_err(|_| HostError::Failed("The sandbox folder couldn't be created.".into()))?;
            let canonical_parent = fs::canonicalize(parent)
                .map_err(|_| HostError::Failed("The sandbox folder isn't available.".into()))?;
            Self::check_inside(&root, &canonical_parent)?;
        }
        if let Ok(metadata) = fs::symlink_metadata(&target) {
            if metadata.file_type().is_symlink() {
                return Err(HostError::Failed(
                    "Writing through a symlink isn't allowed in the sandbox.".into(),
                ));
            }
            if metadata.len() > MAX_SANDBOX_FILE_BYTES {
                return Err(HostError::Failed(
                    "The existing file is too large for the playground sandbox.".into(),
                ));
            }
        }
        if let Ok(canonical_target) = fs::canonicalize(&target) {
            Self::check_inside(&root, &canonical_target)?;
        }
        fs::write(&target, content)
            .map_err(|_| HostError::Failed("The file couldn't be written in the sandbox.".into()))
    }

    fn fetch(&mut self, _url: &str) -> Result<String, HostError> {
        Err(HostError::Unavailable(Permission::Network))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    fn all_files() -> Permissions {
        Permissions {
            file_read: true,
            file_write: true,
            network: false,
        }
    }

    #[test]
    fn default_host_requests_permission_then_stays_unavailable() {
        let mut denied = DefaultHost::new(Permissions::default());
        assert_eq!(
            denied.read_file("a.txt"),
            Err(HostError::PermissionDenied(Permission::FileRead))
        );
        let mut granted = DefaultHost::new(Permissions {
            file_read: true,
            ..Permissions::default()
        });
        assert_eq!(
            granted.read_file("a.txt"),
            Err(HostError::Unavailable(Permission::FileRead))
        );
        assert_eq!(
            granted.fetch("https://example.com"),
            Err(HostError::PermissionDenied(Permission::Network))
        );
    }

    #[test]
    fn sandbox_reads_and_writes_inside_its_folder() {
        let dir = TempDir::new().unwrap();
        let mut host = SandboxHost::new(dir.path().join("sandbox"), all_files());
        host.write_file("notes/hello.txt", "سلام").unwrap();
        assert_eq!(host.read_file("notes/hello.txt").unwrap(), "سلام");
        assert!(
            host.read_file("missing.txt").unwrap_err()
                != HostError::Unavailable(Permission::FileRead)
        );
    }

    #[test]
    fn sandbox_requires_permission() {
        let dir = TempDir::new().unwrap();
        let mut host = SandboxHost::new(dir.path().join("sandbox"), Permissions::default());
        assert_eq!(
            host.write_file("a.txt", "x"),
            Err(HostError::PermissionDenied(Permission::FileWrite))
        );
        assert_eq!(
            host.read_file("a.txt"),
            Err(HostError::PermissionDenied(Permission::FileRead))
        );
    }

    #[test]
    fn sandbox_rejects_traversal_absolute_and_empty_paths() {
        let dir = TempDir::new().unwrap();
        let mut host = SandboxHost::new(dir.path().join("sandbox"), all_files());
        for bad in [
            "../escape.txt",
            "a/../../escape.txt",
            "/etc/passwd",
            "",
            ".",
        ] {
            assert!(
                matches!(host.write_file(bad, "x"), Err(HostError::Failed(_))),
                "expected failure for {bad}"
            );
            assert!(
                matches!(host.read_file(bad), Err(HostError::Failed(_))),
                "expected failure for {bad}"
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn sandbox_rejects_symlink_escape() {
        use std::os::unix::fs::symlink;
        let dir = TempDir::new().unwrap();
        let root = dir.path().join("sandbox");
        fs::create_dir_all(&root).unwrap();
        let outside = dir.path().join("outside.txt");
        fs::write(&outside, "secret").unwrap();
        symlink(&outside, root.join("link.txt")).unwrap();
        let mut host = SandboxHost::new(root, all_files());
        assert!(matches!(
            host.read_file("link.txt"),
            Err(HostError::Failed(_))
        ));
        assert!(matches!(
            host.write_file("link.txt", "x"),
            Err(HostError::Failed(_))
        ));
    }

    #[test]
    fn sandbox_limits_file_size_and_network_is_unavailable() {
        let dir = TempDir::new().unwrap();
        let mut host = SandboxHost::new(
            dir.path().join("sandbox"),
            Permissions {
                network: true,
                ..all_files()
            },
        );
        let big = "x".repeat(1_000_001);
        assert!(matches!(
            host.write_file("big.txt", &big),
            Err(HostError::Failed(_))
        ));
        assert_eq!(
            host.fetch("https://example.com"),
            Err(HostError::Unavailable(Permission::Network))
        );
    }
}
