export default function Home() {
  return (
    <div className="min-h-screen bg-[#f7f7f4] text-zinc-950">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <div>
            <p className="font-mono text-sm font-semibold">enVault</p>
            <p className="text-xs text-zinc-500">Versioned .env vault</p>
          </div>
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
            CLI mock MVP
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-5 py-8 lg:grid-cols-[1.25fr_0.75fr]">
        <section className="space-y-6">
          <div className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-emerald-700">Never lose your project .env again.</p>
            <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-normal text-zinc-950">
              Restore the right project environment from any machine.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
              enVault is a CLI-first backup and restore workflow for project
              environment files, with team permissions and audit logs planned for
              the Supabase-backed dashboard.
            </p>
          </div>

          <div className="rounded-lg border border-zinc-900 bg-zinc-950 p-5 font-mono text-sm text-zinc-100 shadow-sm">
            <p className="text-zinc-500">$ git clone repo</p>
            <p className="text-zinc-500">$ cd repo</p>
            <p>$ envault login</p>
            <p>$ envault project use gauntlet</p>
            <p>$ envault pull dev</p>
            <p className="text-emerald-300">Restored 24 variables into .env.</p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              ["Projects", "3 linked", "gauntlet active"],
              ["Environments", "dev, staging, prod", "custom later"],
              ["Versions", "local mock", "cloud history next"],
            ].map(([label, value, detail]) => (
              <div key={label} className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium uppercase text-zinc-500">{label}</p>
                <p className="mt-3 text-xl font-semibold">{value}</p>
                <p className="mt-1 text-sm text-zinc-500">{detail}</p>
              </div>
            ))}
          </div>
        </section>

        <aside className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
            <div>
              <h2 className="text-base font-semibold">Gauntlet / dev</h2>
              <p className="text-sm text-zinc-500">Masked by default</p>
            </div>
            <span className="rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
              v7
            </span>
          </div>

          <div className="divide-y divide-zinc-100">
            {[
              ["NEXT_PUBLIC_API_URL", "https://example.com"],
              ["FIREBASE_PROJECT_ID", "gauntlet-dev"],
              ["STRIPE_SECRET_KEY", "sk_test_••••••••••"],
              ["RESEND_API_KEY", "re_••••••••••"],
              ["TWILIO_AUTH_TOKEN", "••••••••••••••"],
            ].map(([key, value]) => (
              <div key={key} className="py-4">
                <p className="font-mono text-xs font-semibold text-zinc-700">{key}</p>
                <p className="mt-1 truncate font-mono text-sm text-zinc-500">{value}</p>
              </div>
            ))}
          </div>
        </aside>
      </main>
    </div>
  );
}
