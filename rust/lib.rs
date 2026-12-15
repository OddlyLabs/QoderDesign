//! Qoder Design Kit 1.0 — framework-neutral design data. No build script or renderer.
//!
//! ```
//! use qoder_design_kit::{theme, metrics, Platform};
//! let forest = theme("forest-light").unwrap();
//! assert_eq!(forest.color("primary").unwrap().rgba(), [75,111,90,255]);
//! assert_eq!(forest.color_on(Platform::Linux,"shell").unwrap().rgba()[3],128);
//! assert_eq!(metrics::BUTTON_HEIGHTS[1], 28);
//! ```
#![forbid(unsafe_code)]
#![no_std]
#[rustfmt::skip]
mod generated;
mod controls;
pub use controls::{ControlStyle, Size, State, SwitchSize, SwitchStyle};
#[cfg(feature = "icons")]
pub use generated::ICONS;
pub use generated::{metrics, THEMES};

/// Packed sRGB in 0xRRGGBBAA order. Alpha is straight, not premultiplied.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Color(pub u32);
impl Color {
    pub const fn rgba(self) -> [u8; 4] {
        self.0.to_be_bytes()
    }
    pub fn normalized(self) -> [f32; 4] {
        self.rgba().map(|v| v as f32 / 255.0)
    }
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Platform {
    Windows,
    Linux,
}
impl Platform {
    pub const fn content_radius(self) -> u16 {
        match self {
            Self::Windows => metrics::CONTENT_RADIUS,
            Self::Linux => metrics::LINUX_CONTENT_RADIUS,
        }
    }
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Shadow {
    pub color: Color,
    pub x: i16,
    pub y: i16,
    pub blur: u16,
    pub spread: i16,
    pub inset: bool,
}
#[derive(Debug)]
pub struct Theme {
    pub id: &'static str,
    pub label: &'static str,
    pub dark: bool,
    /// Linux window blur in logical pixels. Opaque hosts can use 0.
    pub chrome_blur: u16,
    pub colors: &'static [(&'static str, Color)],
    linux: &'static [(&'static str, Color)],
    shadows: &'static [(&'static str, &'static [Shadow])],
}
impl Theme {
    pub fn color(&self, role: &str) -> Option<Color> {
        self.colors
            .binary_search_by(|(k, _)| k.cmp(&role))
            .ok()
            .map(|i| self.colors[i].1)
    }
    pub fn color_on(&self, platform: Platform, role: &str) -> Option<Color> {
        if platform == Platform::Linux {
            if let Some((_, value)) = self.linux.iter().find(|(k, _)| *k == role) {
                return Some(*value);
            }
        }
        self.color(role)
    }
    /// Separate two-mode site palette for product pages.
    pub fn web(&self, role: &str) -> Option<Color> {
        generated::WEB
            .iter()
            .find(|(k, _, _)| *k == role)
            .map(|(_, light, dark)| if self.dark { *dark } else { *light })
    }
    pub fn shadow(&self, role: &str) -> Option<&'static [Shadow]> {
        self.shadows
            .iter()
            .find(|(k, _)| *k == role)
            .map(|(_, v)| *v)
    }
}
pub fn theme(id: &str) -> Option<&'static Theme> {
    let key = if id == "dark" { "forest-dark" } else { id };
    THEMES.iter().find(|t| t.id == key)
}
/// SVG source, including `currentColor`. Enable the `icons` feature to embed the files.
#[cfg(feature = "icons")]
pub fn icon(name: &str) -> Option<&'static str> {
    ICONS
        .binary_search_by(|(k, _)| k.cmp(&name))
        .ok()
        .map(|i| ICONS[i].1)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stable_roles() {
        assert_eq!(THEMES.len(), 9);
        for t in THEMES {
            assert_eq!(t.colors.len(), 112);
            for (k, _) in THEMES[0].colors {
                assert!(t.color(k).is_some(), "{k}");
            }
            assert!(!t.shadow("shadow-raised").unwrap().is_empty());
            assert_eq!(t.color("action-text"), t.color("text-on-primary"));
            assert!(t.web("primary-btn").is_some());
        }
        assert!(theme("unknown").is_none());
        assert!(theme("dark").unwrap().dark);
    }
    #[test]
    fn theme_exceptions() {
        assert_eq!(
            theme("mint-light").unwrap().color("action-fill"),
            Some(Color(0x277159ff))
        );
        assert_eq!(
            theme("light-parchment").unwrap().color("action-fill"),
            Some(Color(0xb05a3bff))
        );
        let bee = theme("bee-light").unwrap();
        assert_ne!(bee.color("window-top"), bee.color("window-bottom"));
        assert_eq!(Platform::Linux.content_radius(), 8);
    }
    #[cfg(feature = "icons")]
    #[test]
    fn all_icons() {
        assert_eq!(ICONS.len(), 125);
        for (name, svg) in ICONS {
            assert!(icon(name).unwrap().contains("<svg"));
            assert_eq!(icon(name), Some(*svg))
        }
        assert!(icon("missing").is_none());
    }
}
