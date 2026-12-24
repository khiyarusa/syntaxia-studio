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


/// Stage 75 contract: the interpreter honours the step limit on generated loops.
proptest! {
    #[test]
    fn generated_loop_never_exceeds_step_budget(limit in 1usize..40) {
        let language = syntaxia_ir::templates::find_template("pixel").unwrap().unwrap();
        let source = "let i = 0\nwhile true {\n  i = i + 1\n}\n";
        let result = run_program(
            &language,
            source,
            RunOptions {
                permissions: Default::default(),
                max_steps: limit,
            },
        );
        prop_assert!(!result.ok);
        prop_assert!(result.diagnostics.iter().any(|d| d.code == "E6008"));
        prop_assert!(result.steps.len() <= limit + 2, "steps {} vs limit {}", result.steps.len(), limit);
        for diagnostic in &result.diagnostics {
            prop_assert!(!diagnostic.message.en.is_empty());
            prop_assert!(!diagnostic.message.fa.is_empty());
        }
    }
}
