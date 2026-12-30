"use client";

import { useActionState } from "react";
import { saveStatus } from "./actions";

export function Editor({ id, revision }: { id: string; revision: number }) {
  const [message, action, pending] = useActionState(saveStatus, "");
  return (
    <form action={action} className="editor">
      <h2>Update status</h2>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      <label>
        New status
        <input name="status" required maxLength={120} />
      </label>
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
