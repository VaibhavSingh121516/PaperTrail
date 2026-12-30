import Link from "next/link";
import { todaysPriorities } from "../../server/orders";

export const dynamic = "force-dynamic";
export default async function PrioritiesPage() {
  const { actionable, blocked } = await todaysPriorities();
  return (
    <>
      <h1>Today’s priorities</h1>
      <p>11 January 2027</p>
      {(
        [
          ["Actionable orders", actionable],
          ["Urgent blocked orders", blocked],
        ] as const
      ).map(([title, items]) => (
        <section className="panel" key={title}>
          <h2>{title}</h2>
          {items.length ? (
            <ol className="history">
              {items.map((item) => (
                <li key={item.id}>
                  <Link className="ref" href={"/orders/" + item.id}>
                    {item.reference}
                  </Link>
                  <p>{item.explanation}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p>No qualifying orders.</p>
          )}
        </section>
      ))}
    </>
  );
}
