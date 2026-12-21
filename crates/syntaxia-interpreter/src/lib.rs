#![allow(clippy::result_large_err)]
//! Sandboxed tree-walking interpreter, step trace/time-travel and host
//! capability permissions for Syntaxia Studio languages.

pub mod host;
mod interpreter;
mod stdlib;

pub use host::{DefaultHost, Host, HostError, Permission, Permissions, SandboxHost};
pub use interpreter::{
    current_permission_key, run_program, run_program_with_host, RunOptions, RunResult,
    RuntimeDiagnostic, TraceStep, DEFAULT_MAX_STEPS,
};
