# Sequence experiment correctness (private review)

A synthetic browser fixture confirmed that backward-only previously
returned a forward match. Both-direction counting also pooled the
directions, and the previous Poisson calculation began with exp(-lambda)
and stopped the recurrence on a tiny early term, which is unsuitable for
large rates.

The revised experiment tests each requested skip and direction separately.
Each exact occurrence has one-based positions in the normalized per-verse
letter stream, explicit direction, and its own verse/source. No verse
boundary is crossed. Count every eligible window and match; show at most
100 matches in deterministic scan order, not a claimed significance
ranking. Palindromes can appear in both separate direction hypotheses.
Impossible skips are not tested. Snapshot the selected dataset, source
metadata, coverage and optional corpus hash. Cancel on scope change, index
rebuild, newer experiment, or explicit Cancel. No partial run is saved.
Saved full experiments contain every hypothesis and the screening method.

Poisson upper-tail arithmetic sums away from the mode, scaled at the
boundary; log masses use exact log-factorials for small counts and a
Stirling correction for larger counts. SciPy reference checks and
45-digit mpmath checks of disputed large-rate tails assess numerical
arithmetic only. This is not a validation of the statistical model.
Overlapping windows and natural language violate independent-letter
assumptions. The Bonferroni family is current skip/direction hypotheses
plus previously saved counts, deduplicated by experiment ID; legacy and
imported histories are unverified and unsaved experiments are missing.
Do not interpret the result as a validated statistical significance test
or evidence of intentional encoding. Old archive ELS results are preserved
but marked legacy with an instruction to rerun.

Browser fixtures at 320, 390 and 1366 CSS pixels exercise backward-only,
forward-only, both, exact positional evidence, export, cancel on scope
change, explicit cancel and restart. They use synthetic local IndexedDB
records rather than a full live index. Independent numerical comparisons
are in qa/torah_els_numerical.py; ordinary unit tests contain fixed SciPy
reference values and deterministic search cases.
