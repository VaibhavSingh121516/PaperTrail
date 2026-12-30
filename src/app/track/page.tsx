"use client";
import { useActionState } from "react";
import { lookup } from "./actions";
export default function CustomerPage() {
  const [result, action, pending] = useActionState(lookup, null);
  return (
    <section className="panel">
      <h1>Track your order</h1>
      <form className="editor" action={action}>
        <label>
          Order reference
          <input name="reference" required maxLength={160} />
        </label>
        <label>
          Email address
          <input name="email" type="email" required maxLength={254} />
        </label>
        <button disabled={pending}>Track order</button>
      </form>
      <div role="status">
        {result &&
          ("message" in result ? (
            result.message
          ) : (
            <p>
              {result.reference} · {result.status}
            </p>
          ))}
      </div>
    </section>
  );
}
