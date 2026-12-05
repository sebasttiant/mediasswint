import { cookies } from "next/headers";
import { effectiveAccessOf } from "@/lib/access/policy";
import { redirect } from "next/navigation";

import { getSessionCookieName, requireActiveUserFromRequest } from "@/lib/auth";

import { AppShell } from "../_components/app-shell/app-shell";
import { HelpGuideView } from "./_components/help-guide-view";

export default async function HelpPage() {
  const sessionCookie = (await cookies()).get(getSessionCookieName())?.value;
  const request = new Request("http://localhost/help", {
    headers: sessionCookie
      ? { cookie: `${getSessionCookieName()}=${encodeURIComponent(sessionCookie ?? "")}` }
      : undefined,
  });
  const user = await requireActiveUserFromRequest(request);

  if (!user) {
    redirect("/login");
  }

  return (
    <AppShell
      currentPath="/help"
      headerVariant="band"
      kicker="MEDIASSWINT · Manual"
      title="Guía de uso"
      description="Cómo operar el sistema con claridad: paciente, medición, operación y caja."
      role={user.role}
      modules={effectiveAccessOf(user).modules}
      userLabel={user.fullName ? `Bienvenido, ${user.fullName}` : "Bienvenido"}
    >
      <HelpGuideView />
    </AppShell>
  );
}
