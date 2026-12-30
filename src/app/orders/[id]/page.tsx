import Link from "next/link";
import { notFound } from "next/navigation";
import { currentStatus } from "../../../domain/import-orders";
import { getOrder } from "../../../server/orders";
import { Editor } from "./editor";

export default async function OrderPage({ params }: PageProps<"/orders/[id]">) {
  const order = await getOrder((await params).id);
  if (!order) notFound();
  return (
    <>
      <Link href="/" className="back">
        ← Order register
      </Link>
      <section className="hero detailhero">
        <div>
          <p className="eyebrow">Order detail</p>
          <h1>{order.reference}</h1>
          <p className="sub">{order.description}</p>
        </div>
        <span className="pill">{currentStatus(order) ?? "Unspecified"}</span>
      </section>
      <div className="detailgrid">
        <section className="panel">
          <h2>Status history</h2>
          <ol className="history">
            {order.events.map((event) => (
              <li key={event.id}>
                <strong>{event.status}</strong>
                <small>
                  {event.previous ? "From " + event.previous + " · " : ""}
                  {event.createdAt
                    .toISOString()
                    .replace("T", " ")
                    .slice(0, 19)}{" "}
                  UTC
                </small>
              </li>
            ))}
          </ol>
          <p className="source">
            Source status <strong>{order.sourceStatus ?? "Unspecified"}</strong>
          </p>
        </section>
        {process.env.ORDER_EDITOR_KEY && (
          <section className="panel">
            <Editor id={order.id} revision={order.revision} />
          </section>
        )}
      </div>
    </>
  );
}
