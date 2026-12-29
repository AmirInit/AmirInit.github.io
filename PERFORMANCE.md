# Pages delivery measurements

Measurements on 29 December 2026 compared the same public homepage on GitHub Pages, the Cloudflare custom domain and the Pages provider hostname. The main failure happened after the HTML arrived. A browser can receive HTTP 200 and never finish downloading a resource.

## Measuring a visit on your device

Append `?vitals=1` to a published page, for example [the homepage](https://amirinit.github.io/?vitals=1). If the URL already has a query, add `&vitals=1` before the fragment. Try a foreground visit on a phone, let the page settle, then tap **Next figure**, change the theme or type in a search field. Check the panel before leaving the page.

| Metric | What to watch |
| --- | --- |
| LCP | Milliseconds until the largest visible content candidate appears. The candidate can change as the page loads. |
| CLS | Unitless score for unexpected shifts. A measured zero is displayed as 0.000. |
| INP | Interaction latency in milliseconds. Use controls on the page before copying. The panel’s own controls can also contribute interactions. |

**Waiting** means a reading has yet to arrive. **N/A** indicates missing browser support. **Copy report** copies the public canonical path and current readings. If clipboard access fails, the same text appears for manual copying. Unknown paths use `/404.html`. The report omits query strings, URL fragments, entry details and visitor identifiers.

The diagnostics run locally for this visit. They store no results and send no analytics requests. Loading the opt-in page and its scripts still makes ordinary requests to the site. Close the panel with × or press Escape with focus inside it. Remove the flag and reload to run without the observers. The panel adds work and represents one visit. Use Search Console’s Core Web Vitals report for aggregated field results when enough samples exist.

The self-hosted library is the unmodified `dist/web-vitals.iife.js` from `web-vitals@6.2.3`, distributed as [web-vitals.js](assets/js/web-vitals.js) with its [Apache 2.0 license](assets/js/web-vitals-LICENSE.txt). When updating, replace both files from the same package and recheck opt-in loading, unavailable APIs and manual copying.

## Sculpture rendering on 30 December 2026

The four shapes retain 2,560 sections and 132 candidate strands per section. The renderer reuses trigonometric terms across a section and moves geometry, projection, lighting and bloom to a worker using `OffscreenCanvas`. The worker is built from the same source embedded in the page. It returns one transferable bitmap at a time. Rapid changes replace the pending view, and obsolete frames are discarded. The visible canvas stays available to the synchronous renderer if worker creation or execution fails.

Repeat the comparison with two locally served, bundled copies of the homepage. In headless Chromium at 390 × 844 with touch emulation and motion enabled, wait for two rendered frames and 400 ms. Tap the next button four times, allowing 350 ms after each new canvas draw. Repeat in three fresh contexts per version and alternate the order. The table shows medians across 12 taps per build in a shared, heavily loaded test environment.

| Timing | Original | Worker |
| --- | ---: | ---: |
| Click handling, capture through bubble | 453 ms | 0.3 ms |
| Browser Event Timing duration for click | 884 ms | 132 ms |
| Click dispatch to first replacement canvas draw | 454 ms | 310 ms |

These timings have different endpoints. A label can paint while a new sculpture is still being calculated. Canvas draw timing ends at the drawing call, before screen presentation. Host load varied substantially, so the absolute numbers are illustrative. This experiment measures a specific interaction and cannot establish field INP.

With reduced motion, the first trefoil stays on its poster until interaction. At viewport widths of 390 and 1,440 px, the four paused canvas samples matched their original PNGs byte for byte, using one arrow-key rotation to reveal the trefoil. Separate Chromium checks covered keyboard and pointer rotation, reset, pause, viewport exit, unsupported and blocked workers, rapid changes, the offline bundled page and the JavaScript-disabled poster.

## Local connection on 29 December 2026

Each curl value is the median of three fresh connections in milliseconds. DNS, TCP and TLS are individual phases. TTFB and total run from the start of the request. DNS reflects the operating system resolver, including its cache. Requests used compression and normal certificate checks.

| Origin and release | DNS | TCP | TLS | HTTP/2 TTFB | HTTP/2 total | HTTP/1.1 total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| GitHub before | 1 | 104 | 130 | 387 | 403 | 404 |
| Custom domain before | 1 | 95 | 104 | 355 | 358 | 379 |
| GitHub after | 1 | 206 | 212 | 646 | 915 | 665 |
| Custom domain after | 1 | 96 | 104 | 353 | 367 | 421 |
| Provider hostname | 1 | — | — | — | timeout | timeout |

The local resolver returned a private address for the provider hostname. Its two-second connection timeout is a local limitation. Forced HTTP/3 could not establish a connection locally. No IPv6 request succeeded locally or on the hosted runner. Browser waterfalls on the runner showed HTTP/3 working for Cloudflare assets. The local Cloudflare requests used Frankfurt (FRA). The hosted runs used several different edges, including CMH and SEA. Network conditions and runner locations changed across runs.

### Individual assets before bundling

These are separate IPv4 HTTP/2 requests in milliseconds. A page shares connections, so adding these times does not predict page load time.

| Asset | GitHub | Custom domain | Cloudflare status |
| --- | ---: | ---: | --- |
| Theme script | 477 | 353 | REVALIDATED |
| Site CSS | 533 | 367 | REVALIDATED |
| Site script | 381 | 341 | REVALIDATED |
| Sculpture script | 624 | 338 | REVALIDATED |
| Manrope | 609 | 318 | HIT |
| DM Mono | 622 | 324 | HIT |
| Controls | 369 | 346 | REVALIDATED |
| Trefoil WebP | 1,164 | 3 timeouts at 4,000 | REVALIDATED |
| CV | 724 | 370 | REVALIDATED |

The 207,910-byte WebP also stalled in three HTTP/1.1 attempts. Vivaldi showed a partially delivered high-priority image on the connection shared with CSS and scripts. Blocking the image alone left other requests pending. A separate curl test fetched the homepage and then stalled fetching even robots.txt on that connection. A fresh request for the journal returned 200. This is consistent with a transfer or connection reuse problem on that network. The measurements do not identify a particular intermediary. GitHub served both cache hits and misses. Cloudflare returned DYNAMIC for HTML, Brotli for eligible text and hits for the fonts. GitHub used gzip.

### Vivaldi lab results

Three cold visits per host used temporary, separate headless Vivaldi 8.3 profiles at 1440 × 950. Each loaded visit was followed by a repeat navigation in the same context. The timing window allowed four seconds after the HTML response for the load event, then 500 ms before a theme interaction. Timing samples come from the browser Performance APIs.

| Origin | Cold LCP before → after | Cold load before → after | Warm LCP before → after |
| --- | --- | --- | --- |
| GitHub | 1,544 → 824 ms | 1,887 → 1,042 ms | 132 → 124 ms |
| Custom domain | no paint in 3 visits → 1,088 ms | 0/3 completed → 3/3, 1,536 ms | no baseline → 116 ms in 2 completed visits |

GitHub was measured after the delivery changes. The final header-only change affects Cloudflare. One custom-domain repeat timed out at nine seconds. A separate journal click also timed out on a reused connection. On the final three cold visits both original fonts recovered from GitHub after the initial requests stalled. The last font arrived between 2.59 and 3.24 seconds. The animation and text were already visible. The early CLS and interaction samples cannot rule out later shifts or delays.

The isolated Linux Vivaldi build reported an unsupported H.264 decoder configuration on both hosts. Hosted Chrome played the video. A controlled Chromium test with intentionally stalled assets restored both fonts, the still, audio, video, subtitles and chapter position. It made no alternate requests in the healthy control.

## Independent measurements

Run [Measure live Pages sites](.github/workflows/measure-pages.yml) from Actions on main after the two deployments have propagated. It records browser requests, cold and repeat visits, paint timings and connection samples. Each cell below is the median of three visits in hosted Chrome. The transfer column uses Resource Timing, which can exclude cross-origin responses and incomplete requests.

| Host | Cold transfer before → after | Cold LCP before → after | Warm LCP before → after | Cold load before → after |
| --- | --- | --- | --- | --- |
| GitHub | 283,335 → 73,888 B | 344 → 388 ms | 280 → 264 ms | 354 → 310 ms |
| Custom domain | 284,435 → 74,671 B | 388 → 456 ms | 376 → 256 ms | 507 → 429 ms |
| Provider hostname | 283,782 → 74,094 B | 284 → 392 ms | 208 → 256 ms | 397 → 353 ms |

The [baseline](https://github.com/AmirInit/AmirInit.github.io/actions/runs/52551614909) and [bundled build](https://github.com/AmirInit/AmirInit.github.io/actions/runs/52552559316) show the custom domain's cold transfer falling to 73,781 bytes. The browser still waited for fonts on the affected network. The [fallback build](https://github.com/AmirInit/AmirInit.github.io/actions/runs/52553706574) recovered those fonts. This run overlapped deployment propagation and saw mixed versions. The [short browser cache](https://github.com/AmirInit/AmirInit.github.io/actions/runs/52554218871) reduced repeat transfer on the custom domain from 11,087 bytes in the baseline to 300 bytes. All three hosted cold LCP medians increased from the original baseline. The data support lower transfer and better local completion, with no universal speedup.

Final hosted cold CLS medians ranged from 0 to 0.0074. The single theme interaction took 80–96 ms across the three hosts. The lab records long-task time above 50 ms during the sample, with 226 ms on the custom domain compared to 212 ms initially. This includes animation work. The renderer already pauses out of view, respects reduced motion and lowers its detail after sustained slow frames. No quality reduction was applied.

These are short lab observations. Establishing [Core Web Vitals](https://web.dev/articles/vitals) requires field data at the 75th percentile by device class. A timed theme click cannot establish INP. Check Search Console for LCP, INP and CLS when sufficient data are available.
