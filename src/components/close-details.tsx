"use client";

/** Button at the foot of an open <details> that closes it and brings its heading back into view. */
export function CloseDetails({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        const details = e.currentTarget.closest("details");
        if (!details) return;
        details.open = false;
        details.scrollIntoView({ block: "nearest" });
      }}
      className="no-print mx-auto flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink-soft transition hover:border-brand/40 hover:text-brand"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
        <path d="M12 8.6 17.4 14 16 15.4l-4-4-4 4L6.6 14 12 8.6Z" />
      </svg>
      {label}
    </button>
  );
}
