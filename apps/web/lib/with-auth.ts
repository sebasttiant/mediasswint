import { NextResponse } from "next/server";

import { runWithAuditContext } from "@/lib/audit-context";
import { requireActiveUserFromRequest, type AuthUser } from "@/lib/auth";
import { authorizeAccess, resolveEffectiveAccess, type AccessRequirement } from "@/lib/access/policy";

export type EmptyRouteCtx = { params: Promise<Record<string, never>> };

export type AuthedHandler<Ctx = EmptyRouteCtx> = (
  request: Request,
  context: Ctx,
  deps: { user: AuthUser },
) => Promise<Response> | Response;

export type WithAuthOptions = {
  requireUser?: (request: Request) => Promise<AuthUser | null>;
};

export function withAuth<Ctx = EmptyRouteCtx>(
  handler: AuthedHandler<Ctx>,
  options: WithAuthOptions = {},
): (request: Request, context: Ctx) => Promise<Response> {
  const requireUser = options.requireUser ?? requireActiveUserFromRequest;

  return async (request, context) => {
    const user = await requireUser(request);

    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    return runWithAuditContext({ user }, () => handler(request, context, { user }));
  };
}

export function withAdminAuth<Ctx = EmptyRouteCtx>(
  handler: AuthedHandler<Ctx>,
  options: WithAuthOptions = {},
): (request: Request, context: Ctx) => Promise<Response> {
  return withAuth<Ctx>(
    async (request, context, { user }) => {
      if (user.role !== "ADMIN") {
        return NextResponse.json({ error: "forbidden" }, { status: 403 });
      }

      return handler(request, context, { user });
    },
    options,
  );
}

/**
 * Gate a route by module (reads) and, for mutating methods, by the write permission.
 * Denials return 403 JSON; the route handler only runs when access is granted.
 */
export function withAccess<Ctx = EmptyRouteCtx>(
  requirement: AccessRequirement,
  handler: AuthedHandler<Ctx>,
  options: WithAuthOptions = {},
): (request: Request, context: Ctx) => Promise<Response> {
  return withAuth<Ctx>(
    async (request, context, { user }) => {
      const access = user.access ?? resolveEffectiveAccess(user.role, null, null);
      const decision = authorizeAccess(access, requirement, request.method);
      if (!decision.allowed) {
        return NextResponse.json({ error: "forbidden" }, { status: 403 });
      }
      return handler(request, context, { user });
    },
    options,
  );
}
