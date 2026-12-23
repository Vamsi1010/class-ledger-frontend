import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
const sessionKey = "class-ledger-session";
const current = () => JSON.parse(sessionStorage.getItem(sessionKey) || "null");
function endSession() {
  sessionStorage.removeItem(sessionKey);
  window.dispatchEvent(new Event("ledger-logout"));
}
function Gate() {
  const [user, setUser] = useState(current),
    [signup, change] = useState(false);
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    function expire() {
      setUser(null);
      change(false);
      warn("Session ended. Sign in to continue.");
    }
    window.addEventListener("ledger-logout", expire);
    return () => window.removeEventListener("ledger-logout", expire);
  }, []);
  async function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    wait(true);
    warn("");
    try {
      const r = await fetch(
        SERVER + "/api/auth/" + (signup ? "register" : "login"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!r.ok)
        throw Error(
          {
            401: "Incorrect username or password.",
            409: "That username is taken.",
            400: "Use a valid username and a password of 10–72 bytes.",
          }[r.status] || "Server unavailable. Please try again.",
        );
      const data = await r.json();
      sessionStorage.setItem(sessionKey, JSON.stringify(data));
      change(false);
      setUser(data);
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  async function logout() {
    const token = user.token;
    setUser(null);
    sessionStorage.removeItem(sessionKey);
    warn("");
    wait(true);
    try {
      await fetch(SERVER + "/api/auth/logout", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
      });
    } catch {
      warn("Signed out locally. The server could not be reached.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {TEMPORARY && (
        <div className="demo">
          Practice demo · Use fictional data only. Accounts and records reset
          when the server restarts.
        </div>
      )}
      {user ? (
        <App key={user.token} user={user} logout={logout} />
      ) : (
        <main className="login">
          <div className="intro">
            <strong>▤　Class Ledger</strong>
            <div>
              <small>TEACHER WORKSPACE</small>
              <h1>
                Your class,
                <br />
                day by day.
              </h1>
              <p>
                Take attendance, record marks and review each student’s
                progress.
              </p>
            </div>
            <div className="graphic" aria-hidden="true">
              {[32, 58, 43, 74, 62, 89, 100].map((v, i) => (
                <i key={i} style={{ height: v + "%" }} />
              ))}
            </div>
          </div>
          <form onSubmit={submit} key={String(signup)}>
            <small>CLASS LEDGER</small>
            <h2>{signup ? "Create teacher account" : "Teacher sign in"}</h2>
            <p>
              {signup
                ? "Start a private workspace for your batches."
                : "Sign in to open your batches and reports."}
            </p>
            <label>
              Username
              <input
                required
                name="username"
                pattern="[A-Za-z0-9_]{3,32}"
                title="3–32 letters, numbers or underscores"
                placeholder="Teacher username"
                autoComplete="username"
              />
            </label>
            <label>
              Password
              <input
                required
                type="password"
                name="password"
                autoComplete={signup ? "new-password" : "current-password"}
                minLength="10"
                maxLength="72"
                placeholder="At least 10 characters"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>
              {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
            </button>
            <button
              type="button"
              className="light"
              disabled={busy}
              onClick={() => {
                change(!signup);
                warn("");
              }}
            >
              {signup ? "Back to sign in" : "Register as a teacher"}
            </button>
          </form>
        </main>
      )}
    </>
  );
}

async function api(path = "", method = "GET", body) {
  const r = await fetch(SERVER + "/api/batches" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + current()?.token,
    },
    body: JSON.stringify(body),
  });
  if (r.status === 401) {
    endSession();
    throw Error("Session ended.");
  }
  const text = await r.text(),
    result = text ? JSON.parse(text) : null;
  if (!r.ok)
    throw Error(result?.message || "Could not save. Check your inputs.");
  return result;
}
const pct = (a, b) =>
  b ? ((a * 100) / b).toFixed(1).replace(/\.0$/, "") + "%" : "—";
function Metric({ label, value, note }) {
  return (
    <article>
      <small>{label}</small>
      <strong>{value}</strong>
      <span>{note}</span>
    </article>
  );
}
function Rate({ a, b }) {
  return (
    <div className="rate">
      <b>{pct(a, b)}</b>
      <span>{b ? a + " / " + b : "No records"}</span>
    </div>
  );
}
function Roster({ students, entries, report }) {
  const [filter, set] = useState("");
  const visible = students.filter((s) =>
    (s.name + " " + s.roll).toLowerCase().includes(filter.toLowerCase()),
  );
  function download() {
    const rows = [
      [
        "Roll",
        "Student",
        "Present",
        "Recorded days",
        "Attendance",
        "Earned",
        "Possible",
        "Score",
      ],
      ...visible.map((s) => [
        s.roll,
        s.name,
        s.present,
        s.sessions,
        pct(s.present, s.sessions),
        s.earned,
        s.possible,
        pct(s.earned, s.possible),
      ]),
    ];
    const escape = (x) =>
      '"' +
      String(x)
        .replace(/^([\s]*[=+@-])/, "'$1")
        .replaceAll('"', '""') +
      '"';
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(
        ["\uFEFF" + rows.map((r) => r.map(escape).join(",")).join("\r\n")],
        { type: "text/csv" },
      ),
    );
    link.download = "class-report.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <>
      <div className="line">
        <input
          placeholder="Search name or roll number"
          aria-label="Search students"
          value={filter}
          onChange={(e) => set(e.target.value)}
        />
        {report && (
          <button onClick={download} disabled={!visible.length}>
            Export CSV ↓
          </button>
        )}
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Roll number</th>
              <th>Attendance</th>
              <th>Marks</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => (
              <tr key={s.id}>
                <td>
                  <b>{s.name}</b>
                  {report && (
                    <details>
                      <summary>View records</summary>
                      {entries
                        .filter((x) => x.studentId === s.id)
                        .sort((a, b) => a.label.localeCompare(b.label))
                        .map((x) => (
                          <div key={x.category + x.label}>
                            {x.label} ·{" "}
                            {x.category === "marks"
                              ? x.points + "/" + x.maximum
                              : x.points
                                ? "Present"
                                : "Absent"}
                          </div>
                        ))}
                      {!s.sessions && !s.possible && "No records"}
                    </details>
                  )}
                </td>
                <td>{s.roll}</td>
                <td>
                  <Rate a={s.present} b={s.sessions} />
                </td>
                <td>
                  <Rate a={s.earned} b={s.possible} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p>
          {students.length
            ? "No matching students."
            : "Enrol your first student above to start recording attendance and marks."}
        </p>
      )}
    </>
  );
}
function Sheet({ category, students, entries, save, busy }) {
  const att = category === "attendance",
    [label, setLabel] = useState(att ? today() : ""),
    [edits, edit] = useState({}),
    [limit, setLimit] = useState("");
  const key = label.trim().toUpperCase();
  const records = entries.filter((e) => e.category === category),
    current = records.filter((e) => e.label === key);
  const max = att ? 1 : limit !== "" ? limit : (current[0]?.maximum ?? 100);
  const values = {
    ...Object.fromEntries(current.map((e) => [e.studentId, e.points])),
    ...edits,
  };
  function change(v) {
    setLabel(v);
    edit({});
    setLimit("");
  }
  const update = (id, v) => edit({ ...edits, [id]: v });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!key) return;
        save({
          label: key,
          maximum: +max,
          category,
          rows: students.map((s) => ({
            studentId: s.id,
            points:
              values[s.id] == null || values[s.id] === ""
                ? null
                : +values[s.id],
          })),
        });
      }}
    >
      <div className="line">
        {att ? (
          <>
            <label>
              Class date
              <input
                required
                type="date"
                value={label}
                max={today()}
                onChange={(e) => change(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="light"
              onClick={() =>
                edit(Object.fromEntries(students.map((s) => [s.id, 1])))
              }
            >
              Mark all present
            </button>
          </>
        ) : (
          <>
            <label>
              Assessment
              <input
                list="exams"
                placeholder="e.g. Java midterm"
                required
                maxLength="60"
                value={label}
                onChange={(e) => change(e.target.value)}
              />
            </label>
            <datalist id="exams">
              {[...new Set(records.map((e) => e.label))].map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
            <label>
              Maximum marks
              <input
                type="number"
                required
                min="1"
                max="10000"
                value={max}
                onChange={(e) => setLimit(e.target.value)}
              />
            </label>
          </>
        )}
      </div>
      <p>
        {current.length ? "Editing saved records. " : ""}Blank entries are
        excluded from reports. Save before changing{" "}
        {att ? "the date" : "the assessment"}.
      </p>
      {students.map((s) => (
        <div className="person" key={s.id}>
          <div>
            <b>{s.name}</b>
            <span>{s.roll}</span>
          </div>
          {att ? (
            <div className="switch">
              {["Present", "Absent", "Clear"].map((v, i) => (
                <button
                  type="button"
                  key={v}
                  aria-pressed={values[s.id] === [1, 0, ""][i]}
                  onClick={() => update(s.id, [1, 0, ""][i])}
                >
                  {v}
                </button>
              ))}
            </div>
          ) : (
            <input
              type="number"
              aria-label={s.name + " marks"}
              min="0"
              max={max}
              placeholder="—"
              value={values[s.id] ?? ""}
              onChange={(e) => update(s.id, e.target.value)}
            />
          )}
        </div>
      ))}
      <footer>
        <button disabled={busy || !key}>Save {category}</button>
      </footer>
    </form>
  );
}
function App({ user, logout }) {
  const [groups, groupsTo] = useState([]),
    [batch, choose] = useState(null),
    [tab, show] = useState("Students"),
    [data, set] = useState({ students: [], entries: [] }),
    [notice, say] = useState(""),
    [busy, wait] = useState(false),
    [mode, open] = useState("");
  const { students, entries } = data;
  async function run(action) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await action();
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  async function load(id) {
    const list = await api();
    const group = list.find((g) => g.id === id) || list[0];
    if (group) set(await api("/" + group.id + "/report"));
    groupsTo(list);
    choose(group);
    open("");
  }
  useEffect(() => {
    run(() => load());
  }, []);
  async function update(path, body, msg, method = "PUT") {
    await api("/" + batch.id + path, method, body);
    await load(batch.id);
    say(msg);
  }
  function sum(k) {
    return students.reduce((n, s) => n + s[k], 0);
  }
  return (
    <>
      <header>
        <div className="wrap">
          <strong>
            <i>▤</i> Class Ledger
          </strong>
          <div className="line">
            <span>{user.username}</span>
            <button className="light" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="line">
          <div>
            <small>BATCH OVERVIEW</small>
            <h1>{batch?.name || "Set up your classroom"}</h1>
          </div>
          <div className="line">
            {batch && (
              <>
                <select
                  disabled={busy}
                  aria-label="Batch"
                  value={batch.id}
                  onChange={(e) => {
                    const id = +e.target.value;
                    show("Students");
                    run(() => load(id));
                  }}
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <button className="light" onClick={() => open("rename")}>
                  Rename
                </button>
              </>
            )}
            {batch && <button onClick={() => open("new")}>+ New batch</button>}
          </div>
        </div>
        {notice && <p role="status">{notice}</p>}
        {(!batch || mode) && (
          <section>
            <form
              key={mode}
              className="line"
              onSubmit={(e) => {
                e.preventDefault();
                const body = {
                  name: e.target.elements.namedItem("batch").value,
                };
                run(async () => {
                  if (mode === "rename")
                    await update("", body, "Batch renamed.");
                  else {
                    const g = await api("", "POST", body);
                    await load(g.id);
                    show("Students");
                  }
                });
              }}
            >
              <label>
                Batch name
                <input
                  name="batch"
                  required
                  maxLength="70"
                  defaultValue={mode === "rename" ? batch.name : ""}
                  placeholder="e.g. Java · Batch A"
                />
              </label>
              <button disabled={busy}>
                {mode === "rename" ? "Save name" : "Create batch"}
              </button>
              {batch && (
                <button
                  type="button"
                  className="light"
                  onClick={() => open("")}
                >
                  Cancel
                </button>
              )}
            </form>
          </section>
        )}
        {batch && (
          <>
            <div className="metrics">
              <Metric
                label="Enrolled students"
                value={students.length}
                note="Current batch"
              />
              <Metric
                label="Attendance"
                value={pct(sum("present"), sum("sessions"))}
                note="Across recorded sessions"
              />
              <Metric
                label="Class score"
                value={pct(sum("earned"), sum("possible"))}
                note="Weighted by maximum marks"
              />
            </div>
            <section>
              <nav>
                {["Students", "Attendance", "Marks", "Reports"].map((t) => (
                  <button
                    key={t}
                    disabled={busy}
                    aria-pressed={t === tab}
                    onClick={() => {
                      show(t);
                      say("");
                    }}
                  >
                    {t}
                  </button>
                ))}
              </nav>
              {tab === "Students" && (
                <form
                  className="line enrol"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = e.target;
                    const body = Object.fromEntries(new FormData(f));
                    run(async () => {
                      await update(
                        "/students",
                        body,
                        "Student enrolled.",
                        "POST",
                      );
                      f.reset();
                    });
                  }}
                >
                  <label>
                    Student name
                    <input
                      name="name"
                      required
                      maxLength="70"
                      placeholder="Full name"
                    />
                  </label>
                  <label>
                    Roll number
                    <input
                      name="roll"
                      required
                      pattern={"[a-zA-Z0-9_\\-]{1,24}"}
                      placeholder="e.g. CS001"
                    />
                  </label>
                  <button disabled={busy}>+ Enrol student</button>
                </form>
              )}
              {tab === "Students" || tab === "Reports" ? (
                <Roster
                  key={tab + batch.id}
                  {...data}
                  report={tab === "Reports"}
                />
              ) : students.length ? (
                <Sheet
                  key={tab + batch.id}
                  {...data}
                  category={tab.toLowerCase()}
                  busy={busy}
                  save={(body) =>
                    run(() => update("/sheet", body, tab + " saved."))
                  }
                />
              ) : (
                <p>Enrol a student in the Students tab first.</p>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<Gate />);
