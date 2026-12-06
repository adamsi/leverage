"use client";

/**
 * Last resort: shown when the root layout itself fails, so nothing from the app (styles,
 * language setting) can be relied on. Plain page in both languages.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="he" dir="rtl">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1.5rem", color: "#0f172a" }}>
        <h1 style={{ fontSize: "1.75rem", fontWeight: 600 }}>משהו השתבש · Something went wrong</h1>
        <p style={{ marginTop: "0.75rem", color: "#64748b" }}>הנתונים שלכם בטוחים. · Your data is safe.</p>
        {error.digest && <p style={{ marginTop: "0.5rem", fontFamily: "monospace", fontSize: "0.875rem", color: "#64748b" }} dir="ltr">{error.digest}</p>}
        <button
          type="button"
          onClick={reset}
          style={{ marginTop: "1.5rem", padding: "0.75rem 1.5rem", borderRadius: "9999px", border: 0, background: "#0f172a", color: "#fff", fontWeight: 600, cursor: "pointer" }}
        >
          נסו שוב · Try again
        </button>
      </body>
    </html>
  );
}
