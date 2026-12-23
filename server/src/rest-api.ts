import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import crypto from "crypto";
dotenv.config();

const app = express();
import { db } from "./db/knex";

app.use(cors());
app.use(express.json());

type AsyncRouteHandler = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) => Promise<unknown>;

function asyncRoute(handler: AsyncRouteHandler): express.RequestHandler {
  return (req, res, next) => {
    void handler(req, res, next).catch(next);
  };
}

type UrlRecord = {
  id: string;
  slug: string;
  destination_url: string;
  expires_at: string | null;
  utm_parameters: Record<string, string>;
  click_count: number;
  last_clicked_at: string | null;
  createdAt: string;
  updatedAt: string;
};

const cache = new Map<string, UrlRecord>();
const PUBLIC_BASE_URL =
  process.env.PUBLIC_BASE_URL?.replace(/\/$/, "") || "http://localhost:8000";

export function isValidHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:")
      && !url.username
      && !url.password;
  } catch {
    return false;
  }
}

export function generateSlug() {
  return crypto.randomBytes(6).toString("base64url").slice(0, 8);
}

export function addUtmParameters(destination: string, utm: Record<string, string>) {
  const url = new URL(destination);
  Object.entries(utm).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });
  return url.toString();
}

function publicUrl(record: UrlRecord) {
  return {
    id: record.id,
    slug: record.slug,
    shortUrl: `${PUBLIC_BASE_URL}/${record.slug}`,
    destinationUrl: record.destination_url,
    expiresAt: record.expires_at,
    utmParameters: record.utm_parameters,
    clickCount: Number(record.click_count),
    lastClickedAt: record.last_clicked_at,
    createdAt: record.createdAt,
  };
}

app.get("/", asyncRoute(async (_req, res) => {
  res.json({ hello: "world", "client-default-port": 3000 });
}));

app.post("/api/urls", asyncRoute(async (req, res) => {
  const { destinationUrl, customSlug, expiresAt, utmParameters = {} } = req.body;

  if (typeof destinationUrl !== "string" || !isValidHttpUrl(destinationUrl)) {
    return res.status(400).json({ error: "Enter a valid HTTP or HTTPS URL." });
  }
  if (customSlug !== undefined && customSlug !== "" && (
    typeof customSlug !== "string" || !/^[A-Za-z0-9_-]{3,64}$/.test(customSlug)
  )) {
    return res.status(400).json({ error: "Custom slug must be 3-64 characters: letters, numbers, _ or -." });
  }
  if (!utmParameters || typeof utmParameters !== "object" || Array.isArray(utmParameters)) {
    return res.status(400).json({ error: "UTM parameters must be an object of text values." });
  }
  if (Object.values(utmParameters).some((value) => typeof value !== "string")) {
    return res.status(400).json({ error: "UTM parameters must be text values." });
  }

  let expiresAtValue: Date | null = null;
  if (expiresAt) {
    expiresAtValue = new Date(expiresAt);
    if (Number.isNaN(expiresAtValue.getTime()) || expiresAtValue <= new Date()) {
      return res.status(400).json({ error: "Expiration must be a valid future date and time." });
    }
  }

  let slug: string | undefined = customSlug || undefined;
  if (!slug) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      slug = generateSlug();
      const existing = await db("short_urls").where({ slug }).first("id");
      if (!existing) break;
      slug = undefined;
    }
  }
  if (!slug) return res.status(500).json({ error: "Could not generate a unique slug." });

  const destinationWithUtm = addUtmParameters(destinationUrl, utmParameters);
  try {
    const [record] = await db("short_urls")
      .insert({
        slug,
        destination_url: destinationWithUtm,
        expires_at: expiresAtValue,
        utm_parameters: utmParameters,
      })
      .returning("*");
    cache.set(slug, record);
    return res.status(201).json(publicUrl(record));
  } catch (error: unknown) {
    if (
      typeof error === "object"
      && error !== null
      && "code" in error
      && error.code === "23505"
    ) {
      return res.status(409).json({ error: "That custom slug is already in use." });
    }
    throw error;
  }
}));

app.get("/api/urls", asyncRoute(async (_req, res) => {
  const records = await db("short_urls").select("*").orderBy("createdAt", "desc").limit(100);
  res.json(records.map(publicUrl));
}));

app.get("/api/urls/:slug", asyncRoute(async (req, res) => {
  const record = cache.get(req.params.slug)
    || await db("short_urls").where({ slug: req.params.slug }).first();
  if (!record) return res.status(404).json({ error: "Short link not found." });
  res.json(publicUrl(record));
}));

app.delete("/api/urls/:slug", asyncRoute(async (req, res) => {
  const deleted = await db("short_urls").where({ slug: req.params.slug }).del();
  cache.delete(req.params.slug);
  if (!deleted) return res.status(404).json({ error: "Short link not found." });
  res.status(204).send();
}));

app.get("/:slug", asyncRoute(async (req, res) => {
  let record = cache.get(req.params.slug);
  if (!record) {
    record = await db("short_urls").where({ slug: req.params.slug }).first();
    if (record) cache.set(req.params.slug, record);
  }
  if (!record) return res.status(404).send("Short link not found.");
  if (record.expires_at && new Date(record.expires_at).getTime() <= Date.now()) {
    cache.delete(req.params.slug);
    return res.status(410).send("This short link has expired.");
  }

  await db("short_urls")
    .where({ id: record.id })
    .update({
      click_count: db.raw("click_count + 1"),
      last_clicked_at: new Date().toISOString(),
    });
  record.click_count = Number(record.click_count) + 1;
  record.last_clicked_at = new Date().toISOString();
  cache.set(record.slug, record);

  res.redirect(302, record.destination_url);
}));

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "An unexpected server error occurred." });
});

const PORT = process.env.PORT || 8000;
export { app };
if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`server has started on port ${PORT}`);
  });
}
