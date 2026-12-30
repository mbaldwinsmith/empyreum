# Emmaus review · I05–I10

The Today button and ?today route open the existing released selection at the device date. Switching calendars keeps that date. The private reader is opt-in on a disposable local copy of the site. Keep the ordinary build free of candidate readings.

## Reproduce locally

1. Use the existing WEB British catalogue. Keep the input directory outside Git. Its catholic.json, anglican.json and orthodox.json each contain arrays of [ISO date, service, observance, source URL, ordered pairs of role and original citation]. The other two files are prompts.json (four strings) and groups.json (editorially proposed arrays of related date and service keys).
2. Run `python dev/emmaus.py PRIVATE_DIR CATALOGUE_DB /tmp/emmaus.html`. This builds the standalone review. The compiler only handles this sample grammar. Check the source first if adding a new citation format. It does not infer a calendar or resolve a parish choice.
3. Run `python web/tests/emmaus.py /tmp/emmaus.html` with Playwright installed. Set CHROME to an installed browser if needed. It checks the review sample counts, cross-date comparison, visual and text navigation, and layout offline.
4. For the integrated preview, copy a built site outside the repository. Put the private HTML beside its index.html and add `<meta name="emmaus-local" content="1">` inside that copy’s head. Serve only on loopback. Open ?today and confirm that closing the dialog returns to the same map. The review opens study destinations on the public site in separate tabs. Never publish the local copy.

## Release boundary

No new appointments, feast links or devotional wording are approved here. The private compiler emits a content digest. Keep decisions separate for each source batch, the optional meditation prompts and deployment. A changed source or text requires fresh review. The dossier must record the schedule publisher, licence, revision, original references, local calendar, role and omissions. Check underlying Scripture rights independently. Private text comparison uses the repository’s pinned WEB British snapshot.

Before wider release, verify incomplete boundaries, authorised options and source rights. Expand tests to the full year, check the built PWA and actual devices, and assess live links and the integrated constellation. The current constellation expresses reading order only. Keep the original site opening on Cosmos.
