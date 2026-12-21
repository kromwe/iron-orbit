# Experimental preview deployment

This is a historical proposal for a separate experimental preview. It is not the BUILD 0164 release procedure. Use the [current release checklist](tools/README.md#release-checklist) for production validation.

Production GitHub Pages publishes from the root of `kromwe/iron-orbit` on `main`, with no custom domain. Keep those settings in place. The recovery point is the `v2.12.0.10` tag at `e5bfbec989fa16dfca994d09e0d4567f4f101ba2`.

## Hosting and isolation

Publish reviewed snapshots of `development/player-experience` to a dedicated Pages repository on a separate HTTPS hostname, such as `preview.<owned-domain>`. A new Pages project under `kromwe.github.io` would still share the production origin. The proposed `/iron-orbit/preview/` path can serve as an optional link or redirect to the separate hostname after review.

An origin boundary isolates manual checkpoints, local storage preferences and Cache Storage even when both builds use the same key names. The preview service worker operates on the preview origin and uses relative asset URLs. Give preview cache releases a preview-specific prefix and retire only explicitly superseded preview caches. Keep game data and deployment credentials out of the Pages repository. Treat the preview as public to anyone with the link unless access controls are configured separately.

## Publish a preview

1. Create a dedicated repository such as `iron-orbit-preview`. Set its Pages source to the root of a dedicated publishing branch. Restrict writes to release maintainers.
2. Verify the owned domain in GitHub, configure the preview hostname and its DNS record following GitHub Pages guidance, and enable HTTPS on the preview repository. If a domain is unavailable, use a Pages host under a separate GitHub account whose `github.io` hostname differs from `kromwe.github.io`.
3. Copy the reviewed commit's static game files to the publishing branch in one commit. Include the HTML, CSS, JS, assets, icons, web manifest and service worker. Preserve the Pages configuration file and record the source SHA in the publishing commit. Use a distinct preview cache and dependency version for each release and run the existing release-integrity check against the exact bytes to be published.
4. On each origin independently, confirm that a manual save and music volume stay isolated across reloads. Load the preview online, wait for the service worker to finish installing, close any prior preview windows or Home Screen instances, then reopen offline. Confirm production still opens from its existing URL. Check the preview manifest launches the preview origin when installed.

## Roll back

Restore the previous approved snapshot as a new publishing commit on the preview repository. Reissue it with a fresh preview cache identifier and release digests so clients update reliably. Keep the worker's waiting lifecycle, close existing preview windows after installation, and reopen to verify both online and offline startup. Keep preview storage intact if its checkpoint schema is compatible. If a test checkpoint cannot be read by the rollback build, clear only the preview origin's data after backing up any desired checkpoints.

For an emergency shutdown, publish a preview-only retirement page and service worker that clears the named preview caches and stops serving the game. Previously installed offline copies receive the change when they reconnect and activate the new worker. Production recovery is a separate operation using the verified release tag.

- [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [GitHub Pages custom domains](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
- [Browser same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy)
