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
  NavLink,
} from "react-router-dom";
import {
  Building2,
  ArrowRight,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  GraduationCap,
  ShieldCheck,
  Wrench,
  LogOut,
  ClipboardList,
  ChartColumn,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import Board from "./Board";
import { api, errorText } from "./api";
const Analytics = lazy(() => import("./Analytics"));
const AuthContext = createContext();
const demo =
  import.meta.env.VITE_DEMO === "true" ||
  (import.meta.env.DEV && import.meta.env.VITE_DEMO !== "false");
function Brand() {
  return (
    <div className="flex items-center gap-2.5 font-bold text-[23px] tracking-tight">
      <span className="logo">
        <Building2 size={25} />
      </span>
      HostelCare
    </div>
  );
}
function Auth({ register = false }) {
  const { user, setUser } = useContext(AuthContext);
  const [show, toggle] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  if (user) return <Navigate to={"/" + user.role} replace />;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(
        register ? "/auth/register" : "/auth/login",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      localStorage.setItem("token", data.token);
      setUser(data.user);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="sky">
      <div className="w-full max-w-[436px]">
        <div className="flex flex-col items-center mb-6 gap-2">
          <Brand />
          <p className="text-center text-sm">
            Hostel Complaint &amp; Maintenance Tracker
          </p>
        </div>
        <section className="panel auth">
          <h1>{register ? "Student registration" : "Welcome back"}</h1>
          <p className="mt-1 mb-6">
            {register
              ? "Create your hostel account."
              : "Sign in to your account to continue."}
          </p>
          <form onSubmit={submit} className="grid gap-4">
            {register && (
              <>
                <label>
                  Full name
                  <input name="name" required maxLength={80} />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    Hostel block
                    <input name="hostelBlock" required maxLength={30} />
                  </label>
                  <label>
                    Room number
                    <input name="roomNumber" required maxLength={20} />
                  </label>
                </div>
              </>
            )}
            <label>
              Email address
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
              Password
              <div className="field">
                <LockKeyhole />
                <input
                  autoComplete={register ? "new-password" : "current-password"}
                  type={show ? "text" : "password"}
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    register ? "At least 8 characters" : "Enter your password"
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
              {busy ? "Please wait…" : register ? "Create account" : "Sign in"}{" "}
              <ArrowRight size={18} />
            </button>
          </form>
          <p className="text-center mt-5">
            {register ? "Already registered?" : "New student?"}{" "}
            <Link to={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create an account"}
            </Link>
          </p>
          {demo && (
            <div className="demo">
              <div className="flex items-center gap-3 mb-3">
                <hr />
                Demo accounts
                <hr />
              </div>
              {register ? (
                <p>student1@campus.edu</p>
              ) : (
                <div className="flex gap-2">
                  {[
                    ["Student", GraduationCap, "student1"],
                    ["Warden", ShieldCheck, "warden"],
                    ["Staff", Wrench, "staff1"],
                  ].map(([name, Icon, key]) => (
                    <button
                      key={key}
                      title={key + "@campus.edu"}
                      onClick={() => {
                        setEmail(key + "@campus.edu");
                        setPassword("Campus@123");
                        setError("");
                      }}
                    >
                      <Icon size={17} />
                      {name}
                    </button>
                  ))}
                </div>
              )}
              <p className="text-xs mt-3">
                {register ? "Demo password" : "Select a role to autofill"} ·{" "}
                <code>Campus@123</code>
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
function ProtectedRoute({ role, analytics }) {
  const { user, setUser } = useContext(AuthContext);
  if (!user) return <Navigate to="/login" replace />;
  if (role !== user.role) return <Navigate to={"/" + user.role} replace />;
  return (
    <>
      <header>
        <div className="wrap flex items-center gap-5 flex-wrap py-4">
          <Brand />
          {role === "warden" && (
            <nav className="flex gap-5 max-sm:order-last">
              <NavLink end to="/warden">
                <ClipboardList />
                Complaints
              </NavLink>
              <NavLink to="/warden/analytics">
                <ChartColumn />
                Analytics
              </NavLink>
            </nav>
          )}
          <div className="ml-auto flex gap-3 items-center">
            <div className="text-right">
              <b>{user.name}</b>
              <p className="text-xs capitalize">
                {role}{" "}
                {role === "student"
                  ? " · " + user.hostelBlock + " / " + user.roomNumber
                  : user.specialization}
              </p>
            </div>
            <button
              className="outlineBtn"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => {
                localStorage.removeItem("token");
                setUser(null);
              }}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap py-9">
        <Suspense fallback="Loading…">
          {analytics ? <Analytics /> : <Board key={user.id} user={user} />}
        </Suspense>
      </main>
    </>
  );
}
function App() {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(!!localStorage.token);
  useEffect(() => {
    if (localStorage.token)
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
  <BrowserRouter
    future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
  >
    <App />
  </BrowserRouter>,
);
