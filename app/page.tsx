"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";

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

function getLocalDate() {
  const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 10);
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
  const [rows, setRows] = useState<Record<string, Entry[]>>(createInitialRows);
  const [status, setStatus] = useState("");
  const [today, setToday] = useState("");
  const [reportDate, setReportDate] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeView, setActiveView] = useState<"collection" | "reports">("collection");

  useEffect(() => {
    const updateToday = () => {
      const currentDate = getLocalDate();
      setToday(currentDate);
      setReportDate((current) => current || currentDate);
    };

    updateToday();
    const intervalId = window.setInterval(updateToday, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!today || reportDate !== getLocalDate()) {
      setStatus("Reports can only be submitted for today. Select today's date to continue.");
      return;
    }

    setStatus(
      "Your report is filled in on this page, but it has not been saved. Connect Neon to enable saving.",
    );
  }

  function handleReset() {
    setRows(createInitialRows());
    setStatus("");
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
              Patient details stay in this form until you connect a database.
            </p>
            <div className="form-actions">
              <button className="button button-secondary" type="reset">Clear form</button>
              <button className="button button-primary" type="submit">
                Prepare report <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
          {status && (
            <p className="form-status" role="status">
              <span aria-hidden="true">✓</span> {status}
            </p>
          )}
        </form>
        <section
          className="reports-empty"
          hidden={activeView !== "reports"}
          aria-labelledby="reports-empty-title"
        >
            <div className="reports-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M6.5 4.5h11a2 2 0 0 1 2 2v13h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2Z" />
                <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" />
              </svg>
            </div>
            <h2 id="reports-empty-title">No reports yet</h2>
            <p>Reports will appear here after they are saved. Database saving is not connected yet.</p>
            <button className="button button-primary" type="button" onClick={() => setActiveView("collection")}>
              Open daily collection form <span aria-hidden="true">→</span>
            </button>
        </section>

        <footer className="page-footer">
          <span>Kigumo Sub-County Hospital</span>
          <span>Daily bed return <i aria-hidden="true">·</i> Ministry of Health, Kenya</span>
        </footer>
        </div>
        </main>
      </div>
    </div>
  );
}
