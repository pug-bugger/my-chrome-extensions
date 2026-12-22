//! Writes the record link to the clipboard as rich text (HTML link) plus a
//! plain-text fallback.

use js_sys::{Array, Object, Promise, Reflect};
use wasm_bindgen::prelude::*;
use wasm_bindgen::JsCast;
use wasm_bindgen_futures::JsFuture;
use web_sys::{Blob, BlobPropertyBag, ClipboardEvent, HtmlDocument};

use crate::text::link_formats;

#[wasm_bindgen]
extern "C" {
    type ClipboardItem;

    #[wasm_bindgen(constructor, catch)]
    fn new(items: &Object) -> Result<ClipboardItem, JsValue>;

    #[wasm_bindgen(js_namespace = ["navigator", "clipboard"], js_name = write, catch)]
    fn clipboard_write(items: &Array) -> Result<Promise, JsValue>;
}

/// Copies `title` linked to `url`.
///
/// Uses the async Clipboard API first; if the page blocks it (for example via
/// a `Permissions-Policy` header), falls back to a `copy` event, which still
/// works because we are inside the user's click.
pub async fn copy_link(title: &str, url: &str) -> Result<(), JsValue> {
    let (html, plain) = link_formats(title, url);
    match write_async(&html, &plain).await {
        Ok(()) => Ok(()),
        Err(async_err) => match write_with_copy_event(&html, &plain) {
            Ok(true) => Ok(()),
            _ => Err(async_err),
        },
    }
}

async fn write_async(html: &str, plain: &str) -> Result<(), JsValue> {
    let data = Object::new();
    let html_blob: JsValue = blob(html, "text/html")?.into();
    let plain_blob: JsValue = blob(plain, "text/plain")?.into();
    Reflect::set(&data, &"text/html".into(), &html_blob)?;
    Reflect::set(&data, &"text/plain".into(), &plain_blob)?;
    let item = ClipboardItem::new(&data)?;
    JsFuture::from(clipboard_write(&Array::of1(&item))?).await?;
    Ok(())
}

fn blob(content: &str, mime: &str) -> Result<Blob, JsValue> {
    let opts = BlobPropertyBag::new();
    opts.set_type(mime);
    Blob::new_with_str_sequence_and_options(&Array::of1(&JsValue::from_str(content)), &opts)
}

fn write_with_copy_event(html: &str, plain: &str) -> Result<bool, JsValue> {
    let window = web_sys::window().ok_or("no window")?;
    let document: HtmlDocument = window.document().ok_or("no document")?.unchecked_into();

    let (html, plain) = (html.to_owned(), plain.to_owned());
    let on_copy = Closure::<dyn FnMut(ClipboardEvent)>::new(move |ev: ClipboardEvent| {
        if let Some(data) = ev.clipboard_data() {
            let _ = data.set_data("text/html", &html);
            let _ = data.set_data("text/plain", &plain);
            ev.prevent_default();
            ev.stop_immediate_propagation();
        }
    });
    let listener = on_copy.as_ref().unchecked_ref();

    window.add_event_listener_with_callback_and_bool("copy", listener, true)?;
    let copied = document.exec_command("copy");
    window.remove_event_listener_with_callback_and_bool("copy", listener, true)?;
    copied
}
