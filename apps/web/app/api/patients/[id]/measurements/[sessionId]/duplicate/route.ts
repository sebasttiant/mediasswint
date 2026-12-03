import { withAccess } from "@/lib/with-auth";

import { handleDuplicateMeasurementRequest, type MeasurementSessionDeps } from "../route";

type Params = {
  params: Promise<{ id: string; sessionId: string }>;
};

export type DuplicateMeasurementSessionDeps = MeasurementSessionDeps;

export const POST = withAccess<Params>({ module: "patients", write: "measurements.write" }, async (request, ctx, { user }) =>
  handleDuplicateMeasurementRequest(request, ctx, user),
);
