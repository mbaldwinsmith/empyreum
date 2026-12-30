# Emmaus review · I05–I10

The Today button and ?today route open the existing released selection at the device date. Switching calendars keeps that date. The private reader is opt-in on a disposable local copy of the site. Keep the ordinary build free of candidate readings.

## Reproduce locally

1. Use the existing WEB British catalogue. Keep the input directory outside Git. Its catholic.json, anglican.json and orthodox.json each contain arrays of [ISO date, service, observance, source URL, ordered pairs of role and original citation]. The other two files are prompts.json (four strings) and groups.json (editorially proposed arrays of related date and service keys).
2. Run `python dev/emmaus.py PRIVATE_DIR CATALOGUE_DB /tmp/emmaus.html`. This builds the standalone review. The compiler only handles this sample grammar. Check the source first if adding a new citation format. It does not infer a calendar or resolve a parish choice.
3. Run `python web/tests/emmaus.py /tmp/emmaus.html` with Playwright installed. Set CHROME to an installed browser if needed. It checks the review sample counts, cross-date comparison, visual and text navigation, and layout offline.
4. For the integrated preview, copy a built site outside the repository. Put the private HTML beside its index.html and add `<meta name="emmaus-local" content="1">` inside that copy’s head. Serve only on loopback. Open ?today and confirm that closing the dialog returns to the same map. The review opens study destinations on the public site in separate tabs. Never publish the local copy.

## Release boundary

On 30 December 2026 the owner approved A (the original 60 service selections and two feast groups) and B (four optional Lectio Divina prompts). The compiler checks the original payload digest separately. This approval excludes new annual material, redistribution rights and deployment. The private compiler emits a content digest. Keep decisions separate for each source batch, the optional meditation prompts and deployment. A changed source or text requires fresh review. The dossier must record the schedule publisher, licence, revision, original references, local calendar, role and omissions. Check underlying Scripture rights independently. Private text comparison uses the repository’s pinned WEB British snapshot.

## Annual research pass

The 2027 audit checks every date for each service. Dates with at least one reference include 365 OCA, 304 for each Common Worship office and 254 for England. Lists may cover just one Gospel. The output .gaps.json records missing dates. Oremus entries are secondary evidence. A missing source is never treated as a day without Scripture. Morning and Evening Prayer remain independent. The additional six feast comparisons are provisional.

Run `python dev/emmaus-offline.py LOCAL_SITE_COPY` on the loopback-only preview from step 4. The local worker covers the reader, opening map, assets and verse indexes. External sources, live History and arbitrary chapter downloads are not part of its offline promise. Use a clean browser context and a dedicated origin. Navigate online once, wait for service worker control, disable networking, reload ?today and open the OCA selection on 6 January. The three section openings should be marked on Scripture Galaxy. Select each and return to Today. Keep candidate artefacts outside the public build.

TypeScript and the Vite preview check passed. Chromium at 320, 393 and 1440 CSS pixels exercised the private reader. The integrated local test used a WEB British index built from the pinned catalogue, not the production corpus. Calendar coverage, edition boundaries, schedule reuse, live witnesses, production cache management and physical accessibility testing remain release checks.
