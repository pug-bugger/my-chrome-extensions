//! Salesforce Record Link Copier.
//!
//! Content-script logic compiled to WebAssembly. On a Salesforce record page,
//! the record title becomes clickable: hovering shows a pointer and underline,
//! clicking copies the title as a link to the record (rich text + plain text).

mod clipboard;
mod record_url;
mod text;
mod title;
mod toast;

use std::cell::{Cell, RefCell};

use wasm_bindgen::prelude::*;
use wasm_bindgen::JsCast;
use web_sys::{Element, EventTarget, HtmlElement, MouseEvent};

use record_url::{RecordPage, Ui};
use title::Title;

/// Set on title headings this extension has made clickable.
const MARK_ATTR: &str = "data-sf-link-copier";

thread_local! {
    static STARTED: Cell<bool> = const { Cell::new(false) };
    /// Switched from the extension's popup.
    static ENABLED: Cell<bool> = const { Cell::new(true) };
    /// The record-name element currently underlined, if any.
    static HOVERED: RefCell<Option<Element>> = const { RefCell::new(None) };
}

/// Entry point, called by `content.js` after the module is loaded.
#[wasm_bindgen]
pub fn start() -> Result<(), JsValue> {
    if STARTED.with(|s| s.replace(true)) {
        return Ok(());
    }
    let document = web_sys::window()
        .and_then(|w| w.document())
        .ok_or("no document")?;

    // Delegated, capture-phase listeners: they keep working while Lightning
    // swaps pages in and out without reloading, and need no DOM scanning.
    listen(&document, "mouseover", on_mouse_over)?;
    listen(&document, "mouseout", on_mouse_out)?;
    listen(&document, "click", on_click)?;
    Ok(())
}

/// Turns the feature on or off without reloading the page.
#[wasm_bindgen]
pub fn set_enabled(enabled: bool) {
    ENABLED.with(|e| e.set(enabled));
    if !enabled {
        clear_hover();
    }
}

fn is_enabled() -> bool {
    ENABLED.with(Cell::get)
}

fn clear_hover() {
    if let Some(previous) = HOVERED.with(|cell| cell.borrow_mut().take()) {
        set_underline(&previous, false);
    }
}

fn listen(target: &EventTarget, kind: &str, handler: fn(MouseEvent)) -> Result<(), JsValue> {
    let callback = Closure::<dyn FnMut(MouseEvent)>::new(handler);
    target.add_event_listener_with_callback_and_bool(kind, callback.as_ref().unchecked_ref(), true)?;
    callback.forget(); // lives as long as the page
    Ok(())
}

fn current_page() -> Option<RecordPage> {
    let location = web_sys::window()?.location();
    record_url::parse(&location.origin().ok()?, &location.pathname().ok()?)
}

fn on_mouse_over(ev: MouseEvent) {
    let found = current_page().and_then(|page| title::find(&ev, page.ui).map(|t| (t, page)));

    if !is_enabled() {
        // Titles hovered before the switch-off still look clickable.
        if let Some((t, _)) = found {
            undecorate(&t);
        }
        return;
    }

    HOVERED.with(|cell| {
        let mut hovered = cell.borrow_mut();
        if let (Some((t, _)), Some(current)) = (&found, hovered.as_ref()) {
            if &t.name_el == current {
                return; // still on the same title
            }
        }
        if let Some(previous) = hovered.take() {
            set_underline(&previous, false);
        }
        if let Some((t, page)) = found {
            decorate(&t, &page);
            set_underline(&t.name_el, true);
            *hovered = Some(t.name_el);
        }
    });
}

fn on_mouse_out(ev: MouseEvent) {
    // Pointer left the window.
    if ev.related_target().is_none() {
        clear_hover();
    }
}

fn on_click(ev: MouseEvent) {
    if !is_enabled() {
        return;
    }
    let plain_left_click = ev.button() == 0
        && ev.detail() <= 1
        && !(ev.alt_key() || ev.ctrl_key() || ev.meta_key() || ev.shift_key());
    if !plain_left_click {
        return;
    }
    let Some(page) = current_page() else { return };
    let Some(t) = title::find(&ev, page.ui) else { return };
    if has_text_selection() {
        return; // the user is selecting text, not asking for a link
    }

    let name = display_name(&t, &page);
    let url = page.url;
    wasm_bindgen_futures::spawn_local(async move {
        match clipboard::copy_link(&name, &url).await {
            Ok(()) => toast::show(&format!("Link copied: {name}"), toast::Kind::Success),
            Err(err) => {
                web_sys::console::error_2(&"[SF Link Copier] copy failed:".into(), &err);
                toast::show("Could not copy the link to the clipboard", toast::Kind::Error);
            }
        }
    });
}

/// Record name from the header, then from the tab title, then the record ID.
fn display_name(t: &Title, page: &RecordPage) -> String {
    let name = title::record_name(t);
    if !name.is_empty() {
        return name;
    }
    if page.ui == Ui::Lightning {
        let doc_title = web_sys::window()
            .and_then(|w| w.document())
            .map(|d| d.title())
            .unwrap_or_default();
        if let Some(name) = text::name_from_document_title(&doc_title) {
            return name;
        }
    }
    page.record_id.clone()
}

fn decorate(t: &Title, page: &RecordPage) {
    if !t.clickable.has_attribute(MARK_ATTR) {
        let _ = t.clickable.set_attribute(MARK_ATTR, "");
        if let Some(el) = t.clickable.dyn_ref::<HtmlElement>() {
            let _ = el.style().set_property("cursor", "pointer");
        }
    }
    // Refreshed on every hover so it follows inline edits of the name.
    let tooltip = format!("Click to copy link: {}", display_name(t, page));
    let _ = t.name_el.set_attribute("title", &tooltip);
}

fn undecorate(t: &Title) {
    if !t.clickable.has_attribute(MARK_ATTR) {
        return;
    }
    let _ = t.clickable.remove_attribute(MARK_ATTR);
    if let Some(el) = t.clickable.dyn_ref::<HtmlElement>() {
        let _ = el.style().remove_property("cursor");
    }
    let _ = t.name_el.remove_attribute("title");
}

fn set_underline(el: &Element, on: bool) {
    let Some(el) = el.dyn_ref::<HtmlElement>() else { return };
    let style = el.style();
    if on {
        let _ = style.set_property("text-decoration", "underline");
        let _ = style.set_property("text-underline-offset", "3px");
    } else {
        let _ = style.remove_property("text-decoration");
        let _ = style.remove_property("text-underline-offset");
    }
}

fn has_text_selection() -> bool {
    web_sys::window()
        .and_then(|w| w.get_selection().ok().flatten())
        .is_some_and(|s| !s.is_collapsed() && !String::from(s.to_string()).trim().is_empty())
}
