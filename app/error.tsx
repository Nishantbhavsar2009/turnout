"use client";

import Link from "next/link";
import { Brand } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="narrow">
      <header className="topbar"><Brand /></header>
      <div className="panel stack">
        <h2>That didn&rsquo;t go through</h2>
        <p className="muted">
          Turnout may have just been updated, or the connection dropped.
          Reload the page and try once more.
        </p>
        <div className="row">
          <button className="btn btn-primary" onClick={() => { reset(); window.location.reload(); }}>Reload</button>
          <Link className="btn btn-ghost" href="/">Go home</Link>
        </div>
      </div>
    </div>
  );
}
