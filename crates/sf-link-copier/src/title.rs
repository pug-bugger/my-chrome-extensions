//! Finds the record title element from a mouse event and reads its text.
//!
//! Salesforce renders Lightning pages with LWC, sometimes with real (native)
//! shadow DOM and sometimes with synthetic shadow DOM. Instead of querying
//! the document up front, we look at the event's composed path, which crosses
//! open shadow roots, and we read text by walking the *flat* tree (shadow
//! roots and slotted nodes), so both rendering modes work.

use wasm_bindgen::JsCast;
use web_sys::{AssignedNodesOptions, Element, Event, HtmlSlotElement, Node};

use crate::record_url::Ui;
use crate::text::normalize_ws;

/// Guards against pathological trees.
const MAX_DEPTH: u32 = 64;

pub struct Title {
    /// The heading that reacts to clicks (Lightning `h1`, Classic `h2.pageDescription`).
    pub clickable: Element,
    /// The element that holds the record name (underlined on hover).
    pub name_el: Element,
}

/// Returns the record title the event happened on, if any.
pub fn find(ev: &Event, ui: Ui) -> Option<Title> {
    let mut heading: Option<Element> = None;

    for target in ev.composed_path().iter() {
        let Ok(el) = target.dyn_into::<Element>() else {
            continue; // shadow roots, document, window
        };
        match heading {
            None if is_heading(&el, ui) => heading = Some(el),
            // A link or button inside the heading keeps its own behaviour.
            None if is_interactive(&el) => return None,
            None => {}
            Some(_) if is_record_header(&el, ui) => {
                let clickable = heading.take()?;
                let name_el = name_element(&clickable, ui);
                return Some(Title { clickable, name_el });
            }
            Some(_) => {}
        }
    }
    None
}

/// The record name as displayed in the header (may be empty).
pub fn record_name(title: &Title) -> String {
    let name = flat_text(&title.name_el);
    if name.is_empty() && title.name_el != title.clickable {
        return flat_text(&title.clickable);
    }
    name
}

fn is_heading(el: &Element, ui: Ui) -> bool {
    match ui {
        Ui::Lightning => el.local_name() == "h1",
        Ui::Classic => el.local_name() == "h2" && has_class(el, "pageDescription"),
    }
}

fn is_record_header(el: &Element, ui: Ui) -> bool {
    match ui {
        Ui::Lightning => {
            let tag = el.local_name();
            tag.starts_with("records-highlights")
                || tag.starts_with("records-lwc-highlights")
                || tag.starts_with("force-highlights")
                || has_class(el, "slds-page-header")
                || has_class(el, "forceHighlightsStencilDesktop")
        }
        Ui::Classic => has_class(el, "bPageTitle"),
    }
}

fn is_interactive(el: &Element) -> bool {
    matches!(
        el.local_name().as_str(),
        "a" | "button" | "input" | "select" | "textarea" | "summary"
    ) || matches!(
        el.get_attribute("role").as_deref(),
        Some("button" | "link" | "menuitem" | "tab" | "checkbox" | "switch")
    )
}

/// Picks the element holding the record name inside the heading:
/// 1. the LWC `primaryField` slot content (current Lightning header),
/// 2. `.slds-page-header__title` (older Aura header),
/// 3. the heading itself.
fn name_element(heading: &Element, ui: Ui) -> Element {
    if ui == Ui::Classic {
        return heading.clone();
    }
    let not_slot = |el: &Element| el.local_name() != "slot";
    find_flat(heading, &|el| {
        not_slot(el) && el.get_attribute("slot").as_deref() == Some("primaryField")
    })
    .or_else(|| find_flat(heading, &|el| not_slot(el) && has_class(el, "slds-page-header__title")))
    .unwrap_or_else(|| heading.clone())
}

fn has_class(el: &Element, class: &str) -> bool {
    el.class_list().contains(class)
}

/// Elements whose text is not part of the visible record name.
fn is_skipped(el: &Element) -> bool {
    matches!(el.local_name().as_str(), "script" | "style" | "template" | "noscript")
        || el.has_attribute("hidden")
        || has_class(el, "slds-assistive-text")
        || has_class(el, "assistiveText")
        || has_class(el, "entityNameTitle") // the object label ("Account") above the name
}

/// Children in the flat tree: assigned nodes for a `<slot>`, the shadow
/// root's children for a shadow host, otherwise the regular child nodes.
fn flat_children(el: &Element) -> Vec<Node> {
    if let Some(slot) = el.dyn_ref::<HtmlSlotElement>() {
        let opts = AssignedNodesOptions::new();
        opts.set_flatten(true);
        let assigned = slot.assigned_nodes_with_options(&opts);
        if assigned.length() > 0 {
            return assigned.iter().map(|n| n.unchecked_into::<Node>()).collect();
        }
    }
    let parent: Node = match el.shadow_root() {
        Some(root) => root.unchecked_into(),
        None => el.clone().unchecked_into(),
    };
    let list = parent.child_nodes();
    (0..list.length()).filter_map(|i| list.item(i)).collect()
}

/// Depth-first search of the flat tree, including `root` itself.
fn find_flat(root: &Element, pred: &dyn Fn(&Element) -> bool) -> Option<Element> {
    fn go(el: &Element, pred: &dyn Fn(&Element) -> bool, depth: u32) -> Option<Element> {
        if pred(el) {
            return Some(el.clone());
        }
        if depth >= MAX_DEPTH {
            return None;
        }
        flat_children(el)
            .into_iter()
            .filter_map(|n| n.dyn_into::<Element>().ok())
            .find_map(|child| go(&child, pred, depth + 1))
    }
    go(root, pred, 0)
}

/// Visible text of an element, read through shadow roots and slots.
fn flat_text(root: &Element) -> String {
    fn go(node: &Node, out: &mut String, depth: u32) {
        match node.node_type() {
            Node::TEXT_NODE => {
                if let Some(text) = node.text_content() {
                    out.push_str(&text);
                }
            }
            Node::ELEMENT_NODE if depth < MAX_DEPTH => {
                let el: &Element = node.unchecked_ref();
                if is_skipped(el) {
                    return;
                }
                for child in flat_children(el) {
                    go(&child, out, depth + 1);
                }
            }
            _ => {}
        }
    }
    let mut out = String::new();
    go(root.unchecked_ref(), &mut out, 0);
    normalize_ws(&out)
}
