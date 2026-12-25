import fs from "fs"
import path from "path"
import { pathToFileURL } from "url"
import { log } from "./log.js"
import { checkRedirects } from "./redirects.js"

export const CONFIG_FILE = "mothwing.config.js"

/**
 * What a site's mothwing.config.js default exports. Paths are relative to `src` unless they say otherwise.
 * The extras (minify to activeLinks) are off until asked for: `true` turns one on as it comes, an object
 * with its own settings.
 * @typedef {object} Config
 * @property {string} [domain] "example.com", for the canonical URLs, sitemaps and CNAME. Optional: without it,
 *   the site builds fine, but <x-seo> leaves out canonical URLs and link previews
 * @property {string} [src] The source folder, relative to the config. "src"
 * @property {string} [out] The build folder, relative to the config. "dist"
 * @property {string} [pages] The pages folder. "pages"
 * @property {string} [partials] The partials folder, left out of the build. <x-html> takes a partial from anywhere in
 *   src, this is only the folder that isn't copied. "partials"
 * @property {string} [data] The data folder, its files are in every page by their name: projects.json -> {{ projects }}.
 *   Left out of the build. "data"
 * @property {string} [notFound] The 404 page, in the pages folder. Kept in the build's root, out of the sitemap. "404.html"
 * @property {Record<string, string>} [redirects] Pages that moved, old path to new, or to a full URL elsewhere:
 *   { "/old/": "/new/" }. Each gets a page that sends its visitors on, kept out of the sitemap
 * @property {string} [redirectPage] Your own page for the redirects, in the pages folder, with {{ redirect.to }},
 *   {{ redirect.from }} and {{ redirect.delay }}. Without the file they get a plain one. "redirect.html"
 * @property {number} [redirectDelay] Whole seconds a redirect's page shows before it sends its visitors on. Search
 *   engines take only 0 as moved for good. 0
 * @property {JsConfig} [js] The JS to bundle
 * @property {Record<string, string>} [sass] Sass to compile, source to output: { "scss/index.scss": "css/index.css" }.
 *   Needs sass installed
 * @property {string[]} [exclude] Folders left out of the build, on top of pages, partials and data: ["js", "scss"]
 * @property {string[]} [rerender] Folders and files the pages read with fs, whose changes render every page again in
 *   dev. They can be outside src, "../README.md", and are watched too, Sass in them builds the CSS first. What the pages
 *   import, include or use from the data folder is followed on its own
 * @property {SeoConfig} [seo] For <x-seo>
 * @property {boolean} [minify] Minify the HTML of production builds: comments and the whitespace that doesn't show are
 *   taken out, and esbuild minifies the inline scripts and styles. The tags and their attributes stay as written
 * @property {boolean | Record<string, string>} [csp] A Content-Security-Policy <meta>, after each page's <meta charset>,
 *   that allows only the site's own files, and its inline scripts and styles by their hash. An object sets directives
 *   over the defaults, and one with 'unsafe-inline' gets no hashes, as they'd turn it off:
 *   { "style-src": "'self' 'unsafe-inline'" }
 * @property {boolean | SitemapConfig} [sitemap] sitemap.xml with every page, each dated by the last git commit to its files
 * @property {boolean | RobotsConfig} [robots] robots.txt, allowing every crawler and pointing at the sitemap
 * @property {boolean} [cname] A CNAME file with the domain, for GitHub Pages
 * @property {boolean | ActiveLink} [activeLinks] aria-current="page" on links to the page they're on, "true" on links to
 *   its section
 * @property {Record<string, TagFunction>} [tags] Your own tags: { "x-name": ({ attrs }) => "<b>html</b>" }
 * @property {Transform[]} [transforms] Run on every page's HTML once its placeholders are filled
 * @property {Hook[]} [after] Run once the pages are written
 * @property {import("esbuild").BuildOptions} [esbuild] esbuild options for every bundle, over mothwing's
 */

/**
 * Each file is bundled to the same path in the build, js/index.js -> /js/index.js.
 * @typedef {object} JsConfig
 * @property {string[]} [scripts] For <x-js src="..."/>, bundled on their own
 * @property {string[]} [modules] For <x-js src="..." module/>, ES modules that share their common code in chunks
 * @property {string} [chunks] Where the shared chunks go. A chunks folder next to the first module
 */

/**
 * What <x-seo> fills its tags with when a page doesn't say.
 * @typedef {object} SeoConfig
 * @property {string} [siteName] Added to titles that fit, and the link previews' site name. The domain
 * @property {string} [locale] "en_US"
 * @property {{ src: string, width: number, height: number, alt: string } | null} [image] The link preview for pages
 *   without their own
 * @property {number} [maxTitle] Titles longer than this leave out the site name, search results cut them off. 60
 * @property {number} [maxDescription] Longer descriptions are cut at a word. 160
 */

/**
 * How sitemap.xml is split and dated.
 * @typedef {object} SitemapConfig
 * @property {string[]} [sections] Sections that get a sitemap of their own behind a sitemap index, the rest share
 *   sitemap-pages.xml. Without any, sitemap.xml has every page itself
 * @property {boolean} [dates] Date each page by the last git commit to its files. true
 */

/**
 * What robots.txt turns away.
 * @typedef {object} RobotsConfig
 * @property {string[]} [block] Crawlers turned away from the whole site, by name
 * @property {string[]} [disallow] Paths kept out of every crawler
 */

/**
 * Returns the HTML a tag turns into. A list is one line each, indented like the tag.
 * @typedef {(tag: { attrs: Record<string, string | true>, route: import("./routes.js").Route, site: Site }) => string | string[]} TagFunction
 */

/**
 * Run on every page's HTML once its placeholders are filled, returns the HTML to write.
 * @typedef {(html: string, route: import("./routes.js").Route, site: Site) => string} Transform
 */

/**
 * Run once the pages are written, `dev` is true on dev renders.
 * @typedef {(build: { site: Site, routes: import("./routes.js").Route[], dev: boolean }) => any} Hook
 */

/**
 * Decides what a link on a page is to it: "page" for the page itself, "section" for a section it's in, false for
 * neither. undefined leaves it to the default.
 * @typedef {(href: string, route: import("./routes.js").Route) => "page" | "section" | false | undefined} ActiveLink
 */

/**
 * The options resolveConfig changes, the rest of Site is Config as it was with its defaults.
 * @typedef {object} Resolved
 * @property {string | null} domain "example.com", or null if not set
 * @property {string | null} url "https://example.com", or null if no domain was set
 * @property {string} root The config's folder
 * @property {string} src The source folder, absolute
 * @property {string} out The build folder, absolute
 * @property {string} pages The pages folder, absolute
 * @property {string[]} exclude Folders left out of the build, with pages, partials and data
 * @property {Required<JsConfig>} js The JS to bundle
 * @property {Required<SeoConfig>} seo For <x-seo>
 * @property {Record<string, string> | false} csp The Content-Security-Policy's directives
 * @property {Required<SitemapConfig> | false} sitemap sitemap.xml
 * @property {Required<RobotsConfig> | false} robots robots.txt
 * @property {ActiveLink | false} activeLinks aria-current on links to the page they're on and to its section
 */

/**
 * What Config becomes after resolveConfig, and what tags, transforms and hooks get: every option filled in with its
 * default, its folders absolute, and each extra either false or its settings.
 * @typedef {Omit<Required<Config>, keyof Resolved> & Resolved} Site
 */

const OPTIONS = [
  "domain", "src", "out", "pages", "partials", "data", "notFound", "redirects", "redirectPage", "redirectDelay", "js", "sass", "exclude", "rerender", "seo", "minify", "csp",
  "sitemap", "robots", "cname", "activeLinks", "tags", "transforms", "after", "esbuild"
]

const DEFAULT_CSP = {
  "default-src": "'self'",
  "script-src": "'self'",
  "style-src": "'self'",
  "img-src": "'self' data:",
  "object-src": "'none'",
  "base-uri": "'none'",
  "form-action": "'none'"
}

/**
 * @template T
 * @param {boolean | T | undefined} value
 * @returns {Partial<T>} The settings of an extra turned on with an object, none for `true`
 */
const settings = (value) => typeof value === "object" ? value : {}

/**
 * Gives the config its types in your editor, it's returned as it is.
 * @param {Config} config
 * @returns {Config}
 */
export const defineConfig = (config) => config

/**
 * Checks a config and fills in its defaults. An unknown option throws.
 * @param {Config | null | undefined} config
 * @param {string} root The config's folder
 * @returns {Site}
 */
export function resolveConfig(config, root) {
  config = config ?? {}
  const unknown = Object.keys(config).filter(key => !OPTIONS.includes(key))
  if (unknown.length) throw new Error(`${CONFIG_FILE}: unknown option ${unknown.map(key => `"${key}"`).join(", ")}, the options are ${OPTIONS.join(", ")}`)
  // It took html-minifier-terser's options until 0.1.0, which would be on without them otherwise
  if (typeof config.minify === "object") throw new Error(`${CONFIG_FILE}: minify is true or false, mothwing minifies the HTML itself`)
  if (!config.domain && config.sitemap) throw new Error(`${CONFIG_FILE}: sitemap needs a domain to build absolute URLs. Set domain in ${CONFIG_FILE} or turn sitemap off.`)
  if (!config.domain && config.cname) throw new Error(`${CONFIG_FILE}: cname needs a domain to write the CNAME file. Set domain in ${CONFIG_FILE} or turn cname off.`)

  try {
    checkRedirects(config.redirects ?? {})
  } catch (error) {
    throw new Error(`${CONFIG_FILE}: ${/** @type {Error} */ (error).message}`)
  }

  const redirectDelay = config.redirectDelay ?? 0
  if (!Number.isInteger(redirectDelay) || redirectDelay < 0) throw new Error(`${CONFIG_FILE}: redirectDelay has to be whole seconds, 0 or more`)

  const src = path.resolve(root, config.src ?? "src")
  const pages = config.pages ?? "pages"
  const partials = config.partials ?? "partials"
  const data = config.data ?? "data"
  const modules = config.js?.modules ?? []

  return {
    domain: config.domain ?? null,
    url: config.domain ? `https://${config.domain}` : null,
    root,
    src,
    out: path.resolve(root, config.out ?? "dist"),
    pages: path.join(src, pages),
    partials,
    data,
    notFound: config.notFound ?? "404.html",
    redirects: config.redirects ?? {},
    redirectPage: config.redirectPage ?? "redirect.html",
    redirectDelay,
    js: {
      scripts: config.js?.scripts ?? [],
      modules,
      chunks: config.js?.chunks ?? (modules.length ? path.posix.join(path.posix.dirname(modules[0]), "chunks") : "chunks")
    },
    sass: config.sass ?? {},
    exclude: [...new Set([pages, partials, data, ...config.exclude ?? []])],
    // As dev compares them to what changed: "./js/data/" -> "js/data"
    rerender: (config.rerender ?? []).map(dir => path.posix.normalize(dir.replaceAll("\\", "/")).replace(/\/$/, "")),
    seo: {
      siteName: config.seo?.siteName ?? config.domain ?? "",
      locale: config.seo?.locale ?? "en_US",
      image: config.seo?.image ?? null,
      maxTitle: config.seo?.maxTitle ?? 60,
      maxDescription: config.seo?.maxDescription ?? 160
    },
    minify: config.minify ?? false,
    csp: config.csp ? { ...DEFAULT_CSP, ...settings(config.csp) } : false,
    sitemap: config.sitemap ? { sections: [], dates: true, ...settings(config.sitemap) } : false,
    robots: config.robots ? { block: [], disallow: [], ...settings(config.robots) } : false,
    cname: config.cname ?? false,
    activeLinks: config.activeLinks === true ? () => undefined : config.activeLinks || false,
    tags: config.tags ?? {},
    transforms: config.transforms ?? [],
    after: config.after ?? [],
    esbuild: config.esbuild ?? {}
  }
}

/**
 * Imports a folder's mothwing.config.js and resolves it, what the CLI does before it builds.
 * @param {string} [root] The folder with mothwing.config.js
 * @returns {Promise<Site>}
 */
export async function loadConfig(root = process.cwd()) {
  const file = path.join(root, CONFIG_FILE)
  if (!fs.existsSync(file)) {
    log("CONF", `No ${CONFIG_FILE} found, building with defaults`)
    return resolveConfig(null, path.resolve(root))
  }
  return resolveConfig((await import(pathToFileURL(file).href)).default, path.resolve(root))
}
