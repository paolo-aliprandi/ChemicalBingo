// After a deploy, tell Bing and the other IndexNow engines which pages exist,
// so they recrawl without waiting. The key file in public/ proves ownership.
import { readdir } from "node:fs/promises";

const site = new URL(process.argv[2]);
const key = (await readdir(new URL("../public/", import.meta.url)))
  .find((f) => /^[0-9a-f]{32}\.txt$/.test(f))
  ?.slice(0, -4);

try {
  if (!key) throw new Error("manca il file della chiave in public/");
  const sitemap = await (await fetch(new URL("/sitemap.xml", site))).text();
  const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: site.host, key, keyLocation: new URL(`/${key}.txt`, site).href, urlList }),
  });
  console.log(`IndexNow: ${response.status} per ${urlList.length} URL`);
} catch (error) {
  // Never fail a deploy over a courtesy ping.
  console.warn("IndexNow non inviato:", error.message);
}
