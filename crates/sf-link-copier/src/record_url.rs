//! Works out whether the current page is a Salesforce record page and,
//! if so, builds a clean, shareable URL for that record.

/// Which Salesforce user interface the record page belongs to.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Ui {
    /// Lightning Experience: `/lightning/r/<Object>/<Id>/view`
    Lightning,
    /// Salesforce Classic: `/<Id>`
    Classic,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RecordPage {
    pub ui: Ui,
    pub record_id: String,
    /// Canonical record URL, without console (`?ws=`) or other query parameters.
    pub url: String,
}

/// Parses `location.origin` + `location.pathname` into a record page, or
/// `None` when the page is not a record detail page (list views, setup,
/// related lists, home, ...).
pub fn parse(origin: &str, pathname: &str) -> Option<RecordPage> {
    let segments: Vec<&str> = pathname.split('/').filter(|s| !s.is_empty()).collect();

    match segments.as_slice() {
        ["lightning", "r", object, id, "view"] if is_api_name(object) && is_record_id(id) => {
            Some(RecordPage {
                ui: Ui::Lightning,
                record_id: (*id).to_string(),
                url: format!("{origin}/lightning/r/{object}/{id}/view"),
            })
        }
        ["lightning", "r", id, "view"] if is_record_id(id) => Some(RecordPage {
            ui: Ui::Lightning,
            record_id: (*id).to_string(),
            url: format!("{origin}/lightning/r/{id}/view"),
        }),
        [id] if is_record_id(id) => Some(RecordPage {
            ui: Ui::Classic,
            record_id: (*id).to_string(),
            url: format!("{origin}/{id}"),
        }),
        _ => None,
    }
}

/// Salesforce record IDs are 15 (case-sensitive) or 18 (case-insensitive)
/// alphanumeric characters.
fn is_record_id(s: &str) -> bool {
    matches!(s.len(), 15 | 18) && s.bytes().all(|b| b.is_ascii_alphanumeric())
}

/// Object API names: `Account`, `Custom_Object__c`, `ns__Thing__c`, ...
fn is_api_name(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
}

#[cfg(test)]
mod tests {
    use super::*;

    const ORIGIN: &str = "https://acme.lightning.force.com";

    #[test]
    fn lightning_record_with_object() {
        let page = parse(ORIGIN, "/lightning/r/Account/001Hn00001abcdeIAA/view").unwrap();
        assert_eq!(page.ui, Ui::Lightning);
        assert_eq!(page.record_id, "001Hn00001abcdeIAA");
        assert_eq!(
            page.url,
            "https://acme.lightning.force.com/lightning/r/Account/001Hn00001abcdeIAA/view"
        );
    }

    #[test]
    fn lightning_custom_object_and_trailing_slash() {
        let page = parse(ORIGIN, "/lightning/r/My_Thing__c/a01Hn00000XyZ12/view/").unwrap();
        assert_eq!(page.url, format!("{ORIGIN}/lightning/r/My_Thing__c/a01Hn00000XyZ12/view"));
    }

    #[test]
    fn lightning_record_without_object() {
        let page = parse(ORIGIN, "/lightning/r/001Hn00001abcdeIAA/view").unwrap();
        assert_eq!(page.url, format!("{ORIGIN}/lightning/r/001Hn00001abcdeIAA/view"));
    }

    #[test]
    fn classic_record() {
        let page = parse("https://acme.my.salesforce.com", "/001Hn00001abcde").unwrap();
        assert_eq!(page.ui, Ui::Classic);
        assert_eq!(page.url, "https://acme.my.salesforce.com/001Hn00001abcde");
    }

    #[test]
    fn non_record_pages_are_ignored() {
        for path in [
            "/",
            "/lightning/page/home",
            "/lightning/o/Account/list",
            "/lightning/r/Account/001Hn00001abcdeIAA/related/Contacts/view",
            "/lightning/r/Account/001Hn00001abcdeIAA/edit",
            "/lightning/r/Account/not-an-id/view",
            "/lightning/setup/SetupOneHome/home",
            "/home/home.jsp",
            "/apex/MyPage",
        ] {
            assert_eq!(parse(ORIGIN, path), None, "{path}");
        }
    }
}
