# Portfolio deployment

Both hosts publish `AmirInit/AmirInit.github.io` from `main`. The builds run independently, so allow both to finish before comparing a release.

| Host | Publisher | Routing |
| --- | --- | --- |
| [amirinit.github.io](https://amirinit.github.io/) | [GitHub Pages workflow](.github/workflows/pages.yml) | HTTPS enforced, no custom domain or `CNAME` file |
| [amirparsarabiei.ir](https://amirparsarabiei.ir/) | Cloudflare Pages project `amirparsa-portfolio` | Proxied apex CNAME to `amirparsa-portfolio.pages.dev`, automatic TTL |
| [www.amirparsarabiei.ir](https://www.amirparsarabiei.ir/) | Same Pages project | Proxied CNAME to the same target, automatic TTL, 301 to the HTTPS apex |

## Publishing

The GitHub workflow uploads the result of `python3 scripts/publish.py` and deploys it to the `github-pages` environment. The native Cloudflare GitHub connection runs the same command at the repository root with output directory `dist`. Production builds are enabled on `main` and preview builds are disabled. The repository needs no Cloudflare credentials. Keep the GitHub App authorized for this repository.

The [publisher](scripts/publish.py) stages tracked public pages, the sitemap, robots policy, licenses, media, fonts, downloads and both public `.well-known` files. It excludes development files, the post template and internal documentation. It checks the [Pages Free limits](https://developers.cloudflare.com/pages/platform/limits/) of 25 MiB per asset and 20,000 files. Keep the original MP3 and MP4 in Git. Neither needs transcoding. Cloudflare sets `CF_PAGES=1`, which adds [the response headers](cloudflare/_headers) to its build only.

Preview the output from a fresh checkout with `python3 scripts/publish.py` and `python3 -m http.server 8000 --directory dist`. Stage new files in Git before testing. Move the previous `dist/` aside before rebuilding. The script refuses to mix stale output into a release.

The build embeds theme initialization, styles, the mark, SVG controls and the page's scripts in every indexed HTML document. Scripts that depend on the DOM run near the end of the body. Keep the originals in the repository and edit those sources. The publisher recognizes the current script and stylesheet tags. After adding or renaming a dependency, check the built markup. Keep the font declarations at the start of `site.css`, before `:root`.

The build embeds the three small SVG covers on the homepage as separate image data URLs. This lets a rapid scroll reveal the pictures without waiting for three additional requests. The larger certificate scans, interview and audio remain separate files.

The [delivery helper](assets/js/delivery.js) limits retries to public assets on the custom domain. The original host gets the first request. If font loading fails or times out after 1.2 seconds, the page tries the same files on GitHub Pages. The reduced-motion poster has a 1.8-second fallback. If audio or video playback makes no progress for 2.5 seconds after play, waiting or seeking, the player retries the original media on GitHub Pages at the selected position. A video load error also triggers one immediate retry, including when metadata fails before the page finishes parsing. A paused video stays paused. This can send an additional asset request to GitHub. All navigation stays on the visitor's host. See [measurements and limitations](PERFORMANCE.md).

The [Typst workflow](.github/workflows/typst-resume.yml) rebuilds the CV on résumé source changes. Its generated PDF commit must be eligible for Cloudflare builds. GitHub suppresses push workflows on commits from its workflow token, so the Pages workflow also checks the latest `main` after a successful Typst push run advances the branch.

## Search Console and field data

The public site builds without Google credentials. To verify the URL-prefix property for https://amirinit.github.io/ later, choose the [HTML tag method](https://support.google.com/webmasters/answer/9008080), put only its public content value in content/google-site-verification.txt and commit it. The publisher validates this value and inserts the meta tag into the homepage. Ensure it is present in the deployed source before selecting Verify. Keep the token in place for rechecks. Never commit passwords or API keys.

Submit https://amirinit.github.io/sitemap.xml for that property. Inspect live pages for BERTCaps, Windscribe and the interview. Check the selected canonical after crawling. Index coverage, search traffic and field measurements may take time to appear.

The [field report](scripts/field.py) reads aggregate [Chrome UX Report](https://developer.chrome.com/docs/crux/api) data for each origin, split by phone and desktop, when CRUX_API_KEY is available in the environment. Store the restricted key as a repository Actions secret for the manual measurement workflow. Missing records are reported as unavailable. The dashboard should keep this sample distinct from local diagnostics.

## Routing, certificates and search

Cloudflare DNS is authoritative through `adelaide.ns.cloudflare.com` and `luke.ns.cloudflare.com`. Public DNS returns edge addresses for the proxied names. Keep the imported `ns` A record separate. It is neither a delegated nameserver nor the portfolio origin. Its previous application is unknown.

Register both [custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) on the Pages project before creating the DNS records. The API requires a separate CNAME operation. The zone's `portfolio_redirect` rule sends HTTP apex requests and all www website traffic to `https://amirparsarabiei.ir` with the original path and query string. Leave `/.well-known/acme-challenge/` accessible for [certificate validation](https://developers.cloudflare.com/pages/configuration/debugging-pages/).

Universal SSL covers the apex and wildcard. TLS 1.3 is enabled. Pages manages the minimum TLS version and cipher suites for custom domains. The `portfolio_https` configuration rule scopes strict origin encryption and disabled email obfuscation to these two hosts. This preserves the contact link and copy button. No HSTS preload, blanket cache rule or bot challenge is required. GitHub controls its own headers.

On Cloudflare the HTML routes use `private, max-age=60, must-revalidate` to allow a short browser revisit. Fonts keep the existing seven-day browser lifetime. Change the font filename and both references in the stylesheet and delivery helper when replacing a font. Keep the normal [Pages cache](https://developers.cloudflare.com/pages/configuration/serving-pages/) and avoid immutable caching on unversioned assets. A new deployment replaces the embedded code along with the page. Some edges briefly served the previous release during testing. If a comparison fails, check both deployed SHAs, allow propagation and the browser lifetime to expire, then compare fresh responses before considering a URL-specific purge.

Keep internal links relative or root-relative. Canonicals, `og:url`, social media URLs, structured data and sitemap entries use the corresponding page or asset at `https://amirinit.github.io`. Both robots files permit crawling and point to that sitemap. The provider's production `pages.dev` hostname sends `X-Robots-Tag: noindex`. The [journal](blog/README.md) and [publisher](scripts/journal.py) generate the article pages, feed and sitemap from the catalog. The [validator](scripts/validate.py) checks the staged HTML, referenced files, fragment IDs, sitemap coverage and metadata before upload.

The homepage describes a `ProfilePage` whose `mainEntity` is the person identified by `https://amirinit.github.io/#person`. Use that identifier for authorship and contributions. Retain the existing Persian and Latin spellings and only add verified profiles. See [content priorities](CONTENT-PLAN.md) before publishing new pages.

## Operations and verification

Use the installed `cf` CLI with the personal profile. Before any change, inspect **variable names only** with `printenv | cut -d= -f1 | grep -E '^(CF_|CLOUDFLARE_|WRANGLER_)'`. Start with a clean command environment if authentication overrides exist. Read the expected account and zone IDs from the personal dashboard or private baseline. The following Bash checks run in a subshell and leave the default profile and shell configuration unchanged.

```bash
(
  set -euo pipefail
  read -rp 'Expected personal account ID: ' CLOUDFLARE_ACCOUNT_ID
  read -rp 'Expected zone ID: ' zone
  export CLOUDFLARE_ACCOUNT_ID
  cf --profile personal zones get --zone "$zone" |
    jq -e --arg a "$CLOUDFLARE_ACCOUNT_ID" --arg z "$zone" '
      .id == $z and .account.id == $a and .name == "amirparsarabiei.ir"
      and .status == "active" and .plan.name == "Free Website" and .paused == false'
  cf --profile personal pages get amirparsa-portfolio |
    jq '{name, subdomain, production_branch, commit: .canonical_deployment.deployment_trigger.metadata.commit_hash}'
  cf --profile personal pages domains list --project-name amirparsa-portfolio |
    jq 'map({name, status})'
  cf --profile personal dns records list --zone "$zone" |
    jq 'map(select(.type == "CNAME") | {name, content, proxied})'
)
```

Compare both deployment SHAs with `git rev-parse origin/main` after fetching. After publication, check [Verify live Pages sites](.github/workflows/verify-pages.yml) in Actions on `main`, or use `gh workflow run verify-pages.yml --ref main`. This read-only check uses public DNS, OpenSSL, curl and Chrome with Playwright. It verifies redirects, compares published bytes against a fresh build, checks media ranges, and exercises the desktop and mobile sites. It also logs project image readiness and time to the first playing event. One isolated Chrome page simulates an MP4 failure to check caption access and chapter playback from the second host. Test external journal destinations separately when they change.

### Migration check on 29 December 2026

The push of `d4273d6` triggered both providers. The [live verification run](https://github.com/AmirInit/AmirInit.github.io/actions/runs/52547950762) matched all 52 files on each host and passed desktop and mobile checks. The local resolver cached the pre-migration negative answer, and some large downloads stalled on that network even with the public edge address. The independent Ubuntu runner resolved both names and downloaded the complete files. If that difference recurs, compare authoritative DNS answers and rerun the hosted check before changing records.

## Rollback

The last release before the performance work was `4373a18`. To undo just the browser cache change, revert `5bd8c33`. To undo the delivery changes in full, revert `5bd8c33`, `e38b4ae` and `e324307` in that order. The last of these includes the profile metadata and its checks. For a performance-only rollback retain those metadata changes and remove the test requiring the animated view to skip the WebP. The measurement workflow is manual and can stay installed.

- **Content** — Revert the affected commit on `main` and push. Check the two production SHAs and repeat the live tests. For an urgent Cloudflare-only recovery, select the last good production deployment in Pages and roll back. Follow with the Git revert to keep subsequent builds consistent.
- **GitHub hosting** — The pre-migration release was `5bd700c3097494bca435bd82e97a6e05384e1f05`. To restore branch publishing, retire the custom Pages workflow and restore the previous files in a reviewed commit. In Settings → Pages select **Deploy from a branch**, `main`, `/ (root)`, keep HTTPS enforced and leave the custom domain empty. Keep `.nojekyll`. Verify the original site before decommissioning anything else.
- **Cloudflare** — For a complete teardown, remove only the two CNAMEs above after confirming they still point to this project. Detach the two custom domains. Remove only the `portfolio_redirect` and `portfolio_https` rules, preserving any later entries. The baseline had neither rule, no Pages project for this site and no apex or www address. Keep the imported record, nameservers, Universal SSL and other integrations intact. Retain the project for recovery until deletion is explicitly intended.
