# Guided source library citation checks

Before: the inline source reader displayed a requested reference heading even
if the provider returned another reference. It also joined text arrays after
dropping empty or non-string elements, which could hide missing segments.
The card search did not match unpointed שלום against the pointed card.

A public, read-only metadata check of all 14 reader references on the Sefaria
v3 endpoint confirmed exact reference names and coordinates, one text slot
per verse/segment, and reported edition/license information. Notably the
default Hebrew Mishnah Berakhot edition reports Copyright and the default
Sefer Yetzirah English edition reports unknown license. The check saved only
metadata, not text. This is a point-in-time provider observation, not
scholarly or legal verification of an edition's accuracy or license.

The shared function now returns separate provider-returned reference,
warnings and Hebrew/English edition metadata in addition to its previous
fields, preserving existing consumers. The guided reader checks the exact
returned reference, coordinates, and absence of warnings before displaying
any quotation. It checks expected flat segment counts per language,
preserves an explicitly empty slot with a missing-segment label, and
declines ambiguous shapes. The two language panels identify the reported
edition and license, with safe HTTP(S) source links. Only explicitly
recognized reusable public-domain/Creative Commons licenses are shown
inline, including noncommercial licenses for this educational resource;
unknown or copyright-only versions are linked to Sefaria instead.
No legal guarantee or full textual audit is implied, and no change to
other consumers' source display rules is made by this pass.

Card search folds Latin diacritics and Hebrew vowels/accents (NFKD), keeping
the original source spelling visible. A marks-only query is not treated
as an empty search. Search is broad text filtering, not a lexical or
historical analysis.

Chromium synthetic response exercises verify mismatched reference
refusal, edition labels, missing and partial text, unsupported license,
wrong segment count, warnings, pointed/unpointed and Latin search,
and actual source-card handoff at 320/390/1366 widths. No user records or
paid services accessed. These are fixture tests, not live deployed changes.
