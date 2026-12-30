import StaffDirectory from "./StaffDirectory";
import { t } from "./language";
import { useHub, Launcher, TicketActions, Counter } from "./Hub";
import { services, Services } from "./Services";
import { Guide, Popup, Welcome } from "./Campus";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  ChevronDown,
  Flag,
  UserRound,
  SlidersHorizontal,
  Bookmark,
  RefreshCw,
  MapPin,
  BookOpen,
  Users,
  Siren,
  ChartColumn,
  Zap,
  Lightbulb,
} from "lucide-react";
import React, { useState, useEffect, useRef } from "react";
import {
  Plus,
  Search,
  Trash2,
  Star,
  UploadCloud,
  X,
  Clock3,
  Wrench,
  CircleCheck,
  Image,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { api, errorText, statuses } from "./api";
const categories = services.map((s) => s.name),
  priorities = ["Low", "Medium", "High"];
const options = (values) =>
  values.map((v) => (
    <option key={v} value={v}>
      {t(v)}
    </option>
  ));
function PhotoInput({ onChange }) {
  const [url, setUrl] = useState(""),
    [error, setError] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  function pick(file) {
    const invalid =
      file &&
      (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 2097152);
    onChange(invalid ? null : file);
    setError(invalid ? "Choose a JPEG, PNG or WebP up to 2 MB." : "");
    setUrl(file && !invalid ? URL.createObjectURL(file) : "");
  }
  return (
    <div>
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files[0]);
        }}
      >
        <input
          type="file"
          className="sr-only"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => pick(e.target.files[0])}
        />
        {url ? (
          <img className="max-h-36" src={url} alt="Photo preview" />
        ) : (
          <>
            <UploadCloud />
            Drop or select a photo (optional)
            <p className="text-xs">JPEG, PNG or WebP · Up to 2 MB</p>
          </>
        )}
      </label>
      {url && (
        <button type="button" onClick={() => pick(null)}>
          Remove photo
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function Modal({ mode, category, c, close, save, busy, user, error }) {
  const ref = useRef(),
    [file, setFile] = useState(),
    [rating, setRating] = useState(0);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  const hub = useHub();
  const [duplicate, flag] = useState(null);
  function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (mode === "New complaint") {
      const same = (key, v) =>
        form.get(key).trim().toLowerCase() === v.trim().toLowerCase();
      const match = hub.tickets.find(
        (x) =>
          x.status !== "Fixed" &&
          same("roomNumber", x.roomNumber) &&
          same("hostelBlock", x.hostelBlock) &&
          same("category", x.category),
      );
      if (match && !duplicate) {
        flag(match);
        return;
      }
      if (file) form.set("photo", file);
      return save(api.post("/complaints", form));
    }
    const url = "/complaints/" + c._id;
    if (mode === "Delete complaint") return save(api.delete(url));
    if (mode === "Confirm repair")
      return save(api.patch(url + "/rate", { rating }));
    return save(
      api.patch(url + "/status", {
        status: c.status === "Open" ? "In Progress" : "Fixed",
        ...Object.fromEntries(form),
      }),
    );
  }
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="flex items-center justify-between mb-5">
        <h2>{t(mode)}</h2>
        <button disabled={busy} onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      {mode === "Photo" ? (
        <img className="max-h-[70vh] mx-auto" src={c.imageUrl} alt={c.title} />
      ) : (
        <form
          onChange={() => flag(null)}
          onSubmit={submit}
          className="grid gap-4"
        >
          {c && <b>{c.title}</b>}
          {mode === "New complaint" ? (
            <>
              <label>
                {t("Title")}
                <input
                  required
                  maxLength={100}
                  name="title"
                  placeholder={t("What needs fixing?")}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  {t("Category")}
                  <select name="category" defaultValue={category}>
                    {options(categories)}
                  </select>
                </label>
                <label>
                  {t("Priority")}
                  <select name="priority" defaultValue="Medium">
                    {options(priorities)}
                  </select>
                </label>
                <label>
                  {t("Hostel block")}
                  <input
                    required
                    name="hostelBlock"
                    maxLength={30}
                    defaultValue={user.hostelBlock}
                  />
                </label>
                <label>
                  {t("Room number")}
                  <input
                    required
                    name="roomNumber"
                    maxLength={20}
                    defaultValue={user.roomNumber}
                  />
                </label>
              </div>
              <label>
                {t("Description")}
                <textarea
                  required
                  name="description"
                  rows={3}
                  maxLength={3000}
                />
              </label>
              <PhotoInput onChange={setFile} />
            </>
          ) : mode === "Delete complaint" ? (
            <p>This permanently removes the complaint and its photo.</p>
          ) : mode === "Confirm repair" ? (
            <>
              <p>Rate the repair. Your rating is final.</p>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    aria-label={n + " stars"}
                    type="button"
                    onClick={() => setRating(n)}
                  >
                    <Star
                      size={30}
                      color="#da920d"
                      fill={n <= rating ? "#ffbf40" : "none"}
                    />
                  </button>
                ))}
              </div>
            </>
          ) : c.status === "Open" ? (
            <p>Move this complaint to In Progress?</p>
          ) : (
            <label>
              {t("Resolution note")}
              <textarea
                name="resolutionNote"
                rows={4}
                maxLength={1500}
                required
                placeholder="Describe the completed work"
              />
            </label>
          )}
          {duplicate && (
            <div className="record unseen" role="alert">
              <b>{t("Possible duplicate")}</b>
              <p>
                {duplicate.title} · {t(duplicate.status)}
              </p>
              <small>
                {t(
                  "Same room and category. Submit only if this is a different issue.",
                )}
              </small>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            disabled={busy || (mode === "Confirm repair" && !rating)}
            className={
              "primary " + (mode === "Delete complaint" ? "danger" : "")
            }
          >
            {busy
              ? "Saving…"
              : mode === "New complaint"
                ? duplicate
                  ? t("Submit anyway")
                  : t("Submit complaint")
                : t(mode)}
          </button>
        </form>
      )}
    </dialog>
  );
}
export default function Board({ user }) {
  const hub = useHub();
  const [success, celebrate] = useState(null);
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => celebrate(null), 6000);
    return () => clearTimeout(timer);
  }, [success]);
  const admin = user.role === "warden",
    student = user.role === "student";
  const [params, setParams] = useState({ page: 1 }),
    [data, setData] = useState(),
    [staff, setStaff] = useState([]),
    [modal, setModal] = useState(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [version, refresh] = useState(0),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const [list, team] = await Promise.all([
          api.get(
            "/complaints" + (admin ? "" : student ? "/my" : "/assigned"),
            { params },
          ),
          admin && api.get("/users/staff"),
        ]);
        if (!active) return;
        if (!list.data.items.length && params.page > 1) {
          setParams({ ...params, page: 1 });
          return;
        }
        setData(list.data);
        if (team) setStaff(team.data);
      } catch (err) {
        if (active) {
          setData(null);
          setError(errorText(err));
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [params, version]);
  function open(mode, c, category) {
    if (mode === "New complaint") hub.sync();
    setError("");
    setNotice("");
    setModal({ mode, c, category });
  }
  async function save(request) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await request;
      setNotice(result.data?.warning || "Changes saved.");
      hub.sync();
      if (modal?.mode === "New complaint") {
        setParams({ page: 1 });
        celebrate(result.data.complaint);
      }
      setModal(null);
      refresh((v) => v + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  function filter(key, value) {
    setParams({ ...params, [key]: value || undefined, page: 1 });
    setError("");
  }
  const navigate = useNavigate();
  function assignSelect(c) {
    return (
      <select
        disabled={busy}
        aria-label={"Assign " + c.title}
        value={c.assignedTo?._id || ""}
        onChange={(e) =>
          save(
            api.patch("/complaints/" + c._id + "/assign", {
              staffId: e.target.value,
            }),
          )
        }
      >
        <option disabled value="">
          {t("Assign staff")}
        </option>
        {staff.map((s) => (
          <option key={s._id} value={s._id}>
            {s.name} · {s.specialization}
          </option>
        ))}
      </select>
    );
  }
  const [filters, toggle] = useState(false),
    [expanded, expand] = useState(""),
    [box, setBox] = useState("");
  const storageKey = "resolv-view-" + user.id;
  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey));
    } catch {
      return null;
    }
  });
  function saveView(view) {
    try {
      if (view) localStorage.setItem(storageKey, JSON.stringify(view));
      else localStorage.removeItem(storageKey);
      setSaved(view);
      setNotice(
        view ? "Filter saved on this device." : "Saved filter removed.",
      );
    } catch {
      setError("Browser storage unavailable.");
    }
  }
  const current = useLocation();
  const tickets = () =>
    document.getElementById("tickets")?.scrollIntoView({ block: "start" });
  useEffect(() => {
    if (current.hash === "#tickets") tickets();
  }, [current]);
  function focus(values) {
    setParams({ page: 1, ...values });
    setNotice("");
    setError("");
    setBox("");
    toggle(false);
    requestAnimationFrame(tickets);
  }
  const shortcuts = student
    ? [
        [Star, "Rate repairs", () => focus({ status: "Fixed" })],
        [MapPin, "Room details", () => setBox("Room details")],
        [BookOpen, "Reporting guide", () => setBox("Reporting guide")],
      ]
    : admin
      ? [
          [Plus, "Add staff", () => setBox("Add staff")],
          [Users, "Staff directory", () => setBox("Staff directory")],
          [Siren, "High priority", () => focus({ priority: "High" })],
          [ChartColumn, "Analytics", () => navigate("/warden/analytics")],
        ]
      : [
          [
            Siren,
            "Urgent repairs",
            () => focus({ priority: "High", status: "In Progress" }),
          ],
          [CircleCheck, "Completed jobs", () => focus({ status: "Fixed" })],
          [BookOpen, "Repair guide", () => setBox("Repair guide")],
        ];
  const selected = Object.entries(params).filter(
    ([key, v]) => !["page", "search"].includes(key) && v,
  );
  const label = student
    ? "My complaints"
    : admin
      ? "All complaints"
      : "My tasks";
  return (
    <>
      <Welcome user={user}>
        {student ? (
          <button className="primary" onClick={() => open("New complaint")}>
            <Plus size={20} strokeWidth={2.7} />
            {t("New complaint")}
          </button>
        ) : admin ? (
          <button className="primary" onClick={() => focus({ status: "Open" })}>
            {t("View open complaints")} <ArrowUpRight size={20} />
          </button>
        ) : (
          <button
            className="primary"
            onClick={() => focus({ status: "In Progress" })}
          >
            {t("View active jobs")} <ArrowUpRight size={20} />
          </button>
        )}
      </Welcome>
      <Launcher />
      {success && (
        <div className="celebrate" role="status">
          <CircleCheck />
          {t("Complaint submitted")}
          <button aria-label="Close" onClick={() => celebrate(null)}>
            <X />
          </button>
        </div>
      )}
      <div className="stats">
        {statuses.map((s, i) => {
          const Icon = [Clock3, Wrench, CircleCheck][i];
          return (
            <button
              key={s}
              className={"metric m" + i}
              aria-pressed={params.status === s}
              onClick={() =>
                focus({ status: params.status === s ? undefined : s })
              }
            >
              <span className="statIcon">
                <Icon size={26} strokeWidth={2.4} />
              </span>
              <span className="statLabel">
                {t(s)}
                <strong>
                  <Counter value={data?.counts[i]} />
                </strong>
              </span>
              <ArrowUpRight className="statArrow" size={22} />
            </button>
          );
        })}
      </div>
      <div className="dashGrid" id="tickets">
        <section className="panel inbox">
          <div className="inboxHead">
            <h2>
              {t(label)} <span>{data?.total ?? "–"}</span>
            </h2>
            <div className="searchBox">
              <div className="field">
                <Search />
                <input
                  type="search"
                  aria-label="Search"
                  placeholder={t("Search…")}
                  maxLength={100}
                  value={params.search || ""}
                  onChange={(e) => filter("search", e.target.value)}
                />
              </div>
              <button
                className="filterBtn"
                aria-expanded={filters}
                onClick={() => toggle(!filters)}
              >
                <SlidersHorizontal size={16} />
                {t("Filters")} {selected.length || ""}
              </button>
            </div>
          </div>
          <div className="queueBar">
            <button
              disabled={loading}
              onClick={() => {
                setError("");
                refresh((v) => v + 1);
              }}
            >
              <RefreshCw size={15} />
              {loading ? "Updating…" : t("Refresh")}
            </button>
            {saved && (
              <>
                <button
                  title={Object.values(saved).join(" · ")}
                  onClick={() => focus(saved)}
                >
                  <Bookmark size={15} fill="currentColor" />
                  {t("My filter")}
                </button>
                <button
                  aria-label="Remove saved filter"
                  title="Remove saved filter"
                  onClick={() => saveView(null)}
                >
                  <X size={15} />
                </button>
              </>
            )}
            {selected.length > 0 && (
              <button onClick={() => saveView(Object.fromEntries(selected))}>
                <Bookmark size={15} />
                {saved ? t("Replace filter") : t("Save filter")}
              </button>
            )}
          </div>
          {filters && (
            <div className="flex gap-2 flex-wrap px-5 pb-4">
              {Object.entries({
                status: statuses,
                category: categories,
                priority: priorities,
                ...(admin ? { block: data?.blocks || [] } : {}),
              }).map(([key, values]) => (
                <select
                  className="filter"
                  key={key}
                  aria-label={key}
                  value={params[key] || ""}
                  onChange={(e) => filter(key, e.target.value)}
                >
                  <option value="">
                    All{" "}
                    {key === "status"
                      ? "statuses"
                      : key === "category"
                        ? "categories"
                        : key === "priority"
                          ? "priorities"
                          : "blocks"}
                  </option>
                  {options(values)}
                </select>
              ))}
              <button
                className="px-2"
                onClick={() => {
                  setParams({ page: 1 });
                  setError("");
                  setNotice("");
                }}
              >
                {t("Reset")}
              </button>
            </div>
          )}
          {!filters && selected.length > 0 && (
            <div className="chips">
              {selected.map(([key, v]) => (
                <button key={key} onClick={() => filter(key, "")}>
                  {v}
                  <X size={14} />
                </button>
              ))}
            </div>
          )}
          {error && !modal && (
            <p role="alert" className="p-4">
              {error}{" "}
              <button
                onClick={() => {
                  setError("");
                  refresh((v) => v + 1);
                }}
              >
                Retry
              </button>
            </p>
          )}
          {notice && (
            <p role="status" className="bg-teal-50 p-3">
              {notice}
            </p>
          )}
          <div className={"ticketList " + (loading ? "opacity-60" : "")}>
            {data?.items.map((c) => {
              const Icon =
                services.find((s) => s.name === c.category)?.Icon || Wrench;
              const hours = Math.max(
                0,
                Math.floor(
                  (new Date(c.resolvedAt || Date.now()) -
                    new Date(c.createdAt)) /
                    3600000,
                ),
              );
              const duration =
                hours >= 24
                  ? Math.floor(hours / 24) + "d " + (hours % 24) + "h"
                  : hours
                    ? hours + "h"
                    : "<1h";
              const show = expanded === c._id;
              return (
                <article
                  key={c._id}
                  className={"ticket " + (show ? "opened" : "")}
                >
                  <button
                    className="ticketMain"
                    onClick={() => expand(show ? "" : c._id)}
                    aria-expanded={show}
                  >
                    <span
                      className={
                        "typeIcon type" + categories.indexOf(c.category)
                      }
                    >
                      <Icon size={23} />
                    </span>
                    <span className="titleText">
                      <b>{c.title}</b>
                      <small>
                        {t(c.category)} <i />{" "}
                        {admin || !student
                          ? "Block " +
                            c.hostelBlock +
                            " · " +
                            c.roomNumber +
                            " · "
                          : ""}
                        {new Date(c.createdAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}{" "}
                        ·{" "}
                        {c.resolvedAt
                          ? t("Fixed in") + " " + duration
                          : duration + " " + t("elapsed")}
                      </small>
                    </span>
                    <span className={"badge s" + statuses.indexOf(c.status)}>
                      {t(c.status)}
                    </span>
                    <ChevronDown className="chev" size={18} />
                  </button>
                  {!student && !show && (
                    <div className="rowFoot">
                      <span className={"priority " + c.priority}>
                        {t(c.priority)} · {t("Priority")}
                      </span>
                      {admin && c.status !== "Fixed" ? (
                        assignSelect(c)
                      ) : (
                        <b>{c.assignedTo?.name || t("Unassigned")}</b>
                      )}
                    </div>
                  )}
                  {show && (
                    <div className="details">
                      <p className="desc">{c.description}</p>
                      <div className="meta">
                        <span>
                          <MapPin /> Block {c.hostelBlock} · Room {c.roomNumber}
                        </span>
                        <span className={"priority " + c.priority}>
                          <Flag />
                          {t(c.priority)} · {t("Priority")}
                        </span>
                        {!student && (
                          <span>
                            <UserRound />
                            {c.student?.name}
                          </span>
                        )}
                      </div>
                      <button
                        className="timeline"
                        style={{ width: "100%" }}
                        onClick={() => hub.open("Timeline", c)}
                      >
                        {statuses.map((s, i) => (
                          <span
                            key={s}
                            className={
                              statuses.indexOf(c.status) >= i ? "done" : ""
                            }
                          >
                            {t(s)}
                          </span>
                        ))}
                      </button>
                      <TicketActions c={c} />
                      <div className="assigned">
                        <Wrench size={16} />
                        {t("Assigned to")}{" "}
                        {admin && c.status !== "Fixed" ? (
                          assignSelect(c)
                        ) : (
                          <strong>
                            {c.assignedTo?.name || t("Unassigned")}
                          </strong>
                        )}
                      </div>
                      {c.resolutionNote && (
                        <p className="note">
                          <b>
                            Repair note ·{" "}
                            {new Date(c.resolvedAt).toLocaleDateString()}
                          </b>
                          <br />
                          {c.resolutionNote}
                        </p>
                      )}
                      <div className="actionBar">
                        {c.imageUrl && (
                          <button onClick={() => hub.open("Gallery", c)}>
                            <Image size={16} />
                            {t("View photo")}
                          </button>
                        )}
                        {c.rating ? (
                          <span className="text-amber-700">★ {c.rating}/5</span>
                        ) : student && c.status === "Fixed" ? (
                          <button onClick={() => open("Confirm repair", c)}>
                            {t("Rate & confirm")}
                          </button>
                        ) : !student && c.status !== "Fixed" ? (
                          <button
                            onClick={() =>
                              open(
                                c.status === "Open"
                                  ? "Start work"
                                  : "Mark fixed",
                                c,
                              )
                            }
                          >
                            {c.status === "Open"
                              ? t("Start work")
                              : t("Mark fixed")}
                          </button>
                        ) : null}
                        {(admin || (student && c.status === "Open")) && (
                          <button
                            className="text-rose-600"
                            aria-label={"Delete " + c.title}
                            onClick={() => open("Delete complaint", c)}
                          >
                            <Trash2 size={17} />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          {!data?.items.length && (
            <p className="text-center p-8">
              {loading
                ? "Loading…"
                : error
                  ? "List unavailable"
                  : "No matching complaints."}
            </p>
          )}
          {data && (
            <div className="flex items-center justify-end gap-3 p-4">
              <p>
                {data.total} results · Page {params.page}
              </p>
              {[-1, 1].map((delta) => (
                <button
                  key={delta}
                  className="outlineBtn"
                  aria-label={delta < 0 ? "Previous page" : "Next page"}
                  disabled={
                    loading ||
                    (delta < 0
                      ? params.page === 1
                      : params.page * data.limit >= data.total)
                  }
                  onClick={() =>
                    setParams({ ...params, page: params.page + delta })
                  }
                >
                  {delta < 0 ? <ChevronLeft /> : <ChevronRight />}
                </button>
              ))}
            </div>
          )}
        </section>
        <aside>
          <Services
            student={student}
            selected={params.category}
            select={(category) =>
              student
                ? open("New complaint", undefined, category)
                : focus({
                    ...params,
                    category:
                      params.category === category ? undefined : category,
                  })
            }
          />
          <section className="panel shortcuts">
            <h2>
              {t("Quick links")} <Zap size={22} fill="#ffdf44" />
            </h2>
            {shortcuts.map(([Icon, title, run]) => (
              <button key={title} onClick={run}>
                <span>
                  <Icon size={19} />
                </span>
                {t(title)}
                <ArrowUpRight size={18} />
              </button>
            ))}
          </section>
          <button className="tip" onClick={() => setBox("Campus tips")}>
            <Lightbulb />
            <b>Campus tip</b>
            <ArrowUpRight />
            <p>
              {student
                ? "Add a photo so staff can spot the issue faster."
                : admin
                  ? "Filter by block to group repairs in the same building."
                  : "Check room details before heading out."}
            </p>
          </button>
        </aside>
      </div>
      {box && (
        <Popup title={t(box)} close={() => setBox("")}>
          {admin && ["Staff directory", "Add staff"].includes(box) ? (
            <StaffDirectory
              staff={staff}
              start={box === "Add staff"}
              created={(member) => {
                setStaff((old) => [
                  member,
                  ...old.filter((x) => x._id !== member._id),
                ]);
                refresh((v) => v + 1);
              }}
            />
          ) : box === "Room details" ? (
            <div className="room">
              <MapPin size={30} />
              <h2>
                Block {user.hostelBlock} · Room {user.roomNumber}
              </h2>
              <p>{user.name}</p>
              <p>{user.email}</p>
              <button
                className="primary"
                onClick={() => {
                  setBox("");
                  open("New complaint");
                }}
              >
                <Plus />
                {t("New complaint")}
              </button>
            </div>
          ) : (
            <Guide role={user.role} />
          )}
        </Popup>
      )}
      {modal && (
        <Modal
          {...modal}
          close={() => {
            setModal(null);
            setError("");
          }}
          {...{ busy, user, error, save }}
        />
      )}
    </>
  );
}
