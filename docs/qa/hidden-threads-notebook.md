# Hidden Threads notebook import integrity

The browser-local notebook remains separate from public research/source-card
exports. Imports retain the existing primary reflection and every distinct
incoming alternate. Alternatives appear under each discovery (including on
its detail page) and are included in the next notebook export. Repeated
imports deduplicate identical text. Existing v1 notebooks with no alternates
remain compatible. Unknown numeric discovery IDs are retained in export
rather than discarded; they become visible when the catalog recognizes them.

Validation rejects malformed IDs, unsupported format, overlong reflection
or an oversized merged notebook rather than silently slicing it. Failed
validation does not modify the local notebook. If localStorage is unavailable
or invalid, the original stored value is not overwritten; the UI identifies
session-only changes and asks the reader to export before leaving. Note and
alternate contents are displayed as text, not markup.

Regression checks: model roundtrip, exact note preservation, collision/dedup,
legacy import, alternate-only unknown IDs, invalid input rejection, and browser
bookmark/save/read/export/import/reload including actual alternate visibility.
