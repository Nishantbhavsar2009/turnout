import { Brand } from "@/components/ui";
import CreateForm from "./CreateForm";

export const metadata = { title: "Start a drive" };

export default function NewDrive() {
  return (
    <div className="narrow">
      <header className="topbar"><Brand /></header>
      <div className="stack" style={{ ["--gap" as string]: "8px", marginBottom: 24 }}>
        <h1 style={{ fontSize: "2.2rem" }}>Start a drive</h1>
        <p className="muted">You&rsquo;ll get a public sign-up link to share and a private admin link for you. No account needed.</p>
      </div>
      <CreateForm />
    </div>
  );
}
