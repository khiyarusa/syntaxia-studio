#!/usr/bin/env python3
"""Honest local benchmark harness: Syntaxia native (Rust codegen) vs Python vs Node."""
import json
import os
import platform
import shutil
import statistics
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BENCH = ROOT / "benchmarks"
IMPL = BENCH / "impl"
RUNS = 3


def measure(cmd, runs=RUNS):
    times = []
    expected = None
    for _ in range(runs):
        start = time.perf_counter()
        proc = subprocess.run(cmd, capture_output=True, text=True, check=True)
        elapsed = (time.perf_counter() - start) * 1000.0
        times.append(elapsed)
        expected = proc.stdout.strip()
    return statistics.median(times), min(times), expected


def main():
    cli = ROOT / "target" / "release" / "syntaxia-build"
    subprocess.run(
        ["cargo", "build", "--release", "--quiet", "-p", "syntaxia-codegen", "--bin", "syntaxia-build"],
        cwd=ROOT,
        check=True,
    )
    if not cli.exists():
        raise SystemExit(f"missing CLI at {cli}")

    results = []
    for name in ["loops", "recursion", "strings", "json_parse", "list_update"]:
        source = IMPL / f"{name}.syntaxia"
        out_dir = Path("/tmp/syntaxia-bench") / name
        shutil.rmtree(out_dir, ignore_errors=True)
        build = subprocess.run(
            [str(cli), "--template", "pixel", "--source", str(source), "--out", str(out_dir), "--opt", "release"],
            capture_output=True,
            text=True,
            check=True,
        )
        exe = build.stdout.strip()
        native_ms, native_min, native_out = measure([exe])
        py_ms, py_min, py_out = measure([sys.executable, str(IMPL / f"{name}.py")])
        node = shutil.which("node")
        if not node:
            raise SystemExit("Node.js is required for JS comparison")
        js_ms, js_min, js_out = measure([node, str(IMPL / f"{name}.mjs")])
        if not (native_out == py_out == js_out):
            raise SystemExit(f"output mismatch for {name}: {native_out!r} {py_out!r} {js_out!r}")
        size = os.path.getsize(exe)
        results.append({
            "name": name,
            "native_ms": round(native_ms, 2),
            "python_ms": round(py_ms, 2),
            "node_ms": round(js_ms, 2),
            "native_vs_python": round(py_ms / native_ms, 2) if native_ms else None,
            "native_vs_node": round(js_ms / native_ms, 2) if native_ms else None,
            "binary_bytes": size,
            "output": native_out,
        })
    meta = {
        "platform": platform.platform(),
        "python": platform.python_version(),
        "node": subprocess.run(["node", "--version"], capture_output=True, text=True).stdout.strip(),
        "runs": RUNS,
        "timing": "median wall-clock ms including process startup",
        "results": results,
    }
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
