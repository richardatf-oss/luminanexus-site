# Discovery archive backup safety (private review)

Reproduced with local synthetic browser data: importing another finding with
the same ID silently replaced the original. Malformed imported dates or
citations could also break history rendering or initialization. Nothing in
this review accessed the user's actual browser archive.

The import accepts the current v1 backup format and legacy bare entry
arrays, up to 5 MiB and 2,000 records per file. Every row is validated before
any writes. IDs, known finding types, creation dates, nested structure and
rendered fields are checked; this is structural validation, not verification
of the source or claimed discovery. The read, merge and additions are one
IndexedDB read/write transaction; only add operations, never replacement.
Exact copies (including reordered JSON keys and re-exported conflict copies)
are skipped. A differing record with a colliding original ID is retained
as a separate conflict copy. Imports carry the original ID and an explicit
unverified label. The archive's own status reports additions, duplicates,
conflicts or a failed batch. A keyboard-accessible button opens the file
picker. Historical malformed local rows remain exportable, with a separately
labeled delete action; they do not break valid records.

The prior gematria offsets, source fields and verse context remain intact
in valid records. No change to the underlying corpus or a guarantee of
archive authenticity, cross-device synchronization, complete research history
or scholarly validation. Very large archives need to be split into smaller
JSON backup files before importing. Imported ELS claims are not independently
verified and the correction family is only the saved experiment history,
not a full research trial log. No actual user archive was read or changed.

Browser regression seeds independent pages at 320, 390 and 1366 CSS px,
tests same-ID conflicts, duplicates, invalid batch rollback, unsupported
format, export/reload/reimport; at 320 also preserved malformed legacy
records, explicit deletion and keyboard file picker. Additional previous
gematria browser regression checks local saved quote/offset and query.
