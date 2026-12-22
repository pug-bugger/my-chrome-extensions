//! Pure string helpers (no browser APIs, so they are unit-testable natively).

/// Collapses runs of whitespace (including newlines) into single spaces.
pub fn normalize_ws(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Escapes text for safe use inside HTML content and attribute values.
pub fn escape_html(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(c),
        }
    }
    out
}

/// The two clipboard flavours written on copy:
/// - `html`: a hyperlink whose text is the record title (used by Slack, Gmail,
///   Outlook, Teams, Google Docs, Notion, Jira, Confluence, ...)
/// - `plain`: `Title - URL` for plain-text editors and terminals.
pub fn link_formats(title: &str, url: &str) -> (String, String) {
    let html = format!("<a href=\"{}\">{}</a>", escape_html(url), escape_html(title));
    let plain = format!("{title} - {url}");
    (html, plain)
}

/// Lightning sets `document.title` to `Record Name | Object | Salesforce`.
/// Returns the record name part, if the title has that shape.
pub fn name_from_document_title(doc_title: &str) -> Option<String> {
    let (first, _) = doc_title.split_once(" | ")?;
    let name = normalize_ws(first);
    (!name.is_empty()).then_some(name)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn whitespace_is_collapsed() {
        assert_eq!(normalize_ws("  Acme\n\t  Corp  "), "Acme Corp");
        assert_eq!(normalize_ws(" \n "), "");
    }

    #[test]
    fn html_is_escaped() {
        assert_eq!(escape_html(r#"A&B <x> "q" 'y'"#), "A&amp;B &lt;x&gt; &quot;q&quot; &#39;y&#39;");
    }

    #[test]
    fn link_formats_escape_title_and_url() {
        let (html, plain) = link_formats("Smith & <Sons>", "https://x.force.com/lightning/r/001/view");
        assert_eq!(
            html,
            "<a href=\"https://x.force.com/lightning/r/001/view\">Smith &amp; &lt;Sons&gt;</a>"
        );
        assert_eq!(plain, "Smith & <Sons> - https://x.force.com/lightning/r/001/view");
    }

    #[test]
    fn document_title_parsing() {
        assert_eq!(
            name_from_document_title("Acme Corp | Account | Salesforce").as_deref(),
            Some("Acme Corp")
        );
        assert_eq!(name_from_document_title("Salesforce"), None);
        assert_eq!(name_from_document_title(" | Account | Salesforce"), None);
    }
}
