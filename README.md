<img src="https://raw.githubusercontent.com/AlexFlipnote/mothwing/master/assets/banner-slim.png" alt="mothwing, a moth written as <|>: Write HTML, ship HTML.">

**Write HTML, ship HTML.** A small static site builder for pages as light as a moth's wing, with hashed asset links and modulepreloads for code split JS. The rest is there when you ask for it: SEO tags, a Content-Security-Policy that allows only your own inline scripts and styles, sitemaps dated from git, robots.txt and minified HTML.

It was born as the build script of [ffxiv.watch](https://ffxiv.watch), and got tweaked over time until I was a little too proud of it to keep it there. So it branched out into its own thing, for any site that wants the same.

## What it isn't
mothwing isn't a framework. There are no components, and nothing runs in the browser that you didn't write. If you want those, Astro and SvelteKit are great.

I did try them, and others, before making my own. They're good at what they do, but I wanted full control of the output: every byte of HTML exactly as I wrote it, and as few dependencies as possible between my files and the finished pages. mothwing is for when you want the same.

## Built with mothwing
| Site | Source | |
| --- | --- | --- |
| [ffxiv.watch](https://ffxiv.watch) | [AlexFlipnote/ffxiv.watch](https://github.com/AlexFlipnote/ffxiv.watch) | Large: 3000+ pages from game data, code split JS, link preview images, sitemaps per section |
| [alexflipnote.dev](https://alexflipnote.dev) | [AlexFlipnote/alexflipnote.github.io](https://github.com/AlexFlipnote/alexflipnote.github.io) | Small: a handful of pages, a JSON file and some Markdown docs |

## Getting started
```sh
npm install --save-dev mothwing
npx mothwing dev     # dev server on http://localhost:8080
npx mothwing build   # production build into dist/
```

The smallest site is one file:

```
src/pages/index.html
```

The build mirrors `src/`, so `src/images/logo.png` becomes `/images/logo.png`. Add a config when you need SEO tags, sitemaps or anything else:

```js
// mothwing.config.js
export default { domain: "example.com" }
```

The rest of the folders are there when you want them:

```
mothwing.config.js
src/
  pages/           every page, the folders are the URLs: about.html -> /about/
  partials/        bits of HTML the pages share
  data/            JSON and JS the pages are filled from
  js/              bundled by esbuild
  ...              everything else is copied as it is
```

The folder names are only defaults. `pages`, `partials` and `data` can each be renamed in the config. `defineConfig` gives your editor types so every option autocompletes and a typo is underlined:

```js
import { defineConfig } from "mothwing"

export default defineConfig({
  domain: "example.com",
  js: { scripts: ["js/index.js"] },
  exclude: ["js"]
})
```

Without the import, a JSDoc comment does the same:

```js
/** @type {import("mothwing").Config} */
export default { ... }
```

An option mothwing doesn't know fails the build either way.

A page is plain HTML. mothwing builds it as-is:

```html
<!-- src/pages/index.html -->
<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Home</title></head>
  <body><h1>Hello</h1></body>
</html>
```

mothwing's tags add more when you need them: partials, hashed asset links, data placeholders, and with a domain set, SEO tags:

```html
<!-- src/pages/index.html -->
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <x-seo title="Home" description="What the site is about"/>
    <x-css src="/css/index.css"/>
  </head>
  <body>
    <x-html src="partials/nav.html"/>
    <h1>{{ site.name }}</h1>
    <x-js src="/js/index.js"/>
  </body>
</html>
```

`{{ site.name }}` comes from `src/data/site.json`, see [Data](https://mothwing.dev/examples/data/), and the tags are in [Tags](https://mothwing.dev/examples/tags/). In dev, a URL with no page gets your `404.html`.

`build` checks what it made before it's done. An `href` or `src` written as a path, like `/about/` or `../images/logo.png`, that leads to nothing in the build fails it, with the page it's on. Full URLs are left alone, as anything can serve them. A partial no page uses gets a warning, so leftovers don't pile up.

## Config
No config is needed to start. `domain` unlocks SEO tags, sitemaps and CNAME. Every option, with its default and what it does, is in the [API reference](https://mothwing.dev/api/Config/).

## Examples
The rest of what mothwing does, part by part. They're in [examples/](examples), and on [mothwing.dev](https://mothwing.dev/examples/):

- [Data](https://mothwing.dev/examples/data/): the data folder and placeholders
- [Loops](https://mothwing.dev/examples/loops/): `<x-each>` and `<x-if>`
- [Pages](https://mothwing.dev/examples/pages/): URLs, a page per item, and `.data.js`
- [Tags](https://mothwing.dev/examples/tags/): the tags mothwing builds into HTML
- [Making it yours](https://mothwing.dev/examples/making-it-yours/): your own tags, transforms and hooks
- [Going live](https://mothwing.dev/examples/going-live/): the sitemap, robots.txt, CSP, redirects and the rest of what's turned on to publish
