export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">Bsystem3.0</h1>
        <p className="text-zinc-400 text-lg mb-8">Content Intelligence Engine for 美业人</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800">
            <h2 className="text-xl font-semibold mb-2">SCOUT</h2>
            <p className="text-zinc-400">Scraping & Data Collection</p>
            <p className="text-sm text-zinc-500 mt-2">3 watchlist pages active</p>
          </div>

          <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800">
            <h2 className="text-xl font-semibold mb-2">IRIS</h2>
            <p className="text-zinc-400">Content Rewriting & Personas</p>
            <p className="text-sm text-zinc-500 mt-2">1 persona active: Daniel Ng</p>
          </div>

          <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800">
            <h2 className="text-xl font-semibold mb-2">MUSE</h2>
            <p className="text-zinc-400">Image Generation & Design</p>
            <p className="text-sm text-zinc-500 mt-2">5 templates loaded</p>
          </div>

          <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800">
            <h2 className="text-xl font-semibold mb-2">BOOKS</h2>
            <p className="text-zinc-400">Book Review Library</p>
            <p className="text-sm text-zinc-500 mt-2">15 books ready</p>
          </div>
        </div>

        <div className="mt-8 bg-zinc-900/50 rounded-xl p-6 border border-zinc-800/50">
          <p className="text-zinc-500 text-center text-lg">
            Sprint 1 complete. Foundation ready. 🏗️
          </p>
        </div>
      </div>
    </div>
  );
}
