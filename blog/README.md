# Journal

The index includes technical notes published on GitHub. Local articles work without a build step.

1. Copy `blog/post-template.html` to `blog/posts/your-post-slug.html`.
2. Replace the title, description, date, introduction and article body. Set the canonical link, `og:url` and article JSON-LD URL to the post's absolute URL under `https://amirinit.github.io/blog/posts/`. Include its title, description and preview image for Open Graph and Twitter. Remove the `noindex` meta tag in the copy before publishing. Use `<html lang="fa" dir="rtl">` for Persian writing.
3. Insert a list item at the top of `.post-list` in `blog/index.html`.

   ```html
   <li><a href="posts/your-post-slug.html">
     <span><time class="category" datetime="2026-01-01">January 1, 2026</time>Post title</span>
   </a></li>
   ```

4. Add the public article URL to `sitemap.xml`. Preview the post and index with `python3 -m http.server 8000` from the repository root before committing.
