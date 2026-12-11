import first from "./zanko-maps-1.js";
import second from "./zanko-maps-2.js";
import third from "./zanko-maps-3.js";
import fourth from "./zanko-maps-4.js";
import fifth from "./zanko-maps-5.js";
import sixth from "./zanko-maps-6.js";
import seventh from "./zanko-maps-7.js";
import eighth from "./zanko-maps-8.js";

let loaded;
async function readMapData() {
  const parts = await Promise.all([first, second, third, fourth, fifth, sixth, seventh, eighth].map(async data => {
    const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).json();
  }));
  return Object.assign({}, ...parts);
}

export async function countryMap(path) {
  const match = /^\/api\/zanko-map\/([a-z]{3})\.svg$/.exec(path);
  if (!match) return new Response("Map not found", { status: 404 });
  loaded ||= readMapData().catch(error => { loaded = undefined; throw error; });
  const [context, country] = (await loaded)[match[1].toUpperCase()] || [];
  if (!country) return new Response("Map not found", { status: 404 });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 480" width="720" height="480">
<rect width="720" height="480" fill="#d8e8eb"/>
<g fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round">
<path fill="#eee4d0" stroke="#a9977f" stroke-width="1.25" d="${context}"/>
<path fill="#aa3440" stroke="#5b1826" stroke-width="2.1" d="${country}"/>
</g></svg>`;
  return new Response(svg, { headers: {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "public, max-age=86400",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox"
  } });
}
