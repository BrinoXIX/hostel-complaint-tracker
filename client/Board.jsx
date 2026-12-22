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
const categories = [
    "Wi-Fi",
    "Electricity",
    "Plumbing",
    "Furniture",
    "Cleaning",
    "Other",
  ],
  priorities = ["Low", "Medium", "High"];
const options = (values) => values.map((v) => <option key={v}>{v}</option>);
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
function Modal({ mode, c, close, save, busy, user, error }) {
  const ref = useRef(),
    [file, setFile] = useState(),
    [rating, setRating] = useState(0);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (mode === "New complaint") {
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
        <h2>{mode}</h2>
        <button disabled={busy} onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      {mode === "Photo" ? (
        <img className="max-h-[70vh] mx-auto" src={c.imageUrl} alt={c.title} />
      ) : (
        <form onSubmit={submit} className="grid gap-4">
          {c && <b>{c.title}</b>}
          {mode === "New complaint" ? (
            <>
              <label>
                Title
                <input
                  required
                  maxLength={100}
                  name="title"
                  placeholder="What needs fixing?"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  Category<select name="category">{options(categories)}</select>
                </label>
                <label>
                  Priority
                  <select name="priority" defaultValue="Medium">
                    {options(priorities)}
                  </select>
                </label>
                <label>
                  Hostel block
                  <input
                    required
                    name="hostelBlock"
                    maxLength={30}
                    defaultValue={user.hostelBlock}
                  />
                </label>
                <label>
                  Room number
                  <input
                    required
                    name="roomNumber"
                    maxLength={20}
                    defaultValue={user.roomNumber}
                  />
                </label>
              </div>
              <label>
                Description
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
              Resolution note
              <textarea
                name="resolutionNote"
                rows={4}
                maxLength={1500}
                required
                placeholder="Describe the completed work"
              />
            </label>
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
                ? "Submit complaint"
                : mode}
          </button>
        </form>
      )}
    </dialog>
  );
}
export default function Board({ user }) {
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
  function open(mode, c) {
    setError("");
    setNotice("");
    setModal({ mode, c });
  }
  async function save(request) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await request;
      setNotice(result.data?.warning || "Changes saved.");
      if (modal?.mode === "New complaint") setParams({ page: 1 });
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
  return (
    <>
      <div className="flex justify-between items-center flex-wrap gap-3 mb-6">
        <h1>
          {student
            ? "My complaints"
            : admin
              ? "All complaints"
              : "My task queue"}
        </h1>
        {student && (
          <button className="primary" onClick={() => open("New complaint")}>
            <Plus size={18} />
            New complaint
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-3 mb-6">
        {statuses.map((s, i) => {
          const Icon = [Clock3, Wrench, CircleCheck][i];
          return (
            <button
              key={s}
              className={
                "panel metric " +
                (params.status === s ? "ring-2 ring-teal-600" : "")
              }
              onClick={() => filter("status", params.status === s ? "" : s)}
            >
              <span className={"badge s" + i}>
                <Icon />
              </span>
              <div>
                {s}
                <strong>{data?.counts[i] ?? "—"}</strong>
              </div>
            </button>
          );
        })}
      </div>
      <section className="panel overflow-hidden">
        <div className="flex gap-2 flex-wrap p-4">
          <div className="field grow min-w-44">
            <Search />
            <input
              aria-label="Search"
              placeholder="Search title or room"
              maxLength={100}
              value={params.search || ""}
              onChange={(e) => filter("search", e.target.value)}
            />
          </div>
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
            Reset
          </button>
        </div>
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
        <table className={loading ? "opacity-60" : ""}>
          <thead>
            <tr>
              {[
                "Complaint",
                "Location",
                "Priority",
                "Status",
                "Assigned to",
                "Actions",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data?.items.map((c) => (
              <tr key={c._id}>
                <td>
                  <small>
                    {c.category} ·{" "}
                    {new Date(c.createdAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </small>
                  <b className="block my-1">{c.title}</b>
                  <p>{c.description}</p>
                  {c.imageUrl && (
                    <button className="mt-2" onClick={() => open("Photo", c)}>
                      <Image size={15} />
                      View photo
                    </button>
                  )}
                  {c.resolutionNote && (
                    <p className="mt-2 text-teal-800">
                      Fixed · {new Date(c.resolvedAt).toLocaleDateString()} —{" "}
                      {c.resolutionNote}
                    </p>
                  )}
                </td>
                <td>
                  Block {c.hostelBlock} · Room {c.roomNumber}
                  {!student && <p>{c.student?.name}</p>}
                </td>
                <td>
                  <span
                    className={c.priority === "High" ? "text-rose-700" : ""}
                  >
                    {c.priority} <span className="md:hidden">priority</span>
                  </span>
                </td>
                <td>
                  <span className={"badge s" + statuses.indexOf(c.status)}>
                    {c.status}
                  </span>
                </td>
                <td>
                  {admin && c.status !== "Fixed" ? (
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
                        Assign staff
                      </option>
                      {staff.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name} · {s.specialization}
                        </option>
                      ))}
                    </select>
                  ) : (
                    c.assignedTo?.name || "Unassigned"
                  )}
                </td>
                <td>
                  <div className="flex items-center gap-3 flex-wrap">
                    {c.rating ? (
                      <span className="text-amber-700">★ {c.rating}/5</span>
                    ) : student && c.status === "Fixed" ? (
                      <button onClick={() => open("Confirm repair", c)}>
                        Rate &amp; confirm
                      </button>
                    ) : !student && c.status !== "Fixed" ? (
                      <button
                        onClick={() =>
                          open(
                            c.status === "Open" ? "Start work" : "Mark fixed",
                            c,
                          )
                        }
                      >
                        {c.status === "Open" ? "Start work" : "Mark fixed"}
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
