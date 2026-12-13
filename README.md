# Amir Parsa Rabiei

[Portfolio](https://amirinit.github.io/) · [Journal](https://amirinit.github.io/blog/) · [CV](https://amirinit.github.io/assets/resume.pdf)

[![Amir Parsa Rabiei and a trefoil knot drawn with blue and violet filaments](assets/img/og.png)](https://amirinit.github.io/)

The [About section](https://amirinit.github.io/#about) pairs five influences with five questions. The star map is symbolic. You can use the arrow keys to select a star, even with JavaScript off.

The portfolio runs on GitHub Pages as static HTML, CSS and JavaScript. Projects, publications, contact details and the CV remain accessible with JavaScript disabled. Press **Ctrl K** or **⌘ K** to search the site.

## The figures

The first drawing is a trefoil knot. Drag it to rotate, or focus it and use the arrow keys. **Home** restores the original angle. The buttons under the drawing switch between the knot, a toroidal wave and a figure eight.

[The renderer](assets/js/sculpture.js) sweeps filaments around a parametric curve. A coarse depth map dims the far side of each crossing. A local WebP supplies the first frame, so the browser only builds the point cloud after interaction. Dragging uses a smaller buffer and releasing the pointer restores full detail.

A separate canvas animates the dotted grid and particles around each curve. Move the pointer near a figure to nudge the dots aside. The lower-left button pauses or resumes the animation. It starts paused if you prefer reduced motion and stops drawing while the figure or tab is out of view.

## Local development

Run `python3 -m http.server 8000` from the repository root and open [localhost](http://localhost:8000/). The site needs no package installation or build step.

- Edit the project and paper articles in [index.html](index.html). Quick links use their headings and IDs.
- Each [media entry](https://amirinit.github.io/#press) pairs a short English summary with the original Persian headline. Both point to the same source. Keep local reposts labeled separately from interviews and reports.
- The [journal guide](blog/README.md) covers local posts. Keep [sitemap.xml](sitemap.xml) in sync with public URLs.
- Edit [resume/resume.typ](resume/resume.typ) and preview with `typst compile resume/resume.typ assets/resume.pdf`. The existing Actions workflow rebuilds the PDF when the résumé source changes on main.
- Check dark and light themes, the narrow navigation menu, keyboard controls, direct fragment links and the CV download. The audio track should stay unloaded until playback starts.

Manrope and DM Mono are hosted locally. Their SIL Open Font Licenses are in [assets/fonts](assets/fonts).
