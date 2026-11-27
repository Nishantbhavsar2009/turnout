import Link from "next/link";
import { Brand } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="narrow">
      <header className="topbar"><Brand /></header>
      <div className="panel stack">
        <h2>We couldn&rsquo;t find that page</h2>
        <p className="muted">The link may be mistyped, or a demo may have expired after 24 hours.</p>
        <div className="row"><Link className="btn btn-primary" href="/">Go home</Link><Link className="btn btn-ghost" href="/demo">Start a demo</Link></div>
      </div>
    </div>
  );
}
