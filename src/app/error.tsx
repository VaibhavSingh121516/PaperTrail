"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="panel">
      <h1>Orders unavailable</h1>
      <p>The order register could not be loaded.</p>
      <button onClick={reset}>Try again</button>
    </section>
  );
}
