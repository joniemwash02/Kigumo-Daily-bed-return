import { timingSafeEqual } from "node:crypto";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { toNextJsHandler } from "better-auth/next-js";

const handlers = toNextJsHandler(auth);
const setupKey = "initial-staff-account";

function isSetupTokenValid(provided: string | null, expected: string) {
  if (!provided) return false;

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return (
    providedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(providedBuffer, expectedBuffer)
  );
}

function isUniqueConstraintError(error: unknown): error is { code: "P2002" } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export const GET = handlers.GET;

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (!url.pathname.endsWith("/sign-up/email")) {
    return handlers.POST(request);
  }

  const expectedToken = process.env.STAFF_SETUP_TOKEN;
  if (!expectedToken || !isSetupTokenValid(request.headers.get("x-staff-setup-token"), expectedToken)) {
    return Response.json({ message: "Initial account setup is unavailable." }, { status: 403 });
  }

  if (await prisma.user.count() > 0) {
    return Response.json({ message: "Initial account setup has already been completed." }, { status: 403 });
  }

  try {
    await prisma.staffSetup.create({ data: { key: setupKey } });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return Response.json({ message: "Initial account setup has already been completed." }, { status: 403 });
    }

    throw error;
  }

  try {
    const response = await handlers.POST(request);
    if (!response.ok) {
      await prisma.staffSetup.delete({ where: { key: setupKey } });
    }
    return response;
  } catch (error) {
    await prisma.staffSetup.delete({ where: { key: setupKey } });
    throw error;
  }
}

