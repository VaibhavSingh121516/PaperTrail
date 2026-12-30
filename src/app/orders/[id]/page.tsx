import Link from "next/link";
import { notFound } from "next/navigation";
import { currentStatus } from "../../../domain/import-orders";
import { getOrder } from "../../../server/orders";
import { nextStage, isHeld, serviceTargets } from "../../../domain/workflow";
import { Editor } from "./editor";

export default async function OrderPage({ params }: PageProps<"/orders/[id]">) {
  const order = await getOrder((await params).id);
  if (!order) notFound();
  const stage = currentStatus(order);
  const next = nextStage(stage);
  const options = next
    ? [next, "On hold"]
    : isHeld(stage) && nextStage(order.resumeStage)
      ? ["Resume"]
      : [];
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
          {order.service && (
            <p>
              {order.service} · {serviceTargets[order.service]} working days
            </p>
          )}
          <p>
            Received {order.receivedDate ?? "—"} · SLA due {order.slaDue ?? "—"}
          </p>
          <h2>Status history</h2>
          <ol className="history">
            {order.events.map((event) => (
              <li key={event.id}>
                <strong>{event.status}</strong>
                {event.reason && <p>{event.reason}</p>}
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
        {options.length > 0 && process.env.ORDER_EDITOR_KEY && (
          <section className="panel">
            <Editor
              key={order.revision}
              options={options}
              id={order.id}
              revision={order.revision}
            />
          </section>
        )}
      </div>
    </>
  );
}
