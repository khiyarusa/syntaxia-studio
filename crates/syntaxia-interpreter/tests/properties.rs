use proptest::prelude::*;
use syntaxia_interpreter::{run_program, RunOptions};
use syntaxia_ir::templates::all_templates;

proptest! {
    #[test]
    fn arbitrary_text_never_panics_interpreter(input in ".{0,240}") {
        for template in all_templates().unwrap() {
            let result = run_program(
                &template,
                &input,
                RunOptions {
                    permissions: Default::default(),
                    max_steps: 80,
                },
            );
            prop_assert!(result.output.len() <= 1000);
            for diagnostic in &result.diagnostics {
                prop_assert!(!diagnostic.message.en.trim().is_empty());
                prop_assert!(!diagnostic.message.fa.trim().is_empty());
            }
        }
    }
}

#[test]
fn runtime_errors_never_show_raw_panics_for_tricky_programs() {
    let templates = all_templates().unwrap();
    let sources = [
        "let x = -\"a\"",
        "let x = 1 % 0",
        "let x = [1][-1]",
        "let x = [1][0.5]",
        "let x = { \"a\": 1 }[\"b\"]",
        "let x = 1[0]",
        "let f = 1\nf()",
        "def f() { give f() }\nprint(f())",
        "let x = true < false",
        "let x = \"a\" * 2",
    ];
    for template in &templates {
        for source in sources {
            let result = run_program(
                template,
                source,
                RunOptions {
                    permissions: Default::default(),
                    max_steps: 300,
                },
            );
            assert!(!result.ok, "{} / {} should fail", template.id, source);
            assert!(!result.diagnostics.is_empty());
            for diagnostic in &result.diagnostics {
                let text = format!("{} {}", diagnostic.message.en, diagnostic.message.fa);
                assert!(!text.contains("panicked"));
                assert!(!text.is_empty());
            }
        }
    }
}
