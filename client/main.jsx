import { t } from "./language";
import { Workspace } from "./Hub";
import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  GraduationCap,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/archivo";
import "./style.css";
import "./resolv.css";
import "./workspace.css";
import { AuthPage, Top, Footer } from "./Campus";
import Board from "./Board";
import { api, errorText } from "./api";
const Analytics = lazy(() => import("./Analytics"));
const AuthContext = createContext();
const demo =
  import.meta.env.VITE_DEMO === "true" ||
  (import.meta.env.DEV && import.meta.env.VITE_DEMO !== "false");
function Auth({ register = false }) {
  const { user, setUser } = useContext(AuthContext);
  const [show, toggle] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [reference, setReference] = useState("");
  const [pending, setPending] = useState(null),
    [code, setCode] = useState(""),
    [wait, setWait] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  const [params, setParams] = useSearchParams();
  const role = ["student", "staff", "warden"].includes(params.get("role"))
    ? params.get("role")
    : "student";
  const restricted = register && role !== "student";
  function choose(next) {
    if (busy || next === role) return;
    setParams({ role: next }, { replace: true });
    setError("");
    setPassword("");
    setEmail("");
    toggle(false);
  }
  if (user) return <Navigate to={"/" + user.role} replace />;
  if (restricted) return <Navigate to={"/login?role=" + role} replace />;
  async function submit(e, resend = false) {
    e.preventDefault();
    if (restricted || busy) return;
    setBusy(true);
    setError("");
    try {
      const details = pending || {
        ...Object.fromEntries(new FormData(e.currentTarget)),
        role,
      };
      const { data } = await api.post(
        register ? "/auth/register" : "/auth/login",
        pending && !resend ? { ...details, code } : details,
      );
      if (data.verificationRequired) {
        setReference(data.reference || "");
        setPending(details);
        setWait(60);
        setCode("");
        return;
      }
      if (data.user.role !== role) {
        setError("Select the sign-in tab for your account.");
        return;
      }
      sessionStorage.setItem("token", data.token);
      setUser(data.user);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  if (pending)
    return (
      <AuthPage register role="student">
        <section className="panel auth" id="account">
          <h1>{t("Check your email")}</h1>
          <p className="portalIntro break-words" role="status">
            We sent a six-digit code to <strong>{pending.email}</strong>. It
            expires in 10 minutes. Requesting another code cancels the previous
            one.
          </p>
          <div
            className="mb-5 rounded-xl p-4 text-sm"
            style={{ background: "var(--tint)" }}
            aria-live="polite"
          >
            {reference && (
              <div className="mb-1">
                Look for <strong>{reference}</strong> in the email subject.
              </div>
            )}
            Check Spam or Junk if you don’t see the newest message.
          </div>
          <form className="grid gap-4" onSubmit={submit}>
            <label>
              {t("Verification code")}
              <input
                autoFocus
                autoComplete="one-time-code"
                inputMode="numeric"
                required
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="text-center text-2xl tracking-[.3em]"
                placeholder="000000"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy || code.length !== 6}>
              {busy ? "Please wait…" : t("Verify and continue")}
            </button>
            <button
              type="button"
              disabled={busy || wait > 0}
              onClick={(e) => submit(e, true)}
            >
              {wait ? "Resend in " + wait + "s" : t("Resend code")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setPending(null);
                setError("");
                setCode("");
              }}
            >
              {t("Edit registration")}
            </button>
          </form>
        </section>
      </AuthPage>
    );
  return (
    <AuthPage register={register} role={role}>
      <section className="panel auth" id="account">
        <h1>{t(register ? "Student registration" : "Welcome back")}</h1>
        {!register && (
          <div className="portals" role="group" aria-label="Account type">
            {[
              [GraduationCap, "student"],
              [Wrench, "staff"],
              [ShieldCheck, "warden"],
            ].map(([Icon, value]) => (
              <button
                key={value}
                type="button"
                disabled={busy}
                aria-pressed={role === value}
                onClick={() => choose(value)}
              >
                <Icon size={19} />
                {t(value)}
              </button>
            ))}
          </div>
        )}
        <p className="portalIntro">
          {register
            ? t(
                "Only students can register. Staff and wardens receive accounts from the hostel office.",
              )
            : {
                student: t("Sign in to report and track hostel issues."),
                staff: t("Use your staff account to manage assigned repairs."),
                warden: t(
                  "Use your warden account to oversee campus maintenance.",
                ),
              }[role]}
        </p>
        <form onSubmit={submit} className="grid gap-4">
          {register && (
            <>
              <label>
                {t("Full name")}
                <input name="name" required maxLength={80} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  {t("Hostel block")}
                  <input name="hostelBlock" required maxLength={30} />
                </label>
                <label>
                  {t("Room number")}
                  <input name="roomNumber" required maxLength={20} />
                </label>
              </div>
            </>
          )}
          <label>
            {t("Email address")}
            <div className="field">
              <Mail />
              <input
                autoComplete="email"
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
                required
              />
            </div>
          </label>
          <label>
            {t("Password")}
            <div className="field">
              <LockKeyhole />
              <input
                autoComplete={register ? "new-password" : "current-password"}
                type={show ? "text" : "password"}
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  register
                    ? t("At least 8 characters")
                    : t("Enter your password")
                }
                required
                minLength={8}
              />
              <button
                aria-label={show ? "Hide password" : "Show password"}
                type="button"
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary mt-1" disabled={busy}>
            {busy
              ? "Please wait…"
              : register
                ? t("Send verification code")
                : t("Sign in")}{" "}
            <ArrowRight size={18} />
          </button>
        </form>
        <p className="text-center mt-5">
          {role !== "student" ? (
            "Contact the hostel office for account access."
          ) : register ? (
            <>
              {t("Already registered?")} <Link to="/login">{t("Sign in")}</Link>
            </>
          ) : (
            <>
              {t("New student?")}{" "}
              <Link to="/register">{t("Create an account")}</Link>
            </>
          )}
        </p>
        {demo && !register && (
          <div className="demo">
            <button
              type="button"
              onClick={() => {
                setEmail(
                  {
                    student: "student1",
                    staff: "staff1",
                    warden: "warden",
                  }[role] + "@campus.edu",
                );
                setPassword("Campus@123");
                setError("");
              }}
            >
              Use local {role} demo
            </button>
          </div>
        )}
      </section>
    </AuthPage>
  );
}
function ProtectedRoute({ role, analytics }) {
  const { user, setUser } = useContext(AuthContext);
  if (!user) return <Navigate to="/login" replace />;
  if (role !== user.role) return <Navigate to={"/" + user.role} replace />;
  return (
    <Workspace user={user} key={user.id}>
      <Top
        user={user}
        logout={() => {
          sessionStorage.removeItem("token");
          setUser(null);
        }}
      />
      <main className="wrap py-9">
        <Suspense fallback="Loading…">
          {analytics ? (
            <Analytics user={user} />
          ) : (
            <Board key={user.id} user={user} />
          )}
        </Suspense>
      </main>
      <Footer />
    </Workspace>
  );
}
function App() {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(!!sessionStorage.token);
  useEffect(() => {
    if (sessionStorage.token)
      api
        .get("/auth/me")
        .then((r) => setUser(r.data))
        .catch(() => setUser(null))
        .finally(() => setLoading(false));
  }, []);
  if (loading) return <p className="p-8">Restoring session…</p>;
  return (
    <AuthContext.Provider value={{ user, setUser }}>
      <Routes>
        <Route path="/login" element={<Auth key="login" />} />
        <Route path="/register" element={<Auth key="register" register />} />
        {["warden", "student", "staff"].map((role) => (
          <Route
            key={role}
            path={"/" + role}
            element={<ProtectedRoute role={role} />}
          />
        ))}
        <Route
          path="/warden/analytics"
          element={<ProtectedRoute role="warden" analytics />}
        />
        <Route
          path="*"
          element={<Navigate replace to={user ? "/" + user.role : "/login"} />}
        />
      </Routes>
    </AuthContext.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
