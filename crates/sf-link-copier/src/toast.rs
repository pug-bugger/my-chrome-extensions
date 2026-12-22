//! A small, self-removing confirmation message at the bottom of the page.

use wasm_bindgen::prelude::*;
use wasm_bindgen::JsCast;
use web_sys::HtmlElement;

const TOAST_ID: &str = "sf-link-copier-toast";
const VISIBLE_MS: i32 = 1800;
const FADE_MS: i32 = 250;

pub enum Kind {
    Success,
    Error,
}

pub fn show(message: &str, kind: Kind) {
    if let Err(err) = try_show(message, kind) {
        web_sys::console::warn_2(&"[SF Link Copier] could not show toast:".into(), &err);
    }
}

fn try_show(message: &str, kind: Kind) -> Result<(), JsValue> {
    let window = web_sys::window().ok_or("no window")?;
    let document = window.document().ok_or("no document")?;

    if let Some(previous) = document.get_element_by_id(TOAST_ID) {
        previous.remove();
    }

    let toast: HtmlElement = document.create_element("div")?.unchecked_into();
    toast.set_id(TOAST_ID);
    toast.set_attribute("role", "status")?;
    toast.set_attribute("aria-live", "polite")?;
    toast.set_text_content(Some(message));

    let background = match kind {
        Kind::Success => "#032d60",
        Kind::Error => "#ba0517",
    };
    toast.style().set_css_text(&format!(
        "position:fixed;left:50%;bottom:56px;transform:translateX(-50%);\
         z-index:2147483647;max-width:min(560px,80vw);box-sizing:border-box;\
         padding:10px 16px;border-radius:8px;background:{background};color:#fff;\
         font:500 13px/1.4 'Salesforce Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;\
         box-shadow:0 4px 14px rgba(0,0,0,.25);white-space:nowrap;overflow:hidden;\
         text-overflow:ellipsis;pointer-events:none;opacity:1;\
         transition:opacity {FADE_MS}ms ease;"
    ));
    document.body().ok_or("no body")?.append_child(&toast)?;

    let fading = toast.clone();
    let fade = Closure::once_into_js(move || {
        let _ = fading.style().set_property("opacity", "0");
    });
    window.set_timeout_with_callback_and_timeout_and_arguments_0(fade.unchecked_ref(), VISIBLE_MS)?;

    let remove = Closure::once_into_js(move || toast.remove());
    window.set_timeout_with_callback_and_timeout_and_arguments_0(
        remove.unchecked_ref(),
        VISIBLE_MS + FADE_MS,
    )?;
    Ok(())
}
