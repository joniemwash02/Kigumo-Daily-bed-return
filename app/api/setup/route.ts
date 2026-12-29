import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const setupKey = "initial-staff-account";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (session) {
    return Response.json(
      { available: false },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  if (!process.env.STAFF_SETUP_TOKEN) {
    return Response.json(
      { available: false },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const [userCount, setupCount] = await Promise.all([
    prisma.user.count(),
    prisma.staffSetup.count({ where: { key: setupKey } }),
  ]);

  return Response.json(
    { available: userCount === 0 && setupCount === 0 },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
