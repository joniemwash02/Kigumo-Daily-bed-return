"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createAuthClient } from "better-auth/react";

type Field = {
  key: string;
  label: string;
  type?: "text" | "number" | "date" | "ward";
};

type Entry = Record<string, string>;

type EntryGroupConfig = {
  id: string;
  title: string;
  fields: Field[];
};

type MovementType =
  | "Admission"
  | "Discharge"
  | "TransferIn"
  | "TransferOut"
  | "LeaveFrom"
  | "LeaveTo"
  | "SelfDischargeReturned"
  | "SelfDischargeDischarged";

type Ward = (typeof wards)[number];

type BedCountInput = {
  period: "PreviousDay" | "Today";
  patientCount: number;
  accommodated: number;
  vacantBeds: number;
  total: number;
};

type ReportSummary = {
  id: string;
  hospital: string;
  ward: string;
  reportDate: string;
  createdAt: string;
  bedCounts: BedCountInput[];
  _count: { movements: number };
};

const entryGroups: EntryGroupConfig[] = [
  {
    id: "admissions",
    title: "Admissions",
    fields: [
      { key: "hospitalNumber", label: "Hospital no." },
      { key: "name", label: "Patient name" },
    ],
  },
  {
    id: "discharges",
    title: "Discharges",
    fields: [
      { key: "hospitalNumber", label: "Hospital no." },
      { key: "name", label: "Patient name" },
      { key: "date", label: "Date of discharge", type: "date" },
    ],
  },
  {
    id: "transferIn",
    title: "Transfer in",
    fields: [
      { key: "fromWard", label: "From ward", type: "ward" },
      { key: "hospitalNumber", label: "Hospital no." },
      { key: "name", label: "Patient name" },
    ],
  },
  {
    id: "transferOut",
    title: "Transfer out",
    fields: [
      { key: "toWard", label: "To ward", type: "ward" },
      { key: "hospitalNumber", label: "Hospital no." },
      { key: "name", label: "Patient name" },
    ],
  },
  {
    id: "leaveFrom",
    title: "From leave",
    fields: [
      { key: "hospitalNumber", label: "Hospital no." },
      { key: "name", label: "Patient name" },
    ],
  },
  {
    id: "leaveTo",
    title: "To leave",
    fields: [
      { key: "hospitalNumber", label: "Hospital no." },
      { key: "name", label: "Patient name" },
    ],
  },
  {
    id: "selfDischargeReturned",
    title: "Returned",
    fields: [
      { key: "hospitalNumber", label: "Hospital no." },
      { key: "name", label: "Patient name" },
    ],
  },
  {
    id: "selfDischargeDischarged",
    title: "Discharged",
    fields: [
      { key: "hospitalNumber", label: "Hospital no." },
      { key: "name", label: "Patient name" },
    ],
  },
];

const countCategories = ["Patient", "Accommodated", "Vacant beds", "Total"];
const wards = ["Maternity", "Male", "Female", "Paediatric"];
const authClient = createAuthClient();
const movementTypeByGroup: Record<string, MovementType> = {
  admissions: "Admission",
  discharges: "Discharge",
  transferIn: "TransferIn",
  transferOut: "TransferOut",
  leaveFrom: "LeaveFrom",
  leaveTo: "LeaveTo",
  selfDischargeReturned: "SelfDischargeReturned",
  selfDischargeDischarged: "SelfDischargeDischarged",
};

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

function isWard(value: string): value is Ward {
  return wards.some((ward) => ward === value);
}

function readCount(formData: FormData, name: string) {
  const value = formData.get(name);
  if (typeof value !== "string" || value.trim() === "") return null;

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function readBedCount(formData: FormData, id: "previousDay" | "today"): BedCountInput | null {
  const patientCount = readCount(formData, `${id}[patient]`);
  const accommodated = readCount(formData, `${id}[accommodated]`);
  const vacantBeds = readCount(formData, `${id}[vacant_beds]`);
  const total = readCount(formData, `${id}[total]`);

  if (
    patientCount === null ||
    accommodated === null ||
    vacantBeds === null ||
    total === null
  ) {
    return null;
  }

  return {
    period: id === "previousDay" ? "PreviousDay" : "Today",
    patientCount,
    accommodated,
    vacantBeds,
    total,
  };
}

function formatReportDate(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
}

function createInitialRows() {
  return Object.fromEntries(
    entryGroups.map((group) => [
      group.id,
      [{ ...Object.fromEntries(group.fields.map((field) => [field.key, ""])) }],
    ]),
  ) as Record<string, Entry[]>;
}

function EntryGroup({
  group,
  rows,
  onAdd,
  onRemove,
  onChange,
}: {
  group: EntryGroupConfig;
  rows: Entry[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  onChange: (index: number, key: string, value: string) => void;
}) {
  return (
    <div className="entry-group">
      <div className="entry-group-heading">
        <h3>{group.title}</h3>
        <button className="text-button add-row-button" type="button" onClick={onAdd}>
          <span aria-hidden="true">+</span> Add patient
        </button>
      </div>
      <div className="entry-rows">
        {rows.map((row, index) => (
          <div className="entry-row" key={`${group.id}-${index}`}>
            {group.fields.map((field) => {
              const inputId = `${group.id}-${index}-${field.key}`;
              return (
                <label className="input-field" htmlFor={inputId} key={field.key}>
                  <span>{field.label}</span>
                  {field.type === "ward" ? (
                    <select
                      id={inputId}
                      name={`${group.id}[${index}][${field.key}]`}
                      value={row[field.key] ?? ""}
                      onChange={(event) => onChange(index, field.key, event.target.value)}
                    >
                      <option value="">Select ward</option>
                      {wards.map((ward) => (
                        <option key={ward} value={ward}>{ward}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={inputId}
                      name={`${group.id}[${index}][${field.key}]`}
                      type={field.type ?? "text"}
                      inputMode={field.type === "number" ? "numeric" : undefined}
                      value={row[field.key] ?? ""}
                      onChange={(event) => onChange(index, field.key, event.target.value)}
                      placeholder={field.type === "date" ? undefined : "Enter"}
                    />
                  )}
                </label>
              );
            })}
            <button
              aria-label={`Remove ${group.title.toLowerCase()} row ${index + 1}`}
              className="remove-row-button"
              type="button"
              onClick={() => onRemove(index)}
              disabled={rows.length === 1}
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const { data: session, isPending: sessionPending, refetch: refetchSession } = authClient.useSession();
  const [rows, setRows] = useState<Record<string, Entry[]>>(createInitialRows);
  const [status, setStatus] = useState("");
  const [today, setToday] = useState("");
  const [reportDate, setReportDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeView, setActiveView] = useState<"collection" | "reports">("collection");
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [reportsLoaded, setReportsLoaded] = useState(false);
  const [reportsError, setReportsError] = useState("");
  const [reportsRefreshKey, setReportsRefreshKey] = useState(0);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [setupChecked, setSetupChecked] = useState(false);
  const [setupAvailable, setSetupAvailable] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [setupName, setSetupName] = useState("");
  const [setupEmail, setSetupEmail] = useState("");
  const [setupPassword, setSetupPassword] = useState("");
  const [setupPasswordConfirmation, setSetupPasswordConfirmation] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [isSettingUp, setIsSettingUp] = useState(false);
  const isReportsLoading = activeView === "reports" && !reportsLoaded;
  const sessionId = session?.session.id;

  useEffect(() => {
    const updateToday = () => {
      const currentDate = getKenyaDate();
      setToday(currentDate);
      setReportDate((current) => current || currentDate);
    };

    updateToday();
    const intervalId = window.setInterval(updateToday, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (sessionPending || sessionId) return;

    let cancelled = false;
    fetch("/api/setup", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || typeof result.available !== "boolean") {
          throw new Error("Could not check first-account setup.");
        }
        return result as { available: boolean };
      })
      .then((result) => {
        if (!cancelled) setSetupAvailable(result.available);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setSetupError(
            error instanceof Error ? error.message : "Could not check first-account setup.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setSetupChecked(true);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId, sessionPending]);

  useEffect(() => {
    if (!sessionId || activeView !== "reports") return;

    let cancelled = false;

    fetch("/api/reports", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(
            typeof result.error === "string" ? result.error : "Could not load reports.",
          );
        }
        return result as { reports: ReportSummary[] };
      })
      .then((result) => {
        if (!cancelled) {
          setReports(result.reports);
          setReportsLoaded(true);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setReportsError(
            error instanceof Error ? error.message : "Could not load reports.",
          );
          setReportsLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeView, reportsRefreshKey, sessionId]);

  function updateRow(groupId: string, index: number, key: string, value: string) {
    setRows((current) => ({
      ...current,
      [groupId]: current[groupId].map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row,
      ),
    }));
    setStatus("");
  }

  function addRow(groupId: string, group: EntryGroupConfig) {
    setRows((current) => ({
      ...current,
      [groupId]: [
        ...current[groupId],
        Object.fromEntries(group.fields.map((field) => [field.key, ""])),
      ],
    }));
  }

  function removeRow(groupId: string, index: number) {
    setRows((current) => ({
      ...current,
      [groupId]: current[groupId].filter((_, rowIndex) => rowIndex !== index),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!today || reportDate !== getKenyaDate()) {
      setStatus("Reports can only be submitted for today. Select today's date to continue.");
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
    const previousDay = readBedCount(formData, "previousDay");
    const currentDay = readBedCount(formData, "today");
    const records = {
      previousDayFigures: readCount(formData, "records[previousDayFigures]"),
      officeAdmissions: readCount(formData, "records[officeAdmissions]"),
      paroleAbsconded: readCount(formData, "records[paroleAbsconded]"),
      dischargesToParole: readCount(formData, "records[dischargesToParole]"),
      totalRemaining: readCount(formData, "records[totalRemaining]"),
    };

    if (
      !previousDay ||
      !currentDay ||
      Object.values(records).some((value) => value === null)
    ) {
      setStatus("Enter a valid non-negative number in every required count field.");
      return;
    }

    const hospitalValue = formData.get("hospital");
    const wardValue = formData.get("ward");
    const dateValue = formData.get("reportDate");
    if (
      typeof hospitalValue !== "string" ||
      typeof wardValue !== "string" ||
      !isWard(wardValue) ||
      typeof dateValue !== "string"
    ) {
      setStatus("Enter a hospital name, select a ward, and choose today's date.");
      return;
    }

    const movements = Object.entries(rows).flatMap(([groupId, groupRows]) => {
      const movementType = movementTypeByGroup[groupId];
      if (!movementType) return [];

      return groupRows.flatMap((row) => {
        if (!Object.values(row).some((value) => value.trim() !== "")) return [];

        const fromWard = row.fromWard?.trim() ?? "";
        const toWard = row.toWard?.trim() ?? "";
        return [{
          movementType,
          hospitalNumber: row.hospitalNumber?.trim() || null,
          patientName: row.name?.trim() || null,
          dischargeDate: row.date?.trim() || null,
          fromWard: fromWard && isWard(fromWard) ? fromWard : null,
          toWard: toWard && isWard(toWard) ? toWard : null,
        }];
      });
    });

    setIsSubmitting(true);
    setStatus("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospital: hospitalValue.trim(),
          ward: wardValue,
          reportDate: dateValue,
          movements,
          bedCounts: [previousDay, currentDay],
          records: {
            ...records,
            nursingOfficer: formData.get("nursingOfficer"),
            recordsOfficer: formData.get("recordsOfficer"),
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof result.error === "string" ? result.error : "Could not save this report.",
        );
      }

      form.reset();
      setRows(createInitialRows());
      setReportDate(getKenyaDate());
      setReportsError("");
      setReportsLoaded(false);
      setReportsRefreshKey((key) => key + 1);
      setStatus("Report saved successfully.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save this report.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleReset() {
    setRows(createInitialRows());
    setStatus("");
  }

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSigningIn(true);
    setLoginError("");

    try {
      const result = await authClient.signIn.email({
        email: loginEmail,
        password: loginPassword,
      });
      if (result.error) {
        setLoginError(result.error.message || "Sign-in failed.");
      }
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Sign-in failed.");
    } finally {
      setIsSigningIn(false);
    }
  }

  async function handleInitialSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSetupError("");
    if (setupPassword !== setupPasswordConfirmation) {
      setSetupError("The passwords do not match.");
      return;
    }

    setIsSettingUp(true);
    try {
      const response = await fetch("/api/auth/sign-up/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-setup-token": setupToken,
        },
        credentials: "same-origin",
        body: JSON.stringify({
          name: setupName,
          email: setupEmail,
          password: setupPassword,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Could not create the initial staff account.",
        );
      }

      setSetupToken("");
      setSetupPassword("");
      setSetupPasswordConfirmation("");
      await refetchSession();
    } catch (error) {
      setSetupError(
        error instanceof Error ? error.message : "Could not create the initial staff account.",
      );
    } finally {
      setIsSettingUp(false);
    }
  }

  async function handleSignOut() {
    setSignOutError("");
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setSignOutError(result.error.message || "Sign-out failed.");
      }
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Sign-out failed.");
    }
  }

  function renderGroup(groupId: string) {
    const group = entryGroups.find((entryGroup) => entryGroup.id === groupId);
    if (!group) return null;

    return (
      <EntryGroup
        group={group}
        rows={rows[groupId] ?? []}
        onAdd={() => addRow(groupId, group)}
        onRemove={(index) => removeRow(groupId, index)}
        onChange={(index, key, value) => updateRow(groupId, index, key, value)}
      />
    );
  }

  if (sessionPending || (!session && !setupChecked)) {
    return (
      <main className="auth-page" aria-busy="true">
        <p>Checking staff access…</p>
      </main>
    );
  }

  if (!session) {
    if (setupAvailable) {
      return (
        <main className="auth-page">
          <section className="auth-card" aria-labelledby="setup-title">
            <div className="auth-mark" aria-hidden="true">✚</div>
            <p className="eyebrow">KIGUMO SUB-COUNTY HOSPITAL</p>
            <h1 id="setup-title">Create initial staff account</h1>
            <p className="auth-copy">
              This one-time setup is available only before the first account is created.
            </p>
            <form className="auth-form" onSubmit={handleInitialSetup}>
              <label className="input-field" htmlFor="setup-name">
                <span>Staff name</span>
                <input
                  autoComplete="name"
                  id="setup-name"
                  maxLength={160}
                  onChange={(event) => setSetupName(event.target.value)}
                  required
                  value={setupName}
                />
              </label>
              <label className="input-field" htmlFor="setup-email">
                <span>Email</span>
                <input
                  autoComplete="email"
                  id="setup-email"
                  onChange={(event) => setSetupEmail(event.target.value)}
                  required
                  type="email"
                  value={setupEmail}
                />
              </label>
              <label className="input-field" htmlFor="setup-password">
                <span>Password (at least 12 characters)</span>
                <input
                  autoComplete="new-password"
                  id="setup-password"
                  minLength={12}
                  onChange={(event) => setSetupPassword(event.target.value)}
                  required
                  type="password"
                  value={setupPassword}
                />
              </label>
              <label className="input-field" htmlFor="setup-password-confirmation">
                <span>Confirm password</span>
                <input
                  autoComplete="new-password"
                  id="setup-password-confirmation"
                  minLength={12}
                  onChange={(event) => setSetupPasswordConfirmation(event.target.value)}
                  required
                  type="password"
                  value={setupPasswordConfirmation}
                />
              </label>
              <label className="input-field" htmlFor="setup-token">
                <span>One-time setup token</span>
                <input
                  autoComplete="off"
                  id="setup-token"
                  onChange={(event) => setSetupToken(event.target.value)}
                  required
                  type="password"
                  value={setupToken}
                />
              </label>
              {setupError && <p className="auth-error" role="alert">{setupError}</p>}
              <button className="button button-primary auth-submit" disabled={isSettingUp} type="submit">
                {isSettingUp ? "Creating account…" : "Create staff account"}
              </button>
            </form>
            <p className="auth-note">Registration closes automatically after the first account is created.</p>
          </section>
        </main>
      );
    }

    return (
      <main className="auth-page">
        <section className="auth-card" aria-labelledby="sign-in-title">
          <div className="auth-mark" aria-hidden="true">✚</div>
          <p className="eyebrow">KIGUMO SUB-COUNTY HOSPITAL</p>
          <h1 id="sign-in-title">Staff sign in</h1>
          <p className="auth-copy">Sign in with your provisioned hospital account to access reports.</p>
          <form className="auth-form" onSubmit={handleSignIn}>
            <label className="input-field" htmlFor="login-email">
              <span>Email</span>
              <input
                autoComplete="username"
                id="login-email"
                onChange={(event) => setLoginEmail(event.target.value)}
                required
                type="email"
                value={loginEmail}
              />
            </label>
            <label className="input-field" htmlFor="login-password">
              <span>Password</span>
              <input
                autoComplete="current-password"
                id="login-password"
                onChange={(event) => setLoginPassword(event.target.value)}
                required
                type="password"
                value={loginPassword}
              />
            </label>
            {loginError && <p className="auth-error" role="alert">{loginError}</p>}
            <button className="button button-primary auth-submit" disabled={isSigningIn} type="submit">
              {isSigningIn ? "Signing in…" : "Sign in"}
            </button>
          </form>
          {setupError && <p className="auth-error" role="alert">{setupError}</p>}
          <p className="auth-note">
            No account yet? Ask your system administrator to configure the one-time setup token.
          </p>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-leading">
          <button
            aria-label="Toggle navigation"
            className="sidebar-toggle"
            type="button"
            onClick={() => {
              if (window.matchMedia("(max-width: 760px)").matches) {
                setMobileSidebarOpen((open) => !open);
              } else {
                setSidebarCollapsed((collapsed) => !collapsed);
              }
            }}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <Link className="brand" href="/" aria-label="Kigumo Sub County Hospital home">
            <span className="brand-mark" aria-hidden="true">
              <span />
            </span>
            <span className="brand-copy">
              <strong>Kigumo</strong>
              <small>SUB-COUNTY HOSPITAL</small>
            </span>
          </Link>
        </div>
        <div className="topbar-note">
          <span className="live-dot" aria-hidden="true" />
          MURANG&apos;A COUNTY GOVERNMENT
        </div>
        <div className="session-actions">
          {signOutError && <span className="session-error" role="alert">{signOutError}</span>}
          <span className="session-user">{session.user.name}</span>
          <button className="session-signout" onClick={handleSignOut} type="button">Sign out</button>
        </div>
      </header>

      <div className="workspace-layout">
        {mobileSidebarOpen && (
          <button
            aria-label="Close navigation"
            className="sidebar-backdrop"
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}
        <aside
          aria-label="Main navigation"
          className={`sidebar${sidebarCollapsed ? " sidebar-collapsed" : ""}${mobileSidebarOpen ? " sidebar-mobile-open" : ""}`}
        >
          <div className="sidebar-caption">WORKSPACE</div>
          <nav className="sidebar-nav">
            <button
              aria-label="Daily Collection Form"
              aria-current={activeView === "collection" ? "page" : undefined}
              className={`sidebar-link${activeView === "collection" ? " sidebar-link-active" : ""}`}
              type="button"
              onClick={() => {
                setActiveView("collection");
                setMobileSidebarOpen(false);
              }}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
                <path d="M14 4v4h4M8.5 12h7M8.5 15.5h7" />
              </svg>
              <span>Daily Collection Form</span>
            </button>
            <button
              aria-label="Reports"
              aria-current={activeView === "reports" ? "page" : undefined}
              className={`sidebar-link${activeView === "reports" ? " sidebar-link-active" : ""}`}
              type="button"
              onClick={() => {
                setReportsError("");
                setReportsLoaded(false);
                setReportsRefreshKey((key) => key + 1);
                setActiveView("reports");
                setMobileSidebarOpen(false);
              }}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M5 19.25h14M7.5 16V10m4.5 6V5m4.5 11v-8" />
              </svg>
              <span>Reports</span>
            </button>
          </nav>
          <div className="sidebar-footer">
            <span className="sidebar-footer-mark" aria-hidden="true">✚</span>
            <span className="sidebar-footer-copy">
              <strong>County health</strong>
              <small>Kigumo Sub-County Hospital</small>
            </span>
          </div>
        </aside>

        <main className="workspace-main">
        <div className="page-content">
        <div className="page-intro">
          <div>
            <p className="eyebrow">MURANG&apos;A COUNTY GOVERNMENT</p>
            <h1>{activeView === "collection" ? "Daily bed return" : "Reports"}</h1>
            <p className="intro-copy">
              {activeView === "collection"
                ? "Record patient movement and your ward's end-of-day bed count."
                : "Review submitted daily collection forms."}
            </p>
          </div>
          {activeView === "collection" && <div className="intro-badge">
            <span className="badge-icon" aria-hidden="true">✚</span>
            <span>
              <strong>Ward report</strong>
              <small>Daily register</small>
            </span>
          </div>}
        </div>

        <form
          className="report-card"
          hidden={activeView !== "collection"}
          onChange={() => setStatus("")}
          onSubmit={handleSubmit}
          onReset={handleReset}
        >
          <section className="report-meta" aria-label="Report details">
            <div className="report-heading">
              <div>
                <span className="form-kicker">DAILY WARD REGISTER</span>
                <h2>Ward report details</h2>
              </div>
              <span className="required-note"><i aria-hidden="true" /> Required fields</span>
            </div>
            <div className="meta-fields">
              <label className="input-field hospital-field" htmlFor="hospital">
                <span>Hospital</span>
                <input
                  id="hospital"
                  name="hospital"
                  type="text"
                  defaultValue="Kigumo Sub County Hospital"
                  required
                />
              </label>
              <label className="input-field" htmlFor="ward">
                <span>Ward <b aria-label="required">*</b></span>
                <select id="ward" name="ward" defaultValue="" required>
                  <option value="" disabled>Select a ward</option>
                  {wards.map((ward) => (
                    <option key={ward} value={ward}>{ward}</option>
                  ))}
                </select>
              </label>
              <label className="input-field" htmlFor="reportDate">
                <span>Date <b aria-label="required">*</b></span>
                <input
                  id="reportDate"
                  name="reportDate"
                  type="date"
                  min={today}
                  max={today}
                  value={reportDate}
                  onChange={(event) => {
                    setReportDate(event.target.value);
                    setStatus("");
                  }}
                  required
                />
              </label>
            </div>
          </section>

          <section className="form-section" aria-labelledby="section-a">
            <div className="section-heading">
              <span className="section-letter">A</span>
              <div>
                <h2 id="section-a">Patient movement to and from the hospital</h2>
                <p>Patients admitted to or discharged from this ward.</p>
              </div>
            </div>
            <div className="group-grid two-columns">
              {renderGroup("admissions")}
              {renderGroup("discharges")}
            </div>
          </section>

          <section className="form-section" aria-labelledby="section-b">
            <div className="section-heading">
              <span className="section-letter">B</span>
              <div>
                <h2 id="section-b">Patient movement within the hospital</h2>
                <p>Record transfers between wards.</p>
              </div>
            </div>
            <div className="group-grid two-columns">
              {renderGroup("transferIn")}
              {renderGroup("transferOut")}
            </div>
          </section>

          <section className="form-section" aria-labelledby="section-c">
            <div className="section-heading">
              <span className="section-letter">C</span>
              <div>
                <h2 id="section-c">Patients on hospital leave</h2>
                <p>Record patients leaving on, or returning from, hospital leave.</p>
              </div>
            </div>
            <div className="group-grid two-columns">
              {renderGroup("leaveFrom")}
              {renderGroup("leaveTo")}
            </div>
          </section>

          <section className="form-section" aria-labelledby="section-d">
            <div className="section-heading">
              <span className="section-letter">D</span>
              <div>
                <h2 id="section-d">Patients on self-discharge</h2>
                <p>Track self-discharges and patients who have returned.</p>
              </div>
            </div>
            <div className="group-grid two-columns">
              {renderGroup("selfDischargeReturned")}
              {renderGroup("selfDischargeDischarged")}
            </div>
          </section>

          <section className="form-section" aria-labelledby="section-e">
            <div className="section-heading">
              <span className="section-letter">E</span>
              <div>
                <h2 id="section-e">Physical count — ward return figures <span className="mandatory-label">Required</span></h2>
                <p>All figures are required for the previous day and today.</p>
              </div>
            </div>
            <div className="count-grid">
              {[
                { id: "previousDay", title: "Previous day" },
                { id: "today", title: "Today’s count" },
              ].map((period) => (
                <div className="count-panel" key={period.id}>
                  <h3>{period.title}</h3>
                  {countCategories.map((category) => {
                    const inputId = `${period.id}-${category.toLowerCase().replaceAll(" ", "-")}`;
                    return (
                      <label className="count-row" htmlFor={inputId} key={category}>
                        <span>{category}</span>
                        <input
                          id={inputId}
                          name={`${period.id}[${category.toLowerCase().replaceAll(" ", "_")}]`}
                          type="number"
                          inputMode="numeric"
                          min="0"
                          step="1"
                          placeholder="0"
                          required
                        />
                      </label>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>

          <section className="form-section records-section" aria-labelledby="section-f">
            <div className="section-heading">
              <span className="section-letter">F</span>
              <div>
                <h2 id="section-f">Records office use only <span className="mandatory-label">Required</span></h2>
                <p>All records office figures and sign-offs are required.</p>
              </div>
            </div>
            <div className="records-fields">
              {[
                ["previousDayFigures", "Previous day figures"],
                ["officeAdmissions", "Admissions"],
                ["paroleAbsconded", "From parole / absconded"],
                ["dischargesToParole", "Discharges / to parole / absconded"],
                ["totalRemaining", "Total remaining"],
              ].map(([name, label]) => (
                <label className="records-row" htmlFor={`records-${name}`} key={name}>
                  <span>{label}</span>
                  <input
                    id={`records-${name}`}
                    name={`records[${name}]`}
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    placeholder="—"
                    required
                  />
                </label>
              ))}
            </div>
            <div className="signature-grid">
              <label className="input-field" htmlFor="nursingOfficer">
                <span>Nursing Office I/C</span>
                <input id="nursingOfficer" name="nursingOfficer" type="text" placeholder="Full name" required />
              </label>
              <label className="input-field" htmlFor="recordsOfficer">
                <span>Checked by — Records Office</span>
                <input id="recordsOfficer" name="recordsOfficer" type="text" placeholder="Full name" required />
              </label>
            </div>
          </section>

          <div className="form-footer">
            <p className="privacy-note">
              <span aria-hidden="true">i</span>
              Patient details are saved and visible to authorized hospital staff.
            </p>
            <div className="form-actions">
              <button className="button button-secondary" type="reset">Clear form</button>
              <button className="button button-primary" disabled={isSubmitting} type="submit">
                {isSubmitting ? "Saving report…" : "Save report"} <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
          {status && (
            <p
              className={`form-status${status === "Report saved successfully." ? " form-status-success" : " form-status-error"}`}
              role="status"
            >
              <span aria-hidden="true">{status === "Report saved successfully." ? "✓" : "!"}</span>
              {status}
            </p>
          )}
        </form>
        <section
          className="reports-empty"
          hidden={activeView !== "reports" || !reportsLoaded || isReportsLoading || reportsError !== "" || reports.length > 0}
          aria-labelledby="reports-empty-title"
        >
            <div className="reports-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M6.5 4.5h11a2 2 0 0 1 2 2v13h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2Z" />
                <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" />
              </svg>
            </div>
            <h2 id="reports-empty-title">No reports yet</h2>
            <p>Saved daily ward reports will appear here.</p>
            <button className="button button-primary" type="button" onClick={() => setActiveView("collection")}>
              Open daily collection form <span aria-hidden="true">→</span>
            </button>
        </section>
        {isReportsLoading && (
          <section className="reports-state" aria-live="polite">Loading saved reports…</section>
        )}
        {activeView === "reports" && reportsError && (
          <section className="reports-state reports-state-error" role="alert">
            {reportsError}
          </section>
        )}
        {activeView === "reports" && reportsLoaded && !isReportsLoading && !reportsError && reports.length > 0 && (
          <section className="report-list" aria-label="Saved daily reports">
            {reports.map((report) => {
              const previous = report.bedCounts.find((count) => count.period === "PreviousDay");
              const current = report.bedCounts.find((count) => count.period === "Today");
              return (
                <article className="report-list-card" key={report.id}>
                  <div className="report-list-heading">
                    <div>
                      <p className="form-kicker">{formatReportDate(report.reportDate)}</p>
                      <h2>{report.ward} ward</h2>
                    </div>
                    <span>{report.hospital}</span>
                  </div>
                  <div className="report-list-counts">
                    <p>
                      <strong>Previous day</strong>
                      <span>{previous ? `${previous.patientCount} patients · ${previous.accommodated} accommodated · ${previous.vacantBeds} vacant · ${previous.total} total` : "Counts unavailable"}</span>
                    </p>
                    <p>
                      <strong>Today</strong>
                      <span>{current ? `${current.patientCount} patients · ${current.accommodated} accommodated · ${current.vacantBeds} vacant · ${current.total} total` : "Counts unavailable"}</span>
                    </p>
                  </div>
                  <p className="report-list-footer">
                    {report._count.movements} patient movement{report._count.movements === 1 ? "" : "s"}
                  </p>
                </article>
              );
            })}
          </section>
        )}

        <footer className="page-footer">
          <span>Kigumo Sub-County Hospital</span>
          <span>Daily bed return <i aria-hidden="true">·</i> Ministry of Health, Kenya, Muranga</span>
        </footer>
        </div>
        </main>
      </div>
    </div>
  );
}
