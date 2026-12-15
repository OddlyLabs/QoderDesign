//! Write a self-contained SVG swatch sheet to stdout. `cargo run --offline --example preview > themes.svg`
use qoder_design_kit::{metrics, THEMES};
fn main() {
    println!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1092 704" width="1092" height="704" font-family="system-ui,sans-serif"><rect width="100%" height="100%" fill="#eceeea"/><text x="36" y="53" font-size="23" font-weight="600" fill="#202821">Qoder Design Kit</text><text x="1056" y="52" text-anchor="end" fill="#4b6254" font-size="14">Rust  /  {}  ·  sRGB</text>"##,
        env!("CARGO_PKG_VERSION")
    );
    for (index, t) in THEMES.iter().enumerate() {
        let color = |key: &str| format!("#{:08x}", t.color(key).unwrap().0);
        println!(
            r#"<g transform="translate({} {})"><rect width="328" height="180" rx="16" fill="{}"/><text x="20" y="36" fill="{}" font-size="17" font-weight="500">{}</text><text x="307" y="36" text-anchor="end" fill="{}" font-size="12">{}</text>"#,
            36 + index % 3 * 346,
            84 + index / 3 * 200,
            color("bg-layout"),
            color("text"),
            t.label,
            color("text-secondary"),
            t.id
        );
        for (j, key) in [
            "primary",
            "success",
            "warning",
            "error",
            "info",
            "accent-mauve",
            "accent-teal",
        ]
        .iter()
        .enumerate()
        {
            println!(
                r#"<rect x="{}" y="58" width="36" height="42" rx="6" fill="{}"/>"#,
                20 + j * 42,
                color(key)
            );
        }
        println!(
            r#"<rect x="20" y="128" width="105" height="{}" rx="14" fill="{}"/><text x="72" y="147" fill="{}" font-size="13" text-anchor="middle">Continue</text><text x="306" y="147" fill="{}" font-family="monospace" text-anchor="end" font-size="13">{}</text></g>"#,
            metrics::BUTTON_HEIGHTS[1],
            color("action-fill"),
            color("action-text"),
            color("text-secondary"),
            color("action-fill")
        );
    }
    println!("</svg>");
}
