//! Stage 75 property tests: the type checker never panics on untrusted input,
//! and every diagnostic carries bilingual words and valid positions.

use proptest::prelude::*;
use syntaxia_ir::templates::all_templates;
use syntaxia_types::check_program;

proptest! {
    #[test]
    fn arbitrary_text_never_panics_the_type_checker(input in ".{0,200}") {
        for template in all_templates().unwrap() {
            let result = check_program(&template, &input);
            for diagnostic in &result.diagnostics {
                prop_assert!(!diagnostic.message.en.trim().is_empty());
                prop_assert!(!diagnostic.message.fa.trim().is_empty());
                prop_assert!(diagnostic.line >= 1);
                prop_assert!(diagnostic.column >= 1);
                prop_assert!(diagnostic.code.starts_with('E'));
            }
        }
    }

    #[test]
    fn typed_snippets_with_random_names_never_panic(name in "[\\p{L}_][\\p{L}\\p{N}_]{0,12}") {
        let core = syntaxia_ir::templates::find_template("core").unwrap().unwrap();
        let source = format!("let {name}: number = 42\nprint({name})\n");
        let result = check_program(&core, &source);
        prop_assert!(result.diagnostics.iter().all(|d| !d.message.en.is_empty()));
    }
}
