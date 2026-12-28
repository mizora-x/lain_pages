import assert from "node:assert/strict";
import { access, readdir, readFile } from "node:fs/promises";

const LAB = ["tropical", "void", "letters", "text-delta", "daybreak", "thaw"].map(
  (name) => `lab/${name}/`,
);
for (const route of ["", "reading/", "diary/", "lab/", ...LAB]) {
  const html = await readFile(`out/${route}index.html`, "utf8");
  assert(html.includes("/_next/static/"), `${route || "/"}: missing static scripts`);
  for (const match of html.matchAll(/(?:src|href)="([^"#?]+)(?:[?#][^"]*)?"/g)) {
    const url = match[1];
    if (!url.includes("/_next/")) continue;
    assert(url.startsWith("/_next/"), `${route}: wrong asset prefix: ${url}`);
    await access(`out${url}`);
  }
  const meta = new Map(
    [...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
  // Crawlers may read only the start of the page, so nothing bulky belongs before these tags.
  const ogpAt = html.indexOf('property="og:title"');
  assert(ogpAt < 16_384, `${route || "/"}: OGP tags start at character ${ogpAt}`);
  assert.equal(meta.get("og:url"), `https://mizora.dev/${route}`, `${route || "/"}: og:url`);
  assert.equal(meta.get("twitter:card"), "summary_large_image", `${route || "/"}: twitter:card`);
  for (const name of ["og:title", "og:description", "twitter:title", "twitter:description"]) {
    assert(meta.get(name), `${route || "/"}: missing ${name}`);
  }
  for (const name of ["og:image", "twitter:image"]) {
    const image = new URL(meta.get(name) ?? "", "https://missing.invalid");
    assert.equal(image.origin, "https://mizora.dev", `${route || "/"}: ${name} must be absolute`);
    assert.equal(image.pathname, `/${route}opengraph-image.jpg`, `${route || "/"}: ${name}`);
    await access(`out${image.pathname}`);
  }
}
// Cloudflare Pages serves this file for unknown paths.
const notFound = await readFile("out/404.html", "utf8");
assert(notFound.includes("lx-missing"), "404.html: custom not-found page is missing");
assert(notFound.includes('name="robots" content="noindex"'), "404.html: must be noindex");
for (const asset of [
  "assets/wired-sky-v2.webp",
  "diary/cork.jpg",
  "music/rain.mp3",
  "assets/lab/tropical.webp",
]) {
  await access(`out/${asset}`);
}
// Next's internal build output belongs in .next/, never in the deployed out/.
for (const internal of ["server", "cache", "types", "trace", "build-manifest.json"]) {
  await assert.rejects(access(`out/${internal}`), `out/${internal} must not be deployed`);
}
assert(!(await readdir("out")).some((name) => name.endsWith(".nft.json")), "out/ has .nft.json");
console.log("Static export verified for /");
