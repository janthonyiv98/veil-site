// Per-page titles, descriptions and structured data, added to the HTML at the edge.
export const SITE = "https://veilhomme.com";

export const PRODUCTS = [
  { id: "seta", name: "The Seta", type: "Lace thong", price: 58, img: "/img/seta.jpg",
    desc: "The Seta: a men's lace thong with a covered, contoured pouch in dense stretch floral lace. Nylon-spandex lace, never polyester. Black, sizes XS to XL." },
  { id: "ombra", name: "The Ombra", type: "Lace brief", price: 62, img: "/img/ombra.jpg",
    desc: "The Ombra: a men's brief in dense stretch floral lace with a contoured front and full back. Nylon-spandex lace, never polyester. Black, sizes XS to XL." },
  { id: "atelier", name: "The Atelier", type: "Lace jockstrap", price: 64, img: "/img/atelier.jpg",
    desc: "The Atelier: a men's lace jockstrap with a dense stretch lace pouch and matching lace leg straps. Nylon-spandex lace, never polyester. Black, XS to XL." },
  { id: "nero", name: "The Nero", type: "Lace boxer brief", price: 72, img: "/img/nero-lace.jpg",
    desc: "The Nero: a men's boxer brief with a dense stretch floral lace front and sheer mesh side panels. Lace is nylon-spandex, never polyester. Black, XS to XL." },
  { id: "linea", name: "The Linea", type: "Satin thigh short", price: 95, img: "/img/linea.jpg",
    desc: "The Linea: a men's thigh-length short in silk-blend charmeuse with a wide dense lace hem. Black, American sizing XS to XL." },
  { id: "the-veil", name: "The Veil", type: "Lace bodysuit", price: 165, img: "/img/og.jpg",
    desc: "The Veil: a men's long-sleeve, high-neck bodysuit in dense stretch floral lace with a shorts bottom. Nylon-spandex lace, never polyester. Black, XS to XL." },
];

export const ARTICLES = [
  { slug: "mens-lingerie-size-guide", title: "How to find your size in men's lingerie", date: "2026-12-17",
    desc: "Why most men's lingerie fits badly, how to measure your waist, hip and chest in two minutes, and how VEIL's American XS to XL sizing works." },
  { slug: "why-polyester-lace-pills", title: "Why polyester lace pills, and what we use instead", date: "2026-12-17",
    desc: "What makes cheap polyester lace pill, feel scratchy and trap heat, why VEIL's lace is nylon-spandex instead, and how to make good lace last." },
];

const ORG = { "@context": "https://schema.org", "@type": "Organization", name: "VEIL", url: SITE,
  logo: SITE + "/img/logo-512.png", email: "hello@veilhomme.com",
  description: "VEIL is a luxury lingerie house for men, cut for a man's body and sized the American way." };

export function pageFor(path) {
  path = path.replace(/\/+$/, "") || "/";
  const base = { path, image: "/img/og.jpg", type: "website", view: null, ld: [] };
  if (path === "/") return { ...base, view: "home",
    title: "VEIL | Luxury lingerie for men, cut to fit",
    desc: "VEIL is a luxury lingerie house for men: dense stretch lace, cut for a man's body and sized the American way. The Lace Collection is coming soon. Join the waitlist.",
    ld: [ORG, { "@context": "https://schema.org", "@type": "WebSite", name: "VEIL", url: SITE }] };
  if (path === "/lace-collection") return { ...base, view: "collection",
    title: "The Lace Collection | Men's lace lingerie | VEIL",
    desc: "VEIL's first collection: six pieces of men's lace lingerie, from a lace thong and jockstrap to a boxer brief and bodysuit. Lace never polyester. XS to XL.",
    ld: [{ "@context": "https://schema.org", "@type": "ItemList", name: "The Lace Collection",
      itemListElement: PRODUCTS.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/products/${p.id}`, name: p.name })) }] };
  if (path === "/about") return { ...base, view: "about",
    title: "About VEIL | A lingerie house for men",
    desc: "Why VEIL exists: men's lingerie has meant costume pieces or cheap imports. VEIL is cut for a man's body, sized the American way, in lace that is never polyester." };
  if (path === "/size-guide") return { ...base, view: "size-guide",
    title: "Men's lingerie size guide | VEIL",
    desc: "VEIL size chart: American sizing XS to XL by waist in inches, with hip and chest measurements, how to measure, and how each piece fits." };
  if (path === "/journal") return { ...base, view: "journal",
    title: "Journal | VEIL", desc: "Notes from VEIL on men's lingerie: how to find your size, lace and fabric, and the craft behind each piece." };
  let m = path.match(/^\/products\/([a-z-]+)$/);
  const p = m && PRODUCTS.find(x => x.id === m[1]);
  if (p) return { ...base, view: "product", type: "product", image: p.img,
    title: `${p.name} | Men's ${p.type.toLowerCase()} | VEIL`, desc: p.desc,
    ld: [{ "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.desc,
      image: SITE + p.img, brand: { "@type": "Brand", name: "VEIL" }, color: "Black", category: "Men's lingerie",
      url: `${SITE}/products/${p.id}`,
      offers: { "@type": "Offer", price: p.price.toFixed(2), priceCurrency: "USD",
        availability: "https://schema.org/PreOrder", url: `${SITE}/products/${p.id}` } }] };
  m = path.match(/^\/journal\/([a-z-]+)$/);
  const a = m && ARTICLES.find(x => x.slug === m[1]);
  if (a) return { ...base, view: "article-" + a.slug, type: "article",
    title: `${a.title} | VEIL Journal`, desc: a.desc,
    ld: [{ "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.desc,
      datePublished: a.date, author: { "@type": "Organization", name: "VEIL" },
      publisher: { "@type": "Organization", name: "VEIL", logo: { "@type": "ImageObject", url: SITE + "/img/logo-512.png" } },
      image: SITE + "/img/og.jpg", mainEntityOfPage: SITE + path }] };
  return null;
}

export function sitemap() {
  const urls = ["/", "/lace-collection", ...PRODUCTS.map(p => "/products/" + p.id), "/about", "/size-guide", "/journal",
    ...ARTICLES.map(a => "/journal/" + a.slug)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}${u === "/" ? "/" : u}</loc></url>`).join("\n")}
</urlset>
`;
}
