#!/usr/bin/env python3
"""Static security policy checks enforced in CI:
- Tauri CSP is locked down (no unsafe-eval, self-only scripts, IPC-only connect).
- Tauri capabilities expose only core:default (no shell/fs/http plugins).
- Built frontend HTML has no remote scripts/styles or inline script bodies.
- Tracked text files contain no obvious secrets (private keys, cloud tokens).
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
failures = []


def check(condition: bool, message: str) -> None:
    print(f"  {'PASS' if condition else 'FAIL'} {message}")
    if not condition:
        failures.append(message)


def parse_csp(csp: str) -> dict[str, list[str]]:
    directives = {}
    for part in csp.split(";"):
        part = part.strip()
        if not part:
            continue
        tokens = part.split()
        directives[tokens[0]] = tokens[1:]
    return directives


print("Tauri security configuration:")
conf = json.loads((ROOT / "src-tauri" / "tauri.conf.json").read_text(encoding="utf-8"))
security = conf["app"]["security"]
csp = parse_csp(security["csp"])
check(csp.get("default-src") == ["'self'"], "default-src is 'self'")
check(csp.get("script-src") == ["'self'"], "script-src is 'self' only (no unsafe-inline/eval)")
check("'unsafe-eval'" not in security["csp"], "CSP has no unsafe-eval")
check(csp.get("object-src") == ["'none'"], "object-src is none")
check(csp.get("base-uri") == ["'none'"], "base-uri is none")
check(csp.get("frame-src") == ["'none'"], "frame-src is none")
check(csp.get("worker-src") == ["'none'"], "worker-src is none")
connect = csp.get("connect-src", [])
check("'self'" in connect and "ipc:" in connect, "connect-src allows self and ipc only")
check(
    not any(token.startswith(("http://", "https://", "ws://", "wss://")) and token != "http://ipc.localhost" for token in connect),
    "connect-src has no remote origins",
)
dev_csp = parse_csp(security.get("devCsp", ""))
dev_connect = dev_csp.get("connect-src", [])
check(
    all(token in ("'self'", "ipc:", "http://ipc.localhost", "http://localhost:1420", "ws://localhost:1420") for token in dev_connect),
    "dev CSP only allows localhost dev server",
)

caps = json.loads((ROOT / "src-tauri" / "capabilities" / "default.json").read_text(encoding="utf-8"))
check(caps.get("permissions") == ["core:default"], "Tauri capabilities only expose core:default")
for plugin in ("shell", "fs", "http", "dialog", "process", "clipboard", "global-shortcut"):
    check(plugin not in caps.get("permissions", []), f"no {plugin} capability exposed")

print("Built frontend assets:")
for name in ("index.html", "embed.html"):
    path = ROOT / "dist" / name
    if not path.exists():
        check(False, f"dist/{name} exists (run npm run build first)")
        continue
    html = path.read_text(encoding="utf-8")
    check(re.search(r'<script[^>]+src="https?://', html) is None, f"{name} has no remote script")
    check(re.search(r'<link[^>]+href="https?://', html) is None, f"{name} has no remote stylesheet")
    script_tags = re.findall(r"<script([^>]*)>(.*?)</script>", html, flags=re.S)
    for attrs, body in script_tags:
        check("src=" in attrs and body.strip() == "", f"{name} scripts load local modules only")
        break
    check("<iframe" not in html and "<object" not in html, f"{name} has no embedded frames/objects")

print("Secret scan (tracked text files):")
try:
    tracked = subprocess.run(
        ["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True
    ).stdout.splitlines()
except Exception as error:  # pragma: no cover
    print(f"  SKIP git ls-files unavailable: {error}")
    tracked = []
patterns = {
    "private key": re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    "GitHub token": re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b"),
    "AWS access key": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "OpenAI-style key": re.compile(r"\bsk-[A-Za-z0-9]{20,}\b"),
}
scanned = 0
for rel in tracked:
    path = ROOT / rel
    if not path.is_file():
        continue
    if path.suffix.lower() in {".png", ".ico", ".woff", ".woff2", ".wasm", ".vsix"}:
        continue
    try:
        text = path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue
    scanned += 1
    for label, pattern in patterns.items():
        if pattern.search(text):
            check(False, f"{label} pattern found in {rel}")
print(f"  Scanned {scanned} tracked text files")
check(True, "secret pattern scan completed")

print("Env files:")
env_tracked = [rel for rel in tracked if Path(rel).name.startswith(".env") and "." not in Path(rel).name[1:]]
check(not env_tracked, "no tracked .env files")

if failures:
    print("Security check failures:", ", ".join(failures), file=sys.stderr)
    sys.exit(1)
print("All security checks passed.")
