import { redirect } from "next/navigation";

/** Entry point — the proxy bounces unauthenticated visitors to /login. */
export default function Home() {
  redirect("/overview");
}
