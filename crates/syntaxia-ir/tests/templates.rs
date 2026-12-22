use std::collections::BTreeSet;
use std::fs;
use std::path::PathBuf;

use syntaxia_ir::templates::{all_templates, find_template, TEMPLATE_SOURCES};
use syntaxia_ir::{
    parse_project_json, to_pretty_json, validate_language, ProjectFile, IR_VERSION,
    PROJECT_FORMAT_VERSION,
};

#[test]
fn every_embedded_template_is_valid_and_bilingual() {
    let templates = all_templates().expect("embedded templates parse");
    assert_eq!(templates.len(), 11);

    let mut ids = BTreeSet::new();
    for template in &templates {
        assert_eq!(template.ir_version, IR_VERSION, "{}", template.id);
        assert!(
            ids.insert(template.id.clone()),
            "duplicate id {}",
            template.id
        );
        assert!(!template.name.trim().is_empty());
        assert!(!template.description.en.trim().is_empty());
        assert!(!template.description.fa.trim().is_empty());
        let diagnostics = validate_language(template);
        assert!(
            diagnostics.is_empty(),
            "{} has diagnostics: {:?}",
            template.id,
            diagnostics
        );
    }
    for expected in [
        "salam", "bolt", "pixel", "dataflow", "core", "webby", "calc", "chatty", "quest", "parsi",
        "kiddo",
    ] {
        assert!(ids.contains(expected), "missing template {expected}");
    }
}

#[test]
fn legacy_projects_without_designer_fields_get_safe_defaults() {
    use syntaxia_ir::{OperatorFlags, SyntaxStyle, TemplateKind};
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let raw =
        fs::read_to_string(manifest_dir.join("../../examples/projects/hello-salam.syntaxia.json"))
            .unwrap();
    let mut value: serde_json::Value = serde_json::from_str(&raw).unwrap();
    let language = value.get_mut("language").unwrap().as_object_mut().unwrap();
    language.remove("templateKind");
    language.remove("syntaxStyle");
    language.remove("operators");
    let legacy = serde_json::to_string(&value).unwrap();
    let project = parse_project_json(&legacy).expect("legacy project parses");
    assert_eq!(project.language.template_kind, TemplateKind::Scripting);
    assert_eq!(project.language.syntax_style, SyntaxStyle::Indentation);
    assert_eq!(project.language.operators, OperatorFlags::default());
    assert!(validate_language(&project.language).is_empty());
}

#[test]
fn template_files_on_disk_match_embedded_sources() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let templates_dir = manifest_dir.join("../../examples/templates");
    let mut disk_stems = BTreeSet::new();
    for entry in fs::read_dir(&templates_dir).expect("read templates dir") {
        let entry = entry.expect("dir entry");
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("json") {
            continue;
        }
        let stem = path.file_stem().unwrap().to_string_lossy().to_string();
        disk_stems.insert(stem.clone());
        let disk_content = fs::read_to_string(&path).expect("read template");
        let embedded = TEMPLATE_SOURCES
            .iter()
            .find(|(name, _)| *name == stem)
            .unwrap_or_else(|| panic!("template {stem} is not embedded in templates.rs"));
        assert_eq!(
            disk_content, embedded.1,
            "template {stem} differs between disk and embedded copy"
        );
    }
    assert_eq!(disk_stems.len(), TEMPLATE_SOURCES.len());
}

#[test]
fn find_template_returns_none_for_unknown_id() {
    assert!(find_template("salam").unwrap().is_some());
    assert!(find_template("does-not-exist").unwrap().is_none());
}

#[test]
fn example_project_is_valid_and_roundtrips() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let raw =
        fs::read_to_string(manifest_dir.join("../../examples/projects/hello-salam.syntaxia.json"))
            .expect("read example project");
    let project = parse_project_json(&raw).expect("example project parses");
    assert_eq!(project.format_version, PROJECT_FORMAT_VERSION);
    assert_eq!(project.language.id, "salam");
    assert!(validate_language(&project.language).is_empty());
    assert!(!project.workspace.playground_code.is_empty());

    let serialized = to_pretty_json(&project).unwrap();
    let parsed_again: ProjectFile = parse_project_json(&serialized).unwrap();
    assert_eq!(project, parsed_again);
}

#[test]
fn parse_rejects_old_and_broken_shapes_with_bilingual_errors() {
    let missing_version = parse_project_json(r#"{"revision": 1}"#).unwrap_err();
    assert_eq!(missing_version.code, "E2002");
    assert!(!missing_version.message_en.is_empty());
    assert!(!missing_version.message_fa.is_empty());

    let wrong_version =
        parse_project_json(r#"{"formatVersion": 1, "revision": 1, "language": {"irVersion": 1}}"#)
            .unwrap_err();
    assert_eq!(wrong_version.code, "E2005");
    assert!(!wrong_version.message_en.is_empty());
    assert!(!wrong_version.message_fa.is_empty());

    let invalid_text = parse_project_json("").unwrap_err();
    assert_eq!(invalid_text.code, "E2003");
}
