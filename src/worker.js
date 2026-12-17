// VEIL site worker: serves the static site and stores waitlist sign-ups and suggestions.
import { DurableObject } from "cloudflare:workers";
import { pageFor, sitemap, SITE } from "./pages.js";

// SHA-256 of the private admin key. The key itself is not in this repository.
const ADMIN_HASH = "1afdb8295d3c275a1bdbfe8212899a4df5b98cf94ef978582c8fffe4d26e81f7";
const FIELDS = ["type", "email", "product", "size", "topic", "suggestion", "page"];

export class Inbox extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS entries(
      id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL,
      type TEXT, email TEXT, product TEXT, size TEXT, topic TEXT, suggestion TEXT, page TEXT, country TEXT)`);
  }
  add(e) {
    this.sql.exec(
      "INSERT INTO entries(at,type,email,product,size,topic,suggestion,page,country) VALUES(?,?,?,?,?,?,?,?,?)",
      new Date().toISOString(), e.type, e.email, e.product, e.size, e.topic, e.suggestion, e.page, e.country);
    return this.sql.exec("SELECT COUNT(*) AS n FROM entries").one().n;
  }
  list() {
    return this.sql.exec("SELECT * FROM entries ORDER BY id DESC").toArray();
  }
}

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))]
  .map(b => b.toString(16).padStart(2, "0")).join("");
const inbox = env => env.INBOX.get(env.INBOX.idFromName("main"));

async function readBody(req) {
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("application/json")) return await req.json();
  return Object.fromEntries(await req.formData());
}

async function submit(req, env) {
  let d;
  try { d = await readBody(req); } catch { return json({ ok: false, error: "bad_request" }, 400); }
  const e = {};
  for (const f of FIELDS) e[f] = String(d[f] ?? "").trim().slice(0, f === "suggestion" ? 4000 : 300);
  e.country = req.headers.get("cf-ipcountry") || "";
  if (d._hp) return json({ ok: true }); // honeypot: pretend success for bots
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.email);
  if (e.type === "Suggestion") {
    if (!e.suggestion) return json({ ok: false, error: "empty" }, 400);
    if (e.email && !emailOk) e.email = "";
  } else if (!emailOk) return json({ ok: false, error: "email" }, 400);
  const n = await inbox(env).add(e);
  return json({ ok: true, n });
}

async function admin(url, env) {
  if ((await sha(url.searchParams.get("key") || "")) !== ADMIN_HASH) return new Response("Not found", { status: 404 });
  const rows = await inbox(env).list();
  const cols = ["at", "type", "email", "product", "size", "topic", "suggestion", "country"];
  if (url.searchParams.get("format") === "csv") {
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [cols.join(","), ...rows.map(r => cols.map(c => q(r[c])).join(","))].join("\n");
    return new Response(csv, { headers: { "content-type": "text/csv", "content-disposition": "attachment; filename=veil-signups.csv", "cache-control": "no-store" } });
  }
  const wl = rows.filter(r => r.type !== "Suggestion");
  const count = (k) => Object.entries(wl.reduce((m, r) => (r[k] && (m[r[k]] = (m[r[k]] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const emails = new Set(wl.map(r => r.email.toLowerCase())).size;
  const list = (t, a) => `<div class="box"><h3>${t}</h3>${a.length ? a.map(([k, v]) => `<div class="r"><span>${esc(k)}</span><b>${v}</b></div>`).join("") : "<p>None yet</p>"}</div>`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>VEIL sign-ups</title>
<style>body{margin:0;background:#0a0a0b;color:#e9e7e4;font:15px/1.5 -apple-system,Helvetica,Arial,sans-serif;padding:24px max(4vw,16px)}h1{font:500 34px Georgia,serif;margin:0 0 4px}h3{margin:0 0 8px;font-weight:500}
.k{display:flex;gap:28px;flex-wrap:wrap;margin:20px 0}.k b{display:block;font:500 40px Georgia,serif}.k span{color:#a3a2a6}
.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin-bottom:24px}.box{background:#141416;padding:16px}.r{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #222}
.s{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;padding:8px;border-bottom:1px solid #26262a;vertical-align:top}th{color:#a3a2a6;font-weight:400}a{color:#e9e7e4}p{color:#a3a2a6}</style></head><body>
<h1>VEIL sign-ups</h1><p>Private page. Don't share this link. <a href="?key=${esc(url.searchParams.get("key"))}&format=csv">Download CSV</a></p>
<div class="k"><div><b>${emails}</b><span>people on the waitlist</span></div><div><b>${wl.length}</b><span>waitlist sign-ups</span></div><div><b>${rows.length - wl.length}</b><span>suggestions</span></div></div>
<div class="g">${list("Most wanted pieces", count("product"))}${list("Sizes", count("size"))}${list("Countries", count("country"))}</div>
<div class="s"><table><thead><tr>${cols.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${esc(c === "at" ? r[c].replace("T", " ").slice(0, 16) + " UTC" : r[c])}</td>`).join("")}</tr>`).join("")}</tbody></table></div></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html;charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}

const attr = v => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
async function render(req, env, page, status) {
  const shell = await env.ASSETS.fetch(new Request(new URL("/", req.url), { headers: req.headers }));
  const canonical = SITE + (page.path === "/" ? "/" : page.path);
  const img = SITE + page.image;
  const head = [
    `<meta name="description" content="${attr(page.desc)}">`,
    page.noindex ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${canonical}">`,
    `<meta property="og:site_name" content="VEIL">`,
    `<meta property="og:type" content="${page.type === "article" ? "article" : page.type === "product" ? "product" : "website"}">`,
    `<meta property="og:title" content="${attr(page.title)}">`,
    `<meta property="og:description" content="${attr(page.desc)}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:image" content="${img}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${attr(page.title)}">`,
    `<meta name="twitter:description" content="${attr(page.desc)}">`,
    `<meta name="twitter:image" content="${img}">`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`,
    ...page.ld.map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`),
  ].join("\n");
  const out = new HTMLRewriter()
    .on("title", { element(e) { e.setInnerContent(page.title); } })
    .on('meta[name="claude:search"]', { element(e) { e.remove(); } })
    .on("head", { element(e) { e.append(head, { html: true }); } })
    .on("[data-view]", { element(e) { if (e.getAttribute("data-view") === page.view) e.setAttribute("class", "on"); } })
    .transform(shell);
  return new Response(out.body, { status, headers: { "content-type": "text/html;charset=utf-8", "cache-control": "public, max-age=0, must-revalidate" } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/api/submit") {
      if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
      return submit(req, env);
    }
    if (url.pathname === "/api/health") return json({ ok: true });
    if (url.pathname === "/api/signups") return admin(url, env);
    if (url.hostname === "www.veilhomme.com") return Response.redirect(SITE + url.pathname + url.search, 301);
    if (url.pathname === "/robots.txt") return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`, { headers: { "content-type": "text/plain" } });
    if (url.pathname === "/sitemap.xml") return new Response(sitemap(), { headers: { "content-type": "application/xml" } });
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) return Response.redirect(url.origin + url.pathname.replace(/\/+$/, "") + url.search, 301);
    if (url.pathname === "/index.html") return Response.redirect(url.origin + "/", 301);
    const page = pageFor(url.pathname);
    if (page) return render(req, env, page, 200);
    const res = await env.ASSETS.fetch(req);
    if (res.status !== 404) return res;
    return render(req, env, { path: url.pathname, view: "home", title: "Page not found | VEIL",
      desc: "This page doesn't exist. Explore VEIL, luxury lingerie for men.", image: "/img/og.jpg", type: "website", ld: [], noindex: true }, 404);
  },
};
