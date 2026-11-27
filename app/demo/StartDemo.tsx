"use client";

import { useActionState } from "react";
import { createDemo } from "../actions";

export default function StartDemo() {
  const [state, action, pending] = useActionState(async () => createDemo(), null);
  return (
    <form action={action} className="stack">
      <button className="btn btn-lime" style={{ justifySelf: "start" }} disabled={pending}>{pending ? "Setting up your demo…" : "Start the demo"}</button>
      {state?.error && <p className="error" role="alert">{state.error}</p>}
    </form>
  );
}
