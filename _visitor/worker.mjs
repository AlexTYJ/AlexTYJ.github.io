import { DurableObject } from "cloudflare:workers";

// Only Cloudflare's own IP geolocation metadata is accepted. Never read client IP
// headers, query parameters or request bodies. No raw coordinates enter storage.
function cellFor(request) {
  const {latitude, longitude} = request.cf || {};
  const valid = value => typeof value === "string" && value.trim() && Number.isFinite(Number(value));
  if (!valid(latitude) || !valid(longitude)) return null;
  const lat = Number(latitude), lon = Number(longitude);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180 || (!lat && !lon)) return null;
  return [Math.round(lon), Math.round(lat)];
}

export class VisitorMap extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS visits (lon INTEGER, lat INTEGER, visits INTEGER NOT NULL, PRIMARY KEY(lon, lat))");
  }
  distribution(cell) {
    if (cell) {
      this.sql.exec("INSERT INTO visits VALUES (?, ?, 1) ON CONFLICT(lon, lat) DO UPDATE SET visits = visits + 1", ...cell);
    }
    return this.sql.exec("SELECT lon, lat, visits FROM visits ORDER BY lon, lat").toArray();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/" && request.method === "GET") {
      return Response.json({service: "Yujie Tu visitor map", endpoint: "/visits"});
    }
    if (url.pathname !== "/visits") return new Response(null, {status:404});
    const origin = request.headers.get("Origin");
    const allowed = env.SITE_ORIGIN.split(",").map(x => x.trim());
    if (origin && !allowed.includes(origin)) return new Response(null, {status:403});
    const headers = {
      "Vary":"Origin", "Cache-Control":"no-store",
      "Access-Control-Allow-Methods":"GET, POST, OPTIONS",
      "X-Content-Type-Options":"nosniff"
    };
    if (origin) headers["Access-Control-Allow-Origin"] = origin;
    if (request.method === "OPTIONS") return new Response(null, {headers, status:204});
    if (!["POST","GET"].includes(request.method)) return new Response(null, {headers, status:405});
    if (request.method === "POST" && !origin) return new Response(null, {headers, status:403});
    const count = request.method === "POST" && request.headers.get("DNT") !== "1" &&
      request.headers.get("Sec-GPC") !== "1" && !request.cf?.botManagement?.verifiedBot &&
      !/bot\b|spider|crawler|preview|lighthouse/i.test(request.headers.get("User-Agent") || "");
    const map = env.MAP.getByName("public");
    const cells = await map.distribution(count ? cellFor(request) : null);
    return Response.json({cells}, {headers});
  }
};
