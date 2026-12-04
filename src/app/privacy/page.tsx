import Link from "next/link";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-dvh bg-[#070305] px-4 py-10 text-[#f8ecee] sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-red-950/80 pb-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-bold tracking-[0.2em] text-white"
          >
            <span className="h-3 w-3 rounded-full bg-red-500 shadow-[0_0_12px_#ef233c]" />
            <span>ULTRON AI</span>
          </Link>
          <nav className="flex gap-4 text-xs text-ultron-muted">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <Link href="/privacy" className="text-red-300">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms of Service
            </Link>
          </nav>
        </header>

        <main className="space-y-5 rounded-2xl border border-red-900/60 bg-[#12060a] p-6 text-sm leading-relaxed text-red-100/85">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Privacy Policy — Ultron AI
            </h1>
            <p className="mt-1 text-xs text-ultron-muted">
              Effective Date: December 4, 2026
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-red-300">
              1. Information Accessed
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-ultron-muted">
              <li>
                <strong className="text-red-100">Google OAuth (Optional):</strong>{" "}
                When you click Connect Google, Ultron requests{" "}
                <code>youtube.readonly</code> (channel stats and comments),{" "}
                <code>calendar.events</code> (list and create calendar events),
                and basic <code>userinfo.email</code> /{" "}
                <code>userinfo.profile</code> to display your connected account.
              </li>
              <li>
                <strong className="text-red-100">Voice &amp; Text Prompts:</strong>{" "}
                Browser speech transcription and typed prompts are processed to
                answer your requests.
              </li>
              <li>
                <strong className="text-red-100">Long-Term Memory:</strong>{" "}
                Toggleable ON/OFF in Control Deck. Sensitive secrets such as API
                keys, passwords, and card numbers are automatically blocked.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-red-300">
              2. Google API Services User Data Policy
            </h2>
            <p className="rounded-xl border-l-2 border-red-500 bg-[#1a080f] p-3.5 text-xs text-red-100">
              Ultron AI&apos;s use and transfer to any other app of information
              received from Google APIs will adhere to the{" "}
              <a
                href="https://developers.google.com/terms/api-data-user-data-policy"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-white"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-red-300">
              3. Storage &amp; Revocation
            </h2>
            <p className="text-ultron-muted">
              Google OAuth tokens are encrypted with AES-256-GCM inside an{" "}
              <code>HttpOnly</code> cookie on your browser. You can disconnect
              anytime via Control Deck or{" "}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noreferrer"
                className="text-red-300 underline"
              >
                Google Account Permissions
              </a>
              .
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
