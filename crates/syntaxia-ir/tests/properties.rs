use proptest::prelude::*;

use syntaxia_ir::templates::find_template;
use syntaxia_ir::{
    parse_project_json, to_pretty_json, validate_language, KeywordLanguage, ProjectFile,
};

proptest! {
    #[test]
    fn arbitrary_text_never_panics_the_project_parser(input in ".*") {
        match parse_project_json(&input) {
            Ok(project) => {
                let _ = to_pretty_json(&project);
            }
            Err(error) => {
                prop_assert!(error.code.starts_with('E'));
                prop_assert!(!error.message_en.is_empty());
                prop_assert!(!error.message_fa.is_empty());
            }
        }
    }

    #[test]
    fn arbitrary_unicode_and_persian_edits_never_panic_validation(
        name in ".*",
        id in ".*",
        version in ".*",
        en_word in ".*",
        fa_word in ".*",
    ) {
        let mut language = find_template("salam").unwrap().unwrap();
        language.name = name.chars().take(120).collect();
        language.id = id.chars().take(80).collect();
        language.version = version.chars().take(40).collect();
        language.keywords.get_mut("print").unwrap().en = en_word.chars().take(40).collect();
        language.keywords.get_mut("print").unwrap().fa = fa_word.chars().take(40).collect();
        let diagnostics = validate_language(&language);
        for diagnostic in &diagnostics {
            prop_assert!(!diagnostic.message.en.is_empty());
            prop_assert!(!diagnostic.message.fa.is_empty());
        }
        let project = ProjectFile::new(language);
        let json = to_pretty_json(&project).unwrap();
        let parsed = parse_project_json(&json).unwrap();
        prop_assert_eq!(parsed, project);
    }

    #[test]
    fn random_keyword_spellings_with_persian_letters_never_panic(input in "[\\p{L}_][\\p{L}\\p{N}_]{0,20}") {
        let mut language = find_template("core").unwrap().unwrap();
        language.keywords.get_mut("print").unwrap().fa = input.clone();
        language.keywords.get_mut("print").unwrap().en = input;
        let diagnostics = validate_language(&language);
        for diagnostic in &diagnostics {
            prop_assert!(!diagnostic.message.en.is_empty());
            prop_assert!(!diagnostic.message.fa.is_empty());
        }
    }
}

#[test]
fn persian_keywords_and_emoji_rules() {
    let mut language = find_template("salam").unwrap().unwrap();
    language.keywords.get_mut("print").unwrap().fa = "بگذار_۲".to_string();
    let diagnostics = validate_language(&language);
    assert!(
        diagnostics.iter().all(|d| d.code == "E1005"),
        "Persian letter+underscore+Persian digit should be a valid word shape: {diagnostics:?}"
    );

    language.keywords.get_mut("print").unwrap().fa = "چاپ!".to_string();
    let diagnostics = validate_language(&language);
    assert!(diagnostics.iter().any(|d| d.code == "E1004"));
    assert!(diagnostics
        .iter()
        .find(|d| d.code == "E1004")
        .and_then(|d| d.fix.as_ref())
        .is_some());

    // Keyword language is preserved in JSON serialization.
    language.keyword_language = KeywordLanguage::Fa;
    let project = ProjectFile::new(language);
    let json = to_pretty_json(&project).unwrap();
    assert!(json.contains("\"keywordLanguage\": \"fa\""));
}

#[test]
fn emoji_and_control_characters_are_rejected_not_panicking() {
    let mut language = find_template("pixel").unwrap().unwrap();
    for bad in ["🎮", "draw\n", "\u{0}", "  ", "a-b", "..."] {
        language.keywords.get_mut("print").unwrap().en = bad.to_string();
        let diagnostics = validate_language(&language);
        assert!(
            diagnostics
                .iter()
                .any(|d| d.code == "E1004" || d.code == "E1003"),
            "expected keyword error for {bad:?}, got {diagnostics:?}"
        );
    }
}

/// Stage 75 contract: v3/v4 fixtures migrate losslessly into the current IR.
/// ensures: every user-visible field survives parse -> serialize -> parse and
/// the IR version reaches IR_VERSION with no block/keyword/setting loss.
#[test]
fn legacy_v3_and_v4_projects_migrate_losslessly() {
    use std::fs;
    use std::path::PathBuf;
    use syntaxia_ir::{parse_project_json, to_pretty_json, IR_VERSION};
    let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../examples/fixtures");
    for name in ["v3-project-ir1.json", "v4-project-ir2.json"] {
        let raw = fs::read_to_string(dir.join(name)).expect("read legacy fixture");
        let project = parse_project_json(&raw).expect("legacy project opens");
        assert_eq!(project.language.ir_version, IR_VERSION, "{name}");
        let before = format!(
            "{:?}|{:?}|{:?}|{}",
            project.language.name,
            project.language.keywords,
            project.workspace.blocks_json,
            project.workspace.playground_code
        );
        let json = to_pretty_json(&project).expect("serialize migrated project");
        let again = parse_project_json(&json).expect("migrated project re-parses");
        let after = format!(
            "{:?}|{:?}|{:?}|{}",
            again.language.name,
            again.language.keywords,
            again.workspace.blocks_json,
            again.workspace.playground_code
        );
        assert_eq!(before, after);
        assert_eq!(project, again, "{name} round-trip drifted");
    }
}

// Stage 75 contract: real catalogue strings plus generated long words round-trip
// through the project JSON codec with identical user content.
proptest! {
    #[test]
    fn generated_project_content_roundtrips_without_loss(name in "[\\p{L} ]{1,40}", tagline in "[\\p{L} .!]{1,80}", code in ".{0,200}") {
        use syntaxia_ir::{parse_project_json, to_pretty_json};
        let mut language = find_template("salam").unwrap().unwrap();
        language.name = name.clone();
        language.description.en = tagline.clone();
        let mut project = ProjectFile::new(language);
        project.workspace.playground_code = code.clone();
        let json = to_pretty_json(&project).unwrap();
        let parsed = parse_project_json(&json).unwrap();
        prop_assert_eq!(&parsed.language.name, &name);
        prop_assert_eq!(&parsed.language.description.en, &tagline);
        prop_assert_eq!(&parsed.workspace.playground_code, &code);
        prop_assert_eq!(parsed, project);
    }
}
