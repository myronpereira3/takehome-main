import { describe, expect, it } from "vitest";
import { isValidUrl } from "../utils/url-validation";

describe("client URL validation", () => {
  it("accepts valid web URLs", () => {
    expect(isValidUrl("https://example.com")).toBe(true);
    expect(isValidUrl("http://localhost:3000/page")).toBe(true);
  });

  it("rejects unsupported or malformed URLs", () => {
    expect(isValidUrl("example.com")).toBe(false);
    expect(isValidUrl("ftp://example.com")).toBe(false);
  });
});
