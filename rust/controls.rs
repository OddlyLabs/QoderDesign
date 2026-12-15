//! Resolved styles in logical pixels. The host renders the controls and owns interaction state.
//!
//! ```
//! use qoder_design_kit::{theme, Size, State, SwitchSize};
//! let ui = theme("forest-light").unwrap();
//! let button = ui.primary_button(Size::Medium, State::Hover);
//! assert_eq!(button.height, 28);
//! let field = ui.input(Size::Small, State::Focus);
//! assert_eq!(field.padding_x, 8);
//! let toggle = ui.switch(SwitchSize::Medium, true, State::Idle);
//! assert_eq!((toggle.width, toggle.thumb_x), (32, 13));
//! ```
use crate::{metrics as m, Color, Theme};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Size {
    Small,
    Medium,
    Large,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SwitchSize {
    Small,
    Medium,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum State {
    Idle,
    Hover,
    Focus,
    Pressed,
    Disabled,
}

/// Apply opacity to the whole control once. Padding excludes the 1px border.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ControlStyle {
    pub height: u16,
    pub padding_x: u16,
    pub radius: u16,
    pub font_size: u16,
    pub fill: Color,
    pub text: Color,
    pub border: Color,
    pub opacity: f32,
}

/// Thumb offsets are relative to the inside edge of the 1px track border.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct SwitchStyle {
    pub width: u16,
    pub height: u16,
    pub thumb_width: u16,
    pub thumb_height: u16,
    pub thumb_x: u16,
    pub track: Color,
    pub border: Color,
    pub thumb: Color,
    pub opacity: f32,
}
impl State {
    fn opacity(self) -> f32 {
        if self == Self::Disabled {
            0.5
        } else {
            1.0
        }
    }
}
impl Theme {
    fn role(&self, key: &str) -> Color {
        self.color(key).expect("missing built-in control color")
    }
    fn control(&self, size: Size, state: State) -> ControlStyle {
        let i = size as usize;
        ControlStyle {
            height: m::BUTTON_HEIGHTS[i],
            padding_x: m::INPUT_PADDING[i],
            radius: m::RADII_2XL,
            font_size: m::BUTTON_FONT_SIZES[i],
            fill: self.role("bg-container"),
            text: self.role("text"),
            border: Color(0),
            opacity: state.opacity(),
        }
    }
    /// Primary button, including the light mint and parchment contrast adjustments.
    pub fn primary_button(&self, size: Size, state: State) -> ControlStyle {
        ControlStyle {
            fill: self.role(match state {
                State::Hover => "action-hover",
                State::Focus | State::Pressed => "action-active",
                _ => "action-fill",
            }),
            text: self.role("action-text"),
            ..self.control(size, state)
        }
    }
    /// Single-line text field. Pressed represents a field that has acquired focus.
    pub fn input(&self, size: Size, state: State) -> ControlStyle {
        ControlStyle {
            border: self.role(match state {
                State::Hover => "border-secondary",
                State::Focus | State::Pressed => "border",
                _ => "border-tertiary",
            }),
            ..self.control(size, state)
        }
    }
    /// Stable switch geometry. Pressed selects the widest point of the pointer animation.
    pub fn switch(&self, size: SwitchSize, checked: bool, state: State) -> SwitchStyle {
        let (width, height, diameter, hover, pressed, on, off) = match size {
            SwitchSize::Small => (
                m::SWITCH_SM_TRACK_WIDTH,
                m::SWITCH_SM_TRACK_HEIGHT,
                m::SWITCH_SM_THUMB_SIZE,
                m::SWITCH_SM_HOVER_WIDTH,
                m::SWITCH_SM_ATTRACT_WIDTH,
                m::SWITCH_SM_CHECKED_TRANSLATE_X,
                m::SWITCH_SM_UNCHECKED_TRANSLATE_X,
            ),
            SwitchSize::Medium => (
                m::SWITCH_MD_TRACK_WIDTH,
                m::SWITCH_MD_TRACK_HEIGHT,
                m::SWITCH_MD_THUMB_SIZE,
                m::SWITCH_MD_HOVER_WIDTH,
                m::SWITCH_MD_ATTRACT_WIDTH,
                m::SWITCH_MD_CHECKED_TRANSLATE_X,
                m::SWITCH_MD_UNCHECKED_TRANSLATE_X,
            ),
        };
        let thumb_width = match state {
            State::Hover => hover,
            State::Pressed => pressed,
            _ => diameter,
        };
        SwitchStyle {
            width,
            height,
            thumb_width,
            thumb_height: diameter,
            thumb_x: if checked {
                on + diameter - thumb_width
            } else {
                off
            },
            track: self.role(if checked { "primary" } else { "switch-off-bg" }),
            border: if state == State::Focus {
                self.role("primary-border")
            } else if checked {
                Color(0)
            } else {
                self.role("switch-off-border")
            },
            thumb: self.role("text-on-primary"),
            opacity: state.opacity(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn states_and_sizes() {
        for ui in crate::THEMES {
            for state in [
                State::Idle,
                State::Hover,
                State::Focus,
                State::Pressed,
                State::Disabled,
            ] {
                for size in [Size::Small, Size::Medium, Size::Large] {
                    let b = ui.primary_button(size, state);
                    let input = ui.input(size, state);
                    assert_eq!(input.height, b.height);
                    assert_eq!(b.opacity, if state == State::Disabled { 0.5 } else { 1.0 });
                    assert_eq!(b.text, ui.role("text-on-primary"));
                    assert_eq!(input.fill, ui.role("bg-container"));
                }
                for size in [SwitchSize::Small, SwitchSize::Medium] {
                    let off = ui.switch(size, false, state);
                    let on = ui.switch(size, true, state);
                    assert_eq!(off.thumb_x + on.thumb_x + on.thumb_width + 2, on.width);
                    assert_eq!(on.thumb_height + 4, on.height);
                    assert_eq!(on.track, ui.role("primary"));
                }
            }
        }
    }
}
