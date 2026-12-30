import { t, Language } from "./language";
import { Face, HubButtons, useHub } from "./Hub";
import { Building2 } from "lucide-react";
import { Services } from "./Services";
import React, { useRef, useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Sun,
  Moon,
  ArrowUpRight,
  ChartColumn,
  LayoutGrid,
  Ticket,
  Plus,
  X,
  LogOut,
  ChevronDown,
  GraduationCap,
  Wrench,
  ShieldCheck,
  Sparkles,
  Check,
  CircleHelp,
  ArrowDownRight,
} from "lucide-react";
function ThemeSwitch() {
  const [dark, setDark] = useState(
    document.documentElement.dataset.theme === "dark",
  );
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  function change() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("resolv-theme", next);
    setDark(!dark);
  }
  return (
    <button
      className="themeSwitch"
      type="button"
      onClick={change}
      aria-label={label}
      title={label}
    >
      {dark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  );
}
export function Brand() {
  return (
    <Link to="/" className="wordmark">
      <img width="44" height="44" src="/resolv.svg" alt="" />
      RESOLV
    </Link>
  );
}
export function Toolkit({ role = "student" }) {
  const ref = useRef();
  const [interactive, enable] = useState(false);
  useEffect(() => {
    enable(false);
    const canvas = ref.current;
    canvas.style.opacity = "";
    let cancel = false,
      dispose;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      import("./toolkit")
        .then((m) => {
          if (!cancel) {
            dispose = m.mount(canvas, role);
            enable(true);
          }
        })
        .catch(() => {});
    }
    return () => {
      cancel = true;
      dispose?.();
    };
  }, [role]);
  return (
    <button
      type="button"
      className="toolkit"
      aria-label="Rotate the 3D maintenance toolkit"
      disabled={!interactive}
      title={interactive ? "Click to rotate" : undefined}
    >
      <img src={"/" + role + "-tools.webp"} alt="" />
      <canvas key={role} ref={ref} aria-hidden="true" />
    </button>
  );
}
export function Popup({ title, children, close }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (
          e.target === ref.current &&
          e.clientX < ref.current.getBoundingClientRect().left
        )
          close();
      }}
    >
      <div className="flex justify-between items-center gap-3 mb-5">
        <h2>{title}</h2>
        <button className="round" aria-label="Close" onClick={close}>
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
const guides = {
  student: [
    [
      "How do I report a problem?",
      "Choose New complaint. Add a short title, the right block and room, a category and a priority. Add a photo if it helps the team find the issue.",
    ],
    [
      "What should I mark as high priority?",
      "Choose High for urgent damage or a serious disruption. For immediate danger, move to safety and contact campus security directly.",
    ],
    [
      "Can I remove a complaint?",
      "You can delete your own complaint while it is Open. Once work starts, speak to the warden about any changes.",
    ],
    [
      "How do I confirm a repair?",
      "Open a Fixed complaint and choose Rate & confirm. You can submit a rating only once.",
    ],
  ],
  staff: [
    [
      "Where are new jobs?",
      "Your queue contains jobs the warden assigned to you. Choose In Progress to see unfinished repairs.",
    ],
    [
      "How do I finish a job?",
      "Choose Mark fixed, describe the work and submit. The student can now confirm the repair.",
    ],
    [
      "What if I need another technician?",
      "Contact the warden to reassign the job. Leave it In Progress until the work is complete.",
    ],
  ],
  warden: [
    [
      "How do I assign a repair?",
      "Choose a technician from the staff list on a complaint. This moves an open issue to In Progress. Reassign it before it is fixed if the team changes.",
    ],
    [
      "What counts as fixed?",
      "Record a note describing the completed repair. Fixed is final, and the student can then review the work.",
    ],
    [
      "How do I compare resolution times?",
      "Analytics shows hours from submission to completion. Unresolved tickets are excluded. The ratings section counts only submitted reviews.",
    ],
  ],
};
export function Guide({ role = "student" }) {
  return (
    <div className="guides">
      {guides[role].map(([q, a]) => (
        <details key={q}>
          <summary>
            {q}
            <Plus size={18} />
          </summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}
export function Top({ user, logout }) {
  const hub = useHub();
  const [panel, set] = useState("");
  const path = useLocation();
  const home = "/" + user.role;
  const analytics = path.pathname.endsWith("analytics");
  const admin = user.role === "warden";
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
  return (
    <header>
      <div className="wrap top">
        <Brand />
        <nav>
          <Link
            className={!analytics && !path.hash ? "active" : ""}
            to={home}
            onClick={() => scrollTo(0, 0)}
          >
            <LayoutGrid />
            {t("Overview")}
          </Link>
          <Link className={path.hash ? "active" : ""} to={home + "#tickets"}>
            <Ticket />
            {t(
              admin
                ? "Complaints"
                : user.role === "staff"
                  ? "My tasks"
                  : "My complaints",
            )}
          </Link>
          {admin && (
            <NavLink to="/warden/analytics">
              <ChartColumn />
              {t("Analytics")}
            </NavLink>
          )}
          <button onClick={() => set("Help desk")}>
            <CircleHelp />
            {t("Help")}
          </button>
        </nav>
        <div className="profile">
          <HubButtons />
          <ThemeSwitch />
          <button onClick={() => set("My profile")}>
            <Face initials={initials} />
            <span>
              {user.name}
              <small>{t(user.role)}</small>
            </span>
            <ChevronDown size={16} />
          </button>
          <button
            title="Sign out"
            aria-label={t("Sign out")}
            className="exit"
            onClick={logout}
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
      {panel && (
        <Popup title={panel} close={() => set("")}>
          {panel === "Help desk" ? (
            <Guide role={t(user.role)} />
          ) : (
            <div className="grid gap-4">
              <h3>{user.name}</h3>
              <button
                className="primary"
                onClick={() => {
                  set("");
                  hub.open("Avatar");
                }}
              >
                {t("Avatar")}
              </button>
              <p>{user.email}</p>
              <p className="capitalize">
                {t(user.role)} ·{" "}
                {user.specialization || "Block " + user.hostelBlock}{" "}
                {user.roomNumber && " / Room " + user.roomNumber}
              </p>
              <button className="primary" onClick={logout}>
                <LogOut />
                Sign out
              </button>
            </div>
          )}
        </Popup>
      )}
    </header>
  );
}
export function Welcome({ user, children, analytics }) {
  const { role } = user;
  return (
    <section className={"welcome " + role}>
      <div className="intro">
        <div className="eyebrow">
          <Building2 size={24} />
          <span className="dot" />
          {analytics ? t("Analytics") : t(role) + " " + t("Dashboard")}
        </div>
        <h1>
          {analytics ? (
            t("Repair analytics")
          ) : (
            <>
              {t("Welcome")}, {user.name.split(" ")[0]}!
            </>
          )}
          <span className="rays" aria-hidden="true" />
        </h1>
        <p>
          {analytics
            ? t("Repair times, ratings and trends across all hostel blocks.")
            : role === "student"
              ? t("Got a hostel issue? Let’s get it sorted.")
              : role === "warden"
                ? t("Assign repairs and keep every block running.")
                : t("Your assigned repairs, ready for action.")}
        </p>
        {children}
      </div>
      <div className="art">
        <Toolkit role={role} />
      </div>
    </section>
  );
}
export function AuthPage({ children, register, role }) {
  const [tab, set] = useState("student");
  return (
    <>
      <header>
        <div className="wrap top public">
          <Brand />
          <nav>
            <a href="#how">{t("How it works")}</a>
            <a href="#faq">{t("FAQs")}</a>
          </nav>
          <Language />
          <ThemeSwitch />
          {(register || role === "student") && (
            <Link className="headerCta" to={register ? "/login" : "/register"}>
              {t(register ? "Sign in" : "Student signup")}
              <ArrowUpRight size={17} />
            </Link>
          )}
        </div>
      </header>
      <main className="wrap landing">
        <section className="entry access">
          <div className="pitch">
            <div className="orbit" aria-hidden="true" />
            <div className="eyebrow">
              <Building2 size={24} />
              <span className="dot" />
              {t("Hostel maintenance")}
            </div>
            <h1>
              Hostel fixes.
              <br />
              <em>Sorted.</em>
            </h1>
            <p>
              {register
                ? t("Join your hostel’s repair desk with your room details.")
                : role === "student"
                  ? t("Report an issue, follow the repair and rate the fix.")
                  : role === "staff"
                    ? t(
                        "Find your assigned rooms and record completed repairs.",
                      )
                    : t(
                        "Coordinate your team and track repairs across every block.",
                      )}
            </p>
            <div className="art">
              <span className="floatTag">
                <Wrench size={16} /> Maintenance
              </span>
              <span className="floatTag done">
                <Check size={16} /> Fixed
              </span>
              <Toolkit role={role} />
            </div>
          </div>
          {children}
        </section>
        <section id="how" className="how">
          <h2>
            {t("How it works")} <Sparkles size={26} />
          </h2>
          <div className="roleCards">
            {[
              ["student", GraduationCap, "Students", "Report an issue"],
              ["staff", Wrench, "Staff", "Get to work"],
              ["warden", ShieldCheck, "Wardens", "Manage repairs"],
            ].map(([role, Icon, name, subtitle]) => (
              <button
                key={role}
                onClick={() => set(role)}
                aria-pressed={tab === role}
              >
                <Icon size={29} />
                <span>
                  {name}
                  <small>{subtitle}</small>
                </span>
                {tab === role ? <Check /> : <ArrowDownRight />}
              </button>
            ))}
          </div>
          <div className="steps" key={tab}>
            {{
              student: [
                "Tell us what broke and where.",
                "Follow the status as staff get to work.",
                "Check the fix and leave a star rating.",
              ],
              staff: [
                "Open your assigned task queue.",
                "Check room details and photos.",
                "Record the repair and mark it fixed.",
              ],
              warden: [
                "Filter complaints by block and priority.",
                "Match each job with a technician.",
                "Compare repair times and ratings.",
              ],
            }[tab].map((s, i) => (
              <p key={i}>
                <b>0{i + 1}</b>
                {s}
              </p>
            ))}
          </div>
        </section>
        <Services />
        <section id="faq" className="faq">
          <div>
            <h2>Questions?</h2>
            <p className="capitalize">{tab} guide</p>
          </div>
          <Guide key={tab} role={tab} />
        </section>
      </main>
      <Footer />
    </>
  );
}
export function Footer() {
  return (
    <footer className="wrap">
      <Brand />
      <span>{t("Hostel maintenance")}</span>
      <button onClick={() => scrollTo(0, 0)}>Back to top ↑</button>
    </footer>
  );
}
