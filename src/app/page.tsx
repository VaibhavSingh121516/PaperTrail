export default function Home() {
  return <main className="mx-auto min-h-screen max-w-6xl px-6 py-8 md:px-12">
    <header className="flex items-center justify-between border-b border-[#c9d3ca] pb-6">
      <span className="flex items-center gap-3 text-xl font-semibold tracking-tight">
        <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-lg bg-[#205345] text-lg text-white">P</span>
        PaperTrail
      </span>
      <span className="text-sm text-[#536660]">Globeia</span>
    </header>
    <section className="py-16">
      <h1 className="font-serif text-5xl tracking-tight sm:text-6xl">Order tracking</h1>
      <div className="mt-10 rounded-xl border border-[#c9d3ca] bg-white p-8 sm:p-12">
        <h2 className="font-serif text-2xl">Awaiting the order dataset</h2>
        <p className="mt-2 text-[#536660]">The source file is required to initialize the order register.</p>
      </div>
    </section>
  </main>;
}
