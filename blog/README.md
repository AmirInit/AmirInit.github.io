# Publishing a technical note

The [catalog](../content/journal.json) is the source for the [journal](https://amirinit.github.io/blog/), seven initial article routes, social metadata, structured data, Atom and the sitemap. The [HTML template](index.html) is rendered during the build.

1. Add an entry with a unique two-part path such as `blog/new-topic/`, a concise title, descriptive abstract, category, primary source and actual publication date. Keep the date when revising an article and add an optional updated date in ISO format.
2. Write the body in `content/new-topic.html`. Begin with a concrete question and an example. Use plain h2 headings to generate the table of contents. Include the evidence, what it measures and at least one limitation. Keep drafts outside the catalog.
3. Add a square diagram and a 1200×630 JPEG under `assets/img/social/` with the slug as the basename. Supply alternative text in the article for any figure carrying information beyond the heading. The [preview generator](../scripts/social.cjs) contains the original artwork and can reproduce the set with Playwright Core and Chrome.
4. Link the article from its relevant portfolio section or another article. Keep local links root-relative so they work on either origin.
5. Regenerate the repository sitemap with `python3 scripts/journal.py`. Stage the new files, then use a clean checkout to run `python3 scripts/publish.py`. The deployed sitemap is always generated during that build. Check the output through a local server with the document root set to dist.
6. Review the rendered result with JavaScript disabled, on a small screen, and with both themes. Confirm the source still supports every numerical claim. Preview the feed and verify internal references.

The legacy post template and drafts under blog/posts stay out of the release. All generated pages share the portfolio author identifier. A note about a joint research paper credits the paper’s authors separately from the note’s byline.
