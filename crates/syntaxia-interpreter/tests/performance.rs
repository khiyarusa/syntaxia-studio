use std::time::Instant;

use syntaxia_interpreter::{run_program, RunOptions};
use syntaxia_ir::templates::find_template;

#[test]
fn small_playground_program_runs_under_100ms() {
    let language = find_template("pixel").unwrap().unwrap();
    let source = "let total = 0\nlet i = 0\nrepeat i < 50 {\n  total = total + i\n  i = i + 1\n}\ndraw(total)\n";
    let mut times = Vec::new();
    for _ in 0..25 {
        let started = Instant::now();
        let result = run_program(&language, source, RunOptions::default());
        times.push(started.elapsed().as_secs_f64() * 1000.0);
        assert!(result.ok, "{:?}", result.diagnostics);
        assert_eq!(result.output, vec!["1225".to_string()]);
    }
    times.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let median = times[times.len() / 2];
    assert!(
        median < 100.0,
        "small program median {median:.3}ms exceeded 100ms budget"
    );
}
