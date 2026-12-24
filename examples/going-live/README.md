# Going live
What a site turns on before it's published, each off until the config asks for it:

```js
// mothwing.config.js
export default defineConfig({
  domain: "example.com",
  seo: { siteName: "Moth Notes" },
  sitemap: { sections: ["notes"] },
  robots: { block: ["GPTBot"] },
  cname: true,
  redirects: { "/moths/": "/notes/" },
  csp: true,
  minify: true,
  activeLinks: true
})
```

| Option | Makes |
| --- | --- |
| `sitemap` | `sitemap.xml` with every page, each dated by the last commit to the files it's made from. `sections` gives a section a sitemap of its own, `sitemap-notes.xml`, behind a sitemap index, so Search Console shows how each is indexed |
| `robots` | `robots.txt`, allowing every crawler and pointing at the sitemap. `block` turns crawlers away by name, `disallow` keeps paths out of all of them |
| `cname` | A `CNAME` file with the domain, which a GitHub Pages deploy needs every time |
| `redirects` | A page at each old path that sends its visitors to the new one, or to a full URL elsewhere, see below |
| `csp` | A Content-Security-Policy `<meta>` on every page, allowing only the site's own files, and its inline scripts and styles by their hash. Pages need a `<meta charset>` for it to go after. An object sets directives over the defaults: `{ "style-src": "'self' 'unsafe-inline'" }`, which also allows `style="..."` attributes, as no hashes are added next to `'unsafe-inline'` |
| `minify` | Production pages without comments and the whitespace that doesn't show, the inline scripts and styles minified |
| `activeLinks` | `aria-current="page"` on links to the page they're on, `"true"` on links to its section, for the nav to style |

```html
<!-- src/partials/nav.html, on /notes/luna-moth/ -->
<a href="/">Home</a>
<a href="/notes/" aria-current="true">Notes</a>
```

`src/pages/404.html` is the page for a URL with nothing at it. It's kept in the build's root as `404.html`, where hosts like GitHub Pages look for it, and out of the sitemap. In dev, a URL with no page gets it too.

## Redirects
A page that moves takes its old links down with it. `redirects` keeps them working on hosts that only serve files, like GitHub Pages, with a page at the old path that sends visitors on and points search engines at the new one:

```js
redirects: {
  "/moths/": "/notes/",
  "/shop/": "https://shop.example.com/"
}
```

They get a plain page saying where it moved to, which most never see. To make it yours, add `src/pages/redirect.html`:

```html
<!-- src/pages/redirect.html -->
<meta charset="utf-8">
<x-seo title="Moved" description="This page has a new home"/>
...
<p>Flown off to <a href="{{ redirect.to }}">{{ redirect.to }}</a></p>
```

`{{ redirect.from }}` is the old path. The redirect itself is added after the `<meta charset>`, and happens at once. For a page people get to read first, write it yourself with the seconds to wait, `<meta http-equiv="refresh" content="3; url={{ redirect.to }}">`. Search engines take only one without a wait as moved for good.

A `?query` or `#hash` on the old link isn't passed on, as that takes a script. A redirect to nothing, in a circle, or from a page that still exists fails the build.

Dev builds leave out minifying and the sitemap's dates, so a change shows up at once.
