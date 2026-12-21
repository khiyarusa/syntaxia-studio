use std::fs;

use syntaxia_interpreter::{Host, HostError, Permissions, SandboxHost};
use tempfile::TempDir;

fn host_with_full_access(root: &std::path::Path) -> SandboxHost {
    SandboxHost::new(
        root.to_path_buf(),
        Permissions {
            file_read: true,
            file_write: true,
            network: false,
        },
    )
}

#[test]
fn sandbox_rejects_traversal_absolute_and_special_paths() {
    let dir = TempDir::new().unwrap();
    let root = dir.path().join("sandbox");
    let mut host = host_with_full_access(&root);
    let outside = dir.path().join("secret.txt");
    fs::write(&outside, "top secret").unwrap();

    for path in [
        "../secret.txt",
        "sub/../../secret.txt",
        "/etc/passwd",
        "\\\\server\\share\\file.txt",
        "C:\\Windows\\win.ini",
        "file.txt:stream",
        "NUL",
        "con.txt",
        "sub/CON",
        "",
        "   ",
    ] {
        assert!(host.read_file(path).is_err(), "read should reject {path:?}");
        assert!(
            host.write_file(path, "evil").is_err(),
            "write should reject {path:?}"
        );
    }
    assert!(host.read_file("bad\0name").is_err());
    assert!(host.write_file("bad\0name", "x").is_err());
    assert!(!outside.exists() || fs::read_to_string(&outside).unwrap() == "top secret");
}

#[cfg(unix)]
#[test]
fn sandbox_blocks_symlink_escape_for_read_and_write() {
    use std::os::unix::fs::symlink;
    let dir = TempDir::new().unwrap();
    let root = dir.path().join("sandbox");
    fs::create_dir_all(&root).unwrap();
    let outside_file = dir.path().join("outside.txt");
    fs::write(&outside_file, "outside secret").unwrap();
    let link = root.join("escape.txt");
    symlink(&outside_file, &link).unwrap();
    let link_dir = root.join("escape-dir");
    symlink(dir.path(), &link_dir).unwrap();

    let mut host = host_with_full_access(&root);
    let read = host.read_file("escape.txt");
    assert!(read.is_err());
    if let Err(HostError::Failed(message)) = read {
        assert!(
            message.contains("inside the sandbox")
                || message.contains("not found")
                || message.contains("couldn't")
        );
    }
    assert!(host.write_file("escape.txt", "overwrite").is_err());
    assert_eq!(fs::read_to_string(&outside_file).unwrap(), "outside secret");

    let through_dir = host.write_file("escape-dir/escaped.txt", "evil");
    assert!(through_dir.is_err());
    assert!(!dir.path().join("escaped.txt").exists());
}

#[test]
fn sandbox_enforces_permissions_and_size_limits() {
    let dir = TempDir::new().unwrap();
    let root = dir.path().join("sandbox");
    let mut denied = SandboxHost::new(root.clone(), Permissions::default());
    assert_eq!(
        denied.read_file("note.txt"),
        Err(HostError::PermissionDenied(
            syntaxia_interpreter::Permission::FileRead
        ))
    );
    assert_eq!(
        denied.write_file("note.txt", "hi"),
        Err(HostError::PermissionDenied(
            syntaxia_interpreter::Permission::FileWrite
        ))
    );
    assert_eq!(
        denied.fetch("https://example.com"),
        Err(HostError::Unavailable(
            syntaxia_interpreter::Permission::Network
        ))
    );

    let mut host = host_with_full_access(&root);
    assert!(host.write_file("note.txt", "hello sandbox").is_ok());
    assert_eq!(host.read_file("note.txt").unwrap(), "hello sandbox");
    assert!(host.write_file("nested/dir/file.txt", "nested").is_ok());
    assert_eq!(host.read_file("nested/dir/file.txt").unwrap(), "nested");

    let too_big = "a".repeat(1_000_001);
    assert!(host.write_file("big.txt", &too_big).is_err());
    assert!(!root.join("big.txt").exists());
    let exact = "b".repeat(1_000_000);
    assert!(host.write_file("limit.txt", &exact).is_ok());
    assert_eq!(host.read_file("limit.txt").unwrap().len(), 1_000_000);
    assert!(host.fetch("https://example.com").is_err());
}

#[test]
fn sandbox_works_with_unicode_and_persian_file_names() {
    let dir = TempDir::new().unwrap();
    let root = dir.path().join("sandbox");
    let mut host = host_with_full_access(&root);
    assert!(host.write_file("سلام-یادداشت.txt", "متن").is_ok());
    assert_eq!(host.read_file("سلام-یادداشت.txt").unwrap(), "متن");
    assert!(host.write_file("پوشه/فایل.txt", "داخل").is_ok());
    assert_eq!(host.read_file("پوشه/فایل.txt").unwrap(), "داخل");
}
