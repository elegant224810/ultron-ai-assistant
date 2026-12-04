import Link from "next/link";

export default function TermsOfServicePage() {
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
            <Link href="/privacy" className="hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-red-300">
              Terms of Service
            </Link>
          </nav>
        </header>

        <main className="space-y-5 rounded-2xl border border-red-900/60 bg-[#12060a] p-6 text-sm leading-relaxed text-red-100/85">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Terms of Service — Ultron AI
            </h1>
            <p className="mt-1 text-xs text-ultron-muted">
              Effective Date: December 4, 2026
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-red-300">
              1. Acceptance &amp; Purpose
            </h2>
            <p className="text-ultron-muted">
              By using Ultron AI, you agree to these Terms of Service and our{" "}
              <Link href="/privacy" className="text-red-300 underline">
                Privacy Policy
              </Link>
              . Ultron AI is a personal productivity assistant integrating
              user-authorized Google APIs, Gemini reasoning, ElevenLabs TTS, and
              public market data.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-red-300">
              2. Informational Stock Disclaimer
            </h2>
            <p className="text-ultron-muted">
              Stock quotes and short analyses are strictly informational and do
              not constitute financial, investment, or legal advice.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-red-300">
              3. User Responsibility &amp; Availability
            </h2>
            <p className="text-ultron-muted">
              Only connect Google accounts and API keys that you own or are
              authorized to use, and do not store sensitive passwords or keys in
              Long-Term Memory. The app is provided &ldquo;as is&rdquo; without
              warranties of uninterrupted availability.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
