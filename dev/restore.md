# Empyreum · Release recovery

Always work in an isolated checkout and temporary directories. Keep the last verified build online while preparing recovery. Deployment requires separate authorisation.

## Check an archive

Download the release ZIP and SHA256SUMS from the same trusted Actions run. Confirm the expected commit in GitHub and retain the checksums separately. Extract the ZIP to a clean directory beside SHA256SUMS after checking its digest. Use the release tool from the trusted checkout.

```sh
head -1 SHA256SUMS | sha256sum -c -
unzip "empyreum-$COMMIT.zip"
sha256sum -c SHA256SUMS
python "$CHECKOUT/dev/release.py" empyreum --verify "$(awk 'NR==2{print $1}' SHA256SUMS)"
```

The manifest lists every other file in the site. Its own digest travels outside the ZIP. Checksums detect changes. They do not establish authorship.

## Restore safely

1. Check the current approvals, rights and withdrawals against the desired version. An older release may contain material that has since been withdrawn. Never republish a historical ZIP blindly.
2. For a reader regression, restore the older reader source in an isolated worktree and rebuild with the current approved inputs, current offline worker and current withdrawal list. Preserve stable snapshot and segment IDs. If schemas are incompatible, keep the current deployment and fix forward.
3. Run the publication suite and inspect the section digests against the current policy. Review every difference. Test both builds using web/tests/recovery.py, passing the older and candidate site directories in that order. Its simulated withdrawal is confined to a temporary folder and is never a deployment source.
4. Verify old bookmarks, shared links, downloaded chapters, removal of the withdrawn trail and interruption recovery. Test the rebuilt package under /empyreum/ and confirm the current credit files. Keep the manifest and both trusted checksums with the recovery record.
5. After approval, use the protected Pages workflow. Verify the live release manifest, a known passage and the offline catalogue. Preserve the previous working deployment if verification fails before publication. A disconnected device can learn of a withdrawal only on reconnection. Standalone HTML downloads cannot be recalled.
