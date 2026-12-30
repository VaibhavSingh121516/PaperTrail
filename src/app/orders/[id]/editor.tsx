"use client";

import { useActionState, useState } from "react";
import { saveStatus } from "./actions";

export function Editor({
  id,
  revision,
  options,
}: {
  id: string;
  revision: number;
  options: string[];
}) {
  const [message, action, pending] = useActionState(saveStatus, "");
  const [target, setTarget] = useState(options[0]);
  return (
    <form action={action} className="editor">
      <h2>Update status</h2>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      <label>
        New status
        <select
          name="status"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
      {target === "On hold" && (
        <label>
          Hold reason
          <input name="reason" required maxLength={1000} />
        </label>
      )}
      <label>
        Editor key
        <input
          name="key"
          type="password"
          autoComplete="off"
          required
          maxLength={1024}
        />
      </label>
      <button disabled={pending}>{pending ? "Saving…" : "Save status"}</button>
      <p role="status">{message}</p>
    </form>
  );
}
