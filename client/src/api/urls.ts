export type ShortUrl = {
  id: string;
  slug: string;
  shortUrl: string;
  destinationUrl: string;
  expiresAt: string | null;
  utmParameters: Record<string, string>;
  clickCount: number;
  lastClickedAt: string | null;
  createdAt: string;
};

export type CreateShortUrlInput = {
  destinationUrl: string;
  customSlug?: string;
  expiresAt?: string;
  utmParameters: Record<string, string>;
};

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

async function getErrorMessage(response: Response) {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object"
      && body !== null
      && "error" in body
      && typeof body.error === "string"
    ) {
      return body.error;
    }
  } catch {
    // The response may not contain JSON.
  }
  return `Request failed (${response.status}).`;
}

export async function listShortUrls(): Promise<ShortUrl[]> {
  const response = await fetch(`${API_BASE_URL}/api/urls`);
  if (!response.ok) throw new Error(await getErrorMessage(response));
  return response.json() as Promise<ShortUrl[]>;
}

export async function createShortUrl(input: CreateShortUrlInput): Promise<ShortUrl> {
  const response = await fetch(`${API_BASE_URL}/api/urls`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(await getErrorMessage(response));
  return response.json() as Promise<ShortUrl>;
}

export async function deleteShortUrl(slug: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/urls/${encodeURIComponent(slug)}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error(await getErrorMessage(response));
}
