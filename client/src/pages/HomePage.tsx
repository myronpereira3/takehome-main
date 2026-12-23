import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  API_BASE_URL,
  createShortUrl,
  deleteShortUrl,
  listShortUrls,
  type ShortUrl,
} from "../api/urls";
import { isValidUrl } from "../utils/url-validation";

type ActionFeedback = {
  kind: "success" | "error";
  message: string;
};

function LinkIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 6h18M8 6V4h8v2m2 0-1 14H7L6 6" />
      <path d="M10 11v5m4-5v5" />
    </svg>
  );
}

function HomePage() {
  const [destinationUrl, setDestinationUrl] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [utmSource, setUtmSource] = useState("");
  const [utmMedium, setUtmMedium] = useState("");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<ShortUrl | null>(null);
  const [links, setLinks] = useState<ShortUrl[]>([]);
  const [showRecentLinks, setShowRecentLinks] = useState(true);
  const [showAllLinks, setShowAllLinks] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<ActionFeedback | null>(null);
  const feedbackTimer = useRef<number | null>(null);

  const notifyAction = (feedback: ActionFeedback) => {
    setActionFeedback(feedback);
    if (feedbackTimer.current !== null) window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => setActionFeedback(null), 2600);
  };

  const loadLinks = useCallback(async () => {
    try {
      setLinks(await listShortUrls());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "The API is unreachable.");
    }
  }, []);

  useEffect(() => {
    void loadLinks();

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadLinks();
    };

    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      if (feedbackTimer.current !== null) window.clearTimeout(feedbackTimer.current);
    };
  }, [loadLinks]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setCreated(null);
    if (!isValidUrl(destinationUrl)) {
      setError("Enter a complete URL beginning with http:// or https://.");
      return;
    }
    if (customSlug && !/^[A-Za-z0-9_-]{3,64}$/.test(customSlug)) {
      setError("Use 3-64 letters, numbers, hyphens or underscores for the custom slug.");
      return;
    }
    setLoading(true);
    try {
      const utmParameters = Object.fromEntries(
        [
          ["utm_source", utmSource],
          ["utm_medium", utmMedium],
          ["utm_campaign", utmCampaign],
        ].filter(([, value]) => value),
      );
      const data = await createShortUrl({
        destinationUrl,
        customSlug: customSlug || undefined,
        expiresAt: expiresAt || undefined,
        utmParameters,
      });
      setCreated(data);
      setLinks((current) => [data, ...current.filter((item) => item.id !== data.id)]);
      setDestinationUrl("");
      setCustomSlug("");
      setExpiresAt("");
      setUtmSource("");
      setUtmMedium("");
      setUtmCampaign("");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not create the short link.");
    } finally {
      setLoading(false);
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      notifyAction({ kind: "success", message: "Short link copied to clipboard." });
    } catch {
      notifyAction({ kind: "error", message: "Could not copy the link. Check clipboard permissions and try again." });
    }
  };

  const remove = async (slug: string) => {
    try {
      await deleteShortUrl(slug);
      setLinks((current) => current.filter((item) => item.slug !== slug));
      notifyAction({ kind: "success", message: "Short link deleted." });
    } catch (deleteError) {
      notifyAction({
        kind: "error",
        message: deleteError instanceof Error ? deleteError.message : "Could not delete the link. Please try again.",
      });
    }
  };

  const visibleLinks = showAllLinks ? links : links.slice(0, 3);

  return (
    <main className="app-shell">
      <nav className="nav">
        <div className="brand"><span className="brand-mark"><LinkIcon /></span><span>Linkly</span></div>
      </nav>

      <section className="hero">
        <p className="eyebrow">URL SHORTENER</p>
        <h1>Make every link <span>worth sharing.</span></h1>
        <p className="subtitle">Create clean, memorable links in seconds.</p>
      </section>

      <section className="shortener-card">
        <form onSubmit={submit}>
          <label htmlFor="destination">Destination URL</label>
          <div className="url-row">
            <div className="input-wrap">
              <span className="input-icon"><LinkIcon /></span>
              <input
                id="destination"
                value={destinationUrl}
                onChange={(event) => setDestinationUrl(event.target.value)}
                placeholder="https://example.com/your-long-url"
                aria-describedby={error ? "form-error" : undefined}
              />
            </div>
            <button className="shorten-button" type="submit" disabled={loading}>
              {loading ? "Shortening..." : "Shorten URL"}
            </button>
          </div>

          <button
            className="advanced-toggle"
            type="button"
            aria-expanded={advanced}
            aria-controls="advanced-options"
            onClick={() => setAdvanced((value) => !value)}
          >
            <svg className="advanced-toggle-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M3 8h10" />
              {!advanced && <path d="M8 3v10" />}
            </svg>
            Customize your link <span className="optional-pill">Optional</span>
          </button>

          <div
            className={`collapse-panel${advanced ? " open" : ""}`}
            id="advanced-options"
            aria-hidden={!advanced}
          >
            <div className="collapse-panel-inner">
              <div className="advanced-grid">
                <div>
                  <label htmlFor="slug">Custom slug</label>
                  <div className="slug-input"><span>{API_BASE_URL.replace(/^https?:\/\//, "")}/</span><input id="slug" value={customSlug} onChange={(event) => setCustomSlug(event.target.value)} placeholder="campaign" /></div>
                  <p className="field-help">Choose a memorable ending instead of a random code.</p>
                </div>
                <div>
                  <label htmlFor="expires">Expiration date</label>
                  <input id="expires" type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} />
                  <p className="field-help">After this time, the short link will stop redirecting.</p>
                </div>
                <div className="utm-intro">
                  <strong>Track a campaign</strong>
                  <p>These tags are added to your destination URL so analytics tools can identify where visits came from.</p>
                </div>
                <div>
                  <label htmlFor="utmSource">UTM source</label>
                  <input id="utmSource" value={utmSource} onChange={(event) => setUtmSource(event.target.value)} placeholder="newsletter" />
                  <p className="field-help">The traffic source, such as a newsletter or website.</p>
                </div>
                <div>
                  <label htmlFor="utmMedium">UTM medium</label>
                  <input id="utmMedium" value={utmMedium} onChange={(event) => setUtmMedium(event.target.value)} placeholder="email" />
                  <p className="field-help">The channel, such as email, social, or paid ads.</p>
                </div>
                <div>
                  <label htmlFor="utmCampaign">UTM campaign</label>
                  <input id="utmCampaign" value={utmCampaign} onChange={(event) => setUtmCampaign(event.target.value)} placeholder="launch" />
                  <p className="field-help">The promotion name, such as spring-launch.</p>
                </div>
              </div>
            </div>
          </div>
          {error && <p className="form-error" id="form-error">{error}</p>}
        </form>
      </section>

      {created && (
        <section className="result-card" aria-live="polite">
          <div>
            <p className="result-label">Your short link</p>
            <a href={created.shortUrl} target="_blank" rel="noreferrer">{created.shortUrl}</a>
          </div>
          <button type="button" onClick={() => void copy(created.shortUrl)}>{copied ? "Copied!" : "Copy"}</button>
        </section>
      )}

      {actionFeedback && (
        <div className={`action-feedback ${actionFeedback.kind}`} role={actionFeedback.kind === "error" ? "alert" : "status"}>
          {actionFeedback.message}
        </div>
      )}

      {links.length > 0 && (
        <section className="links-section">
          <div className={`section-heading${showRecentLinks ? "" : " collapsed"}`}>
            <div className="section-title">
              <h2>Recent links</h2>
              <span>{links.length} total</span>
            </div>
            <button
              className="link-list-toggle"
              type="button"
              aria-label={showRecentLinks ? "Hide recent links" : "Show recent links"}
              aria-expanded={showRecentLinks}
              aria-controls="recent-link-list"
              onClick={() => setShowRecentLinks((visible) => !visible)}
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M3 8h10" />
                {!showRecentLinks && <path d="M8 3v10" />}
              </svg>
            </button>
          </div>
          <div
            className={`collapse-panel${showRecentLinks ? " open" : ""}`}
            id="recent-link-list"
            aria-hidden={!showRecentLinks}
          >
            <div className="collapse-panel-inner">
              <div className="link-list">
                {visibleLinks.map((link) => (
                  <article className="link-row" key={link.id}>
                    <div className="link-info">
                      <a href={link.shortUrl} target="_blank" rel="noreferrer">{link.shortUrl}</a>
                      <p>{link.destinationUrl}</p>
                    </div>
                    <div className="link-meta">
                      <span><strong>{link.clickCount}</strong> clicks</span>
                      {link.expiresAt && <span>Expires {new Date(link.expiresAt).toLocaleString()}</span>}
                      <button
                        className="icon-button"
                        type="button"
                        title="Copy short link"
                        aria-label="Copy short link"
                        onClick={() => void copy(link.shortUrl)}
                      >
                        <CopyIcon />
                      </button>
                      <button
                        className="icon-button delete-button"
                        type="button"
                        title="Delete short link"
                        aria-label="Delete short link"
                        onClick={() => void remove(link.slug)}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </article>
                ))}
                {links.length > 3 && (
                  <button
                    className="show-more-links"
                    type="button"
                    aria-expanded={showAllLinks}
                    onClick={() => setShowAllLinks((showingAll) => !showingAll)}
                  >
                    {showAllLinks ? "Show fewer links" : `Show ${links.length - 3} more links`}
                    <svg
                      className={showAllLinks ? "expanded" : ""}
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="m4 6 4 4 4-4" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default HomePage;
