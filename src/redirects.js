import path from "path"
import { escapeHtml } from "./html.js"

/** The page for a redirect on a site without its own redirectPage */
export const REDIRECT_PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <title>This page has moved</title>
  </head>
  <body>
    <p>This page has moved to <a href="{{ redirect.to }}">{{ redirect.to }}</a></p>
  </body>
</html>
`

/** @param {string} to */
const isExternal = (to) => /^https?:\/\//.test(to)

/**
 * @param {string} from "/old/", "/old" or "/old.html"
 * @returns {string} The file a host answers it with: "old/index.html", or "old.html"
 */
const redirectOutput = (from) => from.endsWith(".html") ? from.slice(1) : path.posix.join(from.slice(1), "index.html")

/**
 * Checks the config's redirects: where they're from and to, and that following them ends somewhere.
 * @param {Record<string, string>} redirects
 */
export function checkRedirects(redirects) {
  /** @type {Map<string, string>} What each writes -> where it's from */
  const outputs = new Map()
  for (const [from, to] of Object.entries(redirects)) {
    if (!/^\/(?!\/)[^?#\\]*$/.test(from) || from.split("/").some(part => part === "." || part === "..")) {
      throw new Error(`redirects: "${from}" has to be a path on the site, like "/old/", without a ? or #`)
    }
    if (typeof to !== "string" || !(isExternal(to) || /^\/(?!\/)/.test(to))) {
      throw new Error(`redirects: "${from}" has to go to a path on the site, like "/new/", or a full URL`)
    }
    const other = outputs.get(redirectOutput(from))
    if (other) throw new Error(`redirects: "${other}" and "${from}" are the same page`)
    outputs.set(redirectOutput(from), from)
  }

  for (const start of outputs.values()) {
    const seen = [start]
    for (let to = redirects[start]; !isExternal(to);) {
      const next = outputs.get(redirectOutput(to.replace(/[?#].*$/, "")))
      if (!next) break
      if (seen.includes(next)) throw new Error(`redirects: ${[...seen, next].join(" -> ")} goes in a circle`)
      seen.push(next)
      to = redirects[next]
    }
  }
}

/**
 * @param {import("./config.js").Site} site
 * @returns {import("./routes.js").Route[]} A page for each of the config's redirects
 */
export const redirectRoutes = (site) => Object.entries(site.redirects).map(([from, to]) => ({
  source: site.redirectPage,
  output: redirectOutput(from),
  url: from,
  props: { redirect: { from, to, delay: site.redirectDelay } },
  sources: [],
  redirect: to
}))

/**
 * @param {import("./config.js").Site} site
 * @param {string} to
 * @returns {string | null} The full URL a redirect goes to, null for a path without a domain set
 */
export const redirectUrl = (site, to) => isExternal(to) ? to : site.url && `${site.url}${to}`

/**
 * Adds what sends a visitor on, for hosts like GitHub Pages that can't answer with a 301. Search engines take a refresh
 * without a delay as one. A page with its own refresh or canonical URL keeps it.
 * @param {import("./config.js").Site} site
 * @param {string} to
 * @param {string} html
 * @returns {string}
 */
export function withRedirect(site, to, html) {
  if (!/<meta charset[^>]*>/i.test(html)) throw new Error("redirects: the page needs a <meta charset=\"utf-8\"> for the redirect to go after")
  const url = redirectUrl(site, to)
  const tags = [
    ...url && !/<link\b[^>]*\brel=["']?canonical\b/i.test(html) ? [`<link rel="canonical" href="${escapeHtml(url)}">`] : [],
    ...!/<meta\b[^>]*\bhttp-equiv=["']?refresh\b/i.test(html) ? [`<meta http-equiv="refresh" content="${site.redirectDelay}; url=${escapeHtml(to)}">`] : []
  ]
  return html.replace(/([ \t]*)<meta charset[^>]*>/i, (charset, space) => [charset, ...tags.map(tag => space + tag)].join("\n"))
}
