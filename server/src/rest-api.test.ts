import { describe, expect, it } from "vitest";
import request from "supertest";
import { addUtmParameters, app, generateSlug, isValidHttpUrl } from "./rest-api";

describe("URL helpers", () => {
  it("accepts only HTTP and HTTPS URLs", () => {
    expect(isValidHttpUrl("https://example.com/page")).toBe(true);
    expect(isValidHttpUrl("ftp://example.com/file")).toBe(false);
    expect(isValidHttpUrl("not-a-url")).toBe(false);
  });

  it("generates an eight-character slug", () => {
    expect(generateSlug()).toMatch(/^[A-Za-z0-9_-]{8}$/);
  });

  it("adds UTM parameters without losing existing query parameters", () => {
    const result = addUtmParameters("https://example.com/products?id=42", {
      utm_source: "newsletter",
      utm_campaign: "spring",
    });
    expect(result).toContain("id=42");
    expect(result).toContain("utm_source=newsletter");
    expect(result).toContain("utm_campaign=spring");
  });
});

describe("URL creation validation", () => {
  it("rejects a non-string custom slug before accessing the database", async () => {
    const response = await request(app)
      .post("/api/urls")
      .send({ destinationUrl: "https://example.com", customSlug: 123 });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/Custom slug/);
  });

  it("rejects non-object UTM parameters before accessing the database", async () => {
    const response = await request(app)
      .post("/api/urls")
      .send({ destinationUrl: "https://example.com", utmParameters: null });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/UTM parameters/);
  });
});
