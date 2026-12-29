# Amir Parsa Rabiei

[Portfolio](https://amirinit.github.io/) · [amirparsarabiei.ir](https://amirparsarabiei.ir/) · [Journal](https://amirinit.github.io/blog/) · [CV](https://amirinit.github.io/assets/resume.pdf)

[![Amir Parsa Rabiei and a trefoil knot drawn with blue and violet filaments](assets/img/og.png)](https://amirinit.github.io/)

The [star map](https://amirinit.github.io/#influences) pairs eight influences with questions I ask myself. Select a star or use the arrow keys to follow the figure eight. The markers and questions also work without JavaScript. A brief light traces the orbit on selection unless you prefer reduced motion.

GitHub Pages and Cloudflare Pages publish the same static HTML, CSS and JavaScript from `main`. See the [deployment guide](DEPLOYMENT.md) for the build, domain settings, verification and rollback. Projects, publications, contact details and the CV remain accessible with JavaScript disabled. Press **Ctrl K** or **⌘ K** to search the site.

## Read the work

Start with [BERTCaps](https://amirinit.github.io/research/bertcaps/), the [1,000-tab trace](https://amirinit.github.io/blog/windscribe-tab-messages/) or the [ChatArchive export guide](https://amirinit.github.io/projects/chatarchive/). The [Atom feed](https://amirinit.github.io/feed.xml) follows the journal catalog.

## The figures

The first drawing is a trefoil knot. Drag it to rotate, or focus it and use the arrow keys. **Home** restores the original angle. The buttons under the drawing switch between the knot, a toroidal wave, a figure eight and a [death spiral](https://amirinit.github.io/?figure=death-spiral).

[The renderer](assets/js/sculpture.js) sweeps filaments around a parametric curve. Two waves twist the bundle as light travels along it. A cached depth map dims the far side of each crossing. A worker renders the animated view when supported. A local canvas path handles other browsers. A full-resolution WebP supplies the still for reduced motion and browsers without JavaScript.

A separate canvas draws slowly drifting particles around each curve. The dotted grid stays still until the pointer moves nearby, then eases back into place. The lower-left button pauses both layers. The animation stops when the figure or tab is out of view.

## Interview archive

The [Shab-haye Alvand page](https://amirinit.github.io/media/alvand/) plays the 2:42 excerpt published by [Hamadan TV](https://t.me/tvhamedan/56313) on 29 November 2023, the day after broadcast. The poster comes from [Telewebion](https://static.telewebion.ir/episodeImages/fb1c6c56-f27e-4bf5-bdf9-d1d9cc9bdf4c/default). The original broadcast and poster belong to their respective rights holders.

The [transcript](https://amirinit.github.io/media/alvand/#transcript) follows the four chapters. Choose Persian, English or both. The portfolio links to the player with `#play`. Direct visits show a poster until the visitor starts playback. The video, [Persian captions](media/alvand/fa.vtt) and [English subtitles](media/alvand/en.vtt) load only on the interview page. Use a server with HTTP range support to test chapter seeking locally.

## Local development

Build with `python3 scripts/publish.py` from a clean checkout. Run `python3 -m http.server 8000 --directory dist` and open [localhost](http://localhost:8000/) to preview the release. The [deployment guide](DEPLOYMENT.md) explains how to preview the bundled site. See [performance measurements](PERFORMANCE.md) and the [content plan](CONTENT-PLAN.md) for follow-up work.

- Edit the project and paper articles in [index.html](index.html). Quick links use their headings and IDs.
- The [certificate gallery](https://amirinit.github.io/#certificates) groups documents by event. Add each preview and its related links to the same list item. The viewer uses the preview’s alt text or the related link’s `data-caption` and follows document order.
- Each [media entry](https://amirinit.github.io/#press) pairs a short English summary with the original Persian headline. Both point to the same source. Keep local reposts labeled separately from interviews and reports.
- The [journal guide](blog/README.md) covers local posts. Keep [sitemap.xml](sitemap.xml) in sync with public URLs.
- Edit [resume/resume.typ](resume/resume.typ) and preview with `typst compile resume/resume.typ assets/resume.pdf`. The existing Actions workflow rebuilds the PDF when the résumé source changes on main.
- Check dark and light themes, the narrow navigation menu, keyboard controls, direct fragment links and the CV download. The audio track should stay unloaded until playback starts.

Manrope and DM Mono are hosted locally. Their SIL Open Font Licenses are in [assets/fonts](assets/fonts).
