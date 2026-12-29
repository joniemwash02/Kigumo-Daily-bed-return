import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { CountPeriod, MovementType, Ward } from "@/app/generated/prisma/enums";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEnumValue<T extends Record<string, string>>(
  values: T,
  value: unknown,
): value is T[keyof T] {
  return typeof value === "string" && Object.values(values).includes(value);
}

function getKenyaDate() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function readOptionalText(value: unknown, maxLength: number): string | null | undefined {
  if (value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || value.trim().length > maxLength) {
    return undefined;
  }

  return value.trim() || null;
}

function readRecords(value: unknown) {
  if (!isRecord(value)) return null;

  const previousDayFigures = value.previousDayFigures;
  const officeAdmissions = value.officeAdmissions;
  const paroleAbsconded = value.paroleAbsconded;
  const dischargesToParole = value.dischargesToParole;
  const totalRemaining = value.totalRemaining;
  const nursingOfficer = readOptionalText(value.nursingOfficer, 160);
  const recordsOfficer = readOptionalText(value.recordsOfficer, 160);

  if (
    !isNonNegativeInteger(previousDayFigures) ||
    !isNonNegativeInteger(officeAdmissions) ||
    !isNonNegativeInteger(paroleAbsconded) ||
    !isNonNegativeInteger(dischargesToParole) ||
    !isNonNegativeInteger(totalRemaining) ||
    !nursingOfficer ||
    !recordsOfficer
  ) {
    return null;
  }

  return {
    previousDayFigures,
    officeAdmissions,
    paroleAbsconded,
    dischargesToParole,
    totalRemaining,
    nursingOfficer,
    recordsOfficer,
  };
}

function isUniqueConstraintError(error: unknown): error is { code: "P2002" } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function errorResponse(message: string, status: number) {
  return Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return errorResponse("Sign in to view reports.", 401);
  }

  const reports = await prisma.dailyReport.findMany({
    orderBy: [{ reportDate: "desc" }, { createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      hospital: true,
      ward: true,
      reportDate: true,
      createdAt: true,
      bedCounts: {
        select: {
          period: true,
          patientCount: true,
          accommodated: true,
          vacantBeds: true,
          total: true,
        },
      },
      _count: { select: { movements: true } },
    },
  });

  return Response.json(
    { reports },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return errorResponse("Your session has expired. Sign in to save this report.", 401);
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 256_000) {
    return errorResponse("The report is too large to submit.", 413);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("The report data is not valid JSON.", 400);
  }

  if (!isRecord(body)) {
    return errorResponse("The report data is invalid.", 400);
  }

  const hospital = readOptionalText(body.hospital, 160);
  if (!hospital || !isEnumValue(Ward, body.ward)) {
    return errorResponse("Enter a hospital name and select a valid ward.", 400);
  }

  if (!isDateOnly(body.reportDate) || body.reportDate !== getKenyaDate()) {
    return errorResponse("Reports can only be saved for today's date.", 400);
  }

  if (!Array.isArray(body.movements) || body.movements.length > 200) {
    return errorResponse("The patient movement entries are invalid.", 400);
  }

  const movements = [];
  for (const movement of body.movements) {
    if (!isRecord(movement) || !isEnumValue(MovementType, movement.movementType)) {
      return errorResponse("A patient movement entry is invalid.", 400);
    }

    const hospitalNumber = readOptionalText(movement.hospitalNumber, 80);
    const patientName = readOptionalText(movement.patientName, 160);
    const dischargeDate =
      movement.dischargeDate === null
        ? null
        : isDateOnly(movement.dischargeDate)
          ? new Date(`${movement.dischargeDate}T00:00:00.000Z`)
          : undefined;
    const fromWard =
      movement.fromWard === null || movement.fromWard === ""
        ? null
        : isEnumValue(Ward, movement.fromWard)
          ? movement.fromWard
          : undefined;
    const toWard =
      movement.toWard === null || movement.toWard === ""
        ? null
        : isEnumValue(Ward, movement.toWard)
          ? movement.toWard
          : undefined;

    if (
      hospitalNumber === undefined ||
      patientName === undefined ||
      dischargeDate === undefined ||
      fromWard === undefined ||
      toWard === undefined
    ) {
      return errorResponse("A patient movement entry contains invalid values.", 400);
    }

    movements.push({
      movementType: movement.movementType,
      hospitalNumber,
      patientName,
      dischargeDate,
      fromWard,
      toWard,
    });
  }

  if (!Array.isArray(body.bedCounts) || body.bedCounts.length !== 2) {
    return errorResponse("Enter both previous-day and today's bed counts.", 400);
  }

  const bedCounts = [];
  const periods = new Set<string>();
  for (const count of body.bedCounts) {
    if (
      !isRecord(count) ||
      !isEnumValue(CountPeriod, count.period) ||
      periods.has(count.period) ||
      !isNonNegativeInteger(count.patientCount) ||
      !isNonNegativeInteger(count.accommodated) ||
      !isNonNegativeInteger(count.vacantBeds) ||
      !isNonNegativeInteger(count.total)
    ) {
      return errorResponse("One or more bed counts are invalid.", 400);
    }

    periods.add(count.period);
    bedCounts.push({
      period: count.period,
      patientCount: count.patientCount,
      accommodated: count.accommodated,
      vacantBeds: count.vacantBeds,
      total: count.total,
    });
  }

  if (!periods.has(CountPeriod.PreviousDay) || !periods.has(CountPeriod.Today)) {
    return errorResponse("Enter both previous-day and today's bed counts.", 400);
  }

  const records = readRecords(body.records);
  if (!records) {
    return errorResponse("Enter valid figures and both required officer names.", 400);
  }

  try {
    const report = await prisma.dailyReport.create({
      data: {
        hospital,
        ward: body.ward,
        reportDate: new Date(`${body.reportDate}T00:00:00.000Z`),
        movements: { create: movements },
        bedCounts: { create: bedCounts },
        records: {
          create: records,
        },
      },
      select: { id: true },
    });

    return Response.json(
      { id: report.id },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorResponse("A report for this hospital, ward, and date already exists.", 409);
    }

    throw error;
  }
}
