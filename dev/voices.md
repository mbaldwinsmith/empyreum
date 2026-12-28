# Voices in History

The 28 December 2026 approval covers 851 reading units and the attribution notes in sources/alpha/voices.json. A unit can be a subdivision, a fragment, a parallel translation or an anonymous witness. Counts describe readings and do not measure independent works or authors. Keep traditional names, editorial credits, disputed authorship and evidence of reception distinct. The eight Aphrahat references in the Cosmos use the corrected translation and editorial credits.

## Reproducing the edition

The existing alpha build with --fetch obtains the Writings-Database archive at the manifest commit. For an offline build supply writings-<commit>.zip in the alpha source cache. Use the same historical English editions and source terms as the History collection. Each reading links to its upstream file. Check individual edition rights before expanding this set.

The parser in pipeline/empyreum/voices.py extracts article text and omits headings marked h1, superscripts and section apparatus. Ranges are ordered Unicode offsets and lengths in that extraction. Two Ephrem pages without the expected wrapper carry their approved plain text. The build verifies every reading against its approved SHA-256 before publishing. The reader checks the directory and each requested body. Full-text search downloads the combined search files on demand.

Run pipeline/verify_alpha.py after the alpha build. Its Voices test verifies all 851 revisions, paragraph files, search copies and attribution notes. Keep the earlier History and Early pins for existing links. Smoke-test History → Writings → Pseudonymous → The Mystical Theology, paragraph links, full-text search and a parallel reading at narrow and desktop widths. Check the same title via Cosmos → Writings.

A change to a reading requires review and a new approved manifest and pin. Candidate Scripture matches are outside this approval.
