import Link from "next/link";
import { currentStatus } from "../domain/import-orders";
import { urgency } from "../domain/workflow";
import { dataset, querySchema, register } from "../server/orders";

export const dynamic = "force-dynamic";
export default async function Home({ searchParams }: PageProps<"/">) {
  const parsed = querySchema.safeParse(await searchParams);
  if (!parsed.success)
    return (
      <section className="panel">
        <h1>Invalid filters</h1>
        <Link href="/">Reset filters</Link>
      </section>
    );
  const { q, status, risk } = parsed.data;
  const data = await register(parsed.data);
  const pageUrl = (page: number) =>
    "/?" + new URLSearchParams({ q, status, risk, page: String(page) });
  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">Operations workspace</p>
          <h1>Order register</h1>
          <p className="sub">
            {dataset() === "demo"
              ? "Tracking temporary demo orders."
              : "Track orders and review their status history."}
          </p>
        </div>
        <div className="total">
          <strong>{String(data.total).padStart(2, "0")}</strong>
          <span>Registered orders</span>
        </div>
      </section>
      <section className="ledger">
        <div className="ledgerhead">
          <h2>Orders</h2>
          <span className="counter">
            {data.count} {data.count === 1 ? "record" : "records"}
          </span>
        </div>
        <form className="filters" action="/">
          <label>
            Search orders
            <input
              type="search"
              name="q"
              defaultValue={q}
              maxLength={160}
              placeholder="Reference or description"
            />
          </label>
          <label>
            Status
            <select name="status" defaultValue={status}>
              <option value="">All statuses</option>
              {data.statuses.map(([name]) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            SLA as of 11 Jan 2027
            <select name="risk" defaultValue={risk}>
              <option value="">All deadlines</option>
              <option>Late</option>
              <option>At risk</option>
            </select>
          </label>
          <button>Apply filters</button>
          {(q || status || risk) && <Link href="/">Clear</Link>}
        </form>
        {data.orders.length ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Description</th>
                  <th>Status</th>
                  <th>SLA</th>
                  <th>
                    <span className="sr-only">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link className="ref" href={"/orders/" + order.id}>
                        {order.reference}
                      </Link>
                    </td>
                    <td>{order.description ?? "—"}</td>
                    <td>
                      <span className="pill">
                        {currentStatus(order) ?? "Unspecified"}
                      </span>
                    </td>
                    <td>
                      {currentStatus(order) === "Delivered"
                        ? "Closed"
                        : urgency(order.slaDue)}{" "}
                      {order.slaDue}
                    </td>
                    <td>
                      <Link
                        className="arrow"
                        href={"/orders/" + order.id}
                        aria-label={"View " + order.reference}
                      >
                        ↗
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">
            {data.total
              ? "No orders match these filters."
              : "No orders have been imported yet."}
          </p>
        )}
        {data.pages > 1 && (
          <nav className="pager">
            {data.page > 1 && (
              <Link href={pageUrl(data.page - 1)}>Previous</Link>
            )}{" "}
            Page {data.page} of {data.pages}{" "}
            {data.page < data.pages && (
              <Link href={pageUrl(data.page + 1)}>Next</Link>
            )}
          </nav>
        )}
      </section>
    </>
  );
}
