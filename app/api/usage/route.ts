import { getUsageStatus } from "@/lib/usage";

// GET /api/usage → current month's Google free-tier usage status.
export async function GET() {
  return Response.json(await getUsageStatus());
}
