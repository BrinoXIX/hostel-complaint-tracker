import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import {
  Bell,
  PanelLeft,
  CalendarDays,
  Map,
  Images,
  Megaphone,
  Wallet,
  UserRound,
  Flame,
  Rocket,
  Headphones,
  Mountain,
  Flower,
  Cat,
  Gamepad2,
  Music,
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  MessageCircle,
  CheckCircle2,
  History,
  Trash2,
  Check,
  Plus,
  Minus,
} from "lucide-react";
import { api, errorText } from "./api";
import { Link } from "react-router-dom";
import { t, Language, locale } from "./language";
import "./hub.css";

const root = "/users/hub";
const Hub = createContext(null);
export const useHub = () => useContext(Hub);
const date = (v) =>
  new Date(v).toLocaleString(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
const money = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    n / 100,
  );
const tools = {
  Announcements: Megaphone,
  Calendar: CalendarDays,
  "Hostel map": Map,
  Gallery: Images,
  Expenses: Wallet,
};
const icons = [
  UserRound,
  Flame,
  Rocket,
  Headphones,
  Mountain,
  Flower,
  Cat,
  Gamepad2,
  Music,
];

function useList(path, interval = 0) {
  const [items, set] = useState([]),
    [error, fail] = useState(""),
    [version, bump] = useState(0);
  useEffect(() => {
    let alive = true,
      timer;
    async function load() {
      try {
        const r = await api.get(root + path);
        if (alive) {
          set(r.data.items || r.data);
          fail("");
        }
      } catch (e) {
        if (alive) {
          set([]);
          fail(errorText(e));
        }
      }
      if (alive && interval) timer = setTimeout(load, interval);
    }
    load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [path, version, interval]);
  return [items, error, () => bump((v) => v + 1)];
}
export function Workspace({ user, children }) {
  const [data, set] = useState({}),
    [panel, show] = useState(null),
    [error, fail] = useState(""),
    [offline, warn] = useState(""),
    [busy, lock] = useState(false);
  const seq = useRef(0);
  const sync = useCallback(async () => {
    const n = ++seq.current;
    try {
      const r = await api.get(root);
      if (n === seq.current) {
        set(r.data);
        warn("");
      }
    } catch (e) {
      if (n === seq.current) warn(errorText(e));
    }
  }, []);
  useEffect(() => {
    sync();
    const id = setInterval(() => {
      if (!document.hidden) sync();
    }, 25000);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", sync);
    };
  }, [sync]);
  const open = (name, c) => {
    fail("");
    show(name ? { name, c } : null);
  };
  async function act(fn, done) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      await fn();
      done?.();
      await sync();
    } catch (e) {
      fail(errorText(e));
    } finally {
      lock(false);
    }
  }
  const {
    tickets = [],
    feed = [],
    notices = [],
    portrait,
    avatar,
    seen,
  } = Object.fromEntries(Object.entries(data).filter(([, v]) => v != null));
  const choices = Object.keys(tools).filter(
    (k) => k !== "Expenses" || user.role === "warden",
  );
  const state = {
    user,
    open,
    sync,
    act,
    busy,
    tickets,
    feed,
    notices,
    portrait,
    avatar,
    seen: seen || 0,
    choices,
    unread: feed.filter((x) => x.id > (seen || 0)).length,
  };
  const name = panel?.name,
    c = panel?.c;
  return (
    <Hub.Provider value={state}>
      {children}
      {panel && (
        <Sheet
          key={name}
          drawer={name === "Menu"}
          wide={name === "Gallery"}
          title={name}
          close={() => open(null)}
        >
          {(error || offline) && <p role="alert">{error || offline}</p>}
          {name === "Menu" && (
            <div className="hubNav">
              <Link to={"/" + user.role} onClick={() => open(null)}>
                {t("Overview")}
              </Link>
              <Link
                to={"/" + user.role + "#tickets"}
                onClick={() => open(null)}
              >
                {t("Complaints")}
              </Link>
              {user.role === "warden" && (
                <Link to="/warden/analytics" onClick={() => open(null)}>
                  {t("Analytics")}
                </Link>
              )}
              {[...choices, "Notifications", "Avatar"].map((k) => {
                const I = tools[k] || (k === "Avatar" ? UserRound : Bell);
                return (
                  <button key={k} aria-label={t(k)} onClick={() => open(k)}>
                    <I />
                    {t(k)}
                  </button>
                );
              })}
              <Language />
            </div>
          )}
          {name === "Announcements" && <Notices />}
          {name === "Calendar" && <Calendar />}
          {name === "Hostel map" && <MapView />}
          {name === "Gallery" && <Gallery first={c} />}
          {name === "Expenses" && <Expenses c={c} />}
          {name === "Chat" && <Chat c={c} />}
          {name === "Timeline" && <Timeline c={c} />}
          {name === "Notifications" && <Inbox />}
          {name === "Avatar" && (
            <>
              <label>
                {t("Upload avatar")}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={busy}
                  onChange={async (e) => {
                    const f = e.target.files[0];
                    if (!f) return;
                    if (
                      f.size > 2097152 ||
                      !["image/jpeg", "image/png", "image/webp"].includes(
                        f.type,
                      )
                    ) {
                      fail("JPEG, PNG or WebP · 2 MB");
                      return;
                    }
                    try {
                      const img = await createImageBitmap(f),
                        size = Math.min(img.width, img.height);
                      const canvas = document.createElement("canvas");
                      canvas.height = canvas.width = 112;
                      canvas
                        .getContext("2d")
                        .drawImage(
                          img,
                          (img.width - size) / 2,
                          (img.height - size) / 2,
                          size,
                          size,
                          0,
                          0,
                          112,
                          112,
                        );
                      img.close();
                      const portrait = canvas.toDataURL("image/jpeg", 0.75);
                      act(() =>
                        api.patch(root + "/preferences", {
                          portrait,
                          avatar: 0,
                        }),
                      );
                    } catch {
                      fail("Choose a valid photo.");
                    }
                  }}
                />
              </label>
              {portrait && (
                <img
                  alt=""
                  width="72"
                  className="rounded-full"
                  src={portrait}
                />
              )}
              <div className="faces">
                {icons.map((Icon, i) => (
                  <button
                    key={i}
                    disabled={busy}
                    aria-label={"Avatar " + i}
                    aria-pressed={!portrait && (avatar || 0) === i}
                    onClick={() =>
                      act(() => api.patch(root + "/preferences", { avatar: i }))
                    }
                  >
                    {i ? <Icon /> : user.name[0]}
                  </button>
                ))}
              </div>
            </>
          )}
        </Sheet>
      )}
    </Hub.Provider>
  );
}
function Sheet({ title, children, close, drawer, wide }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={"hubSheet " + (drawer ? "drawer" : wide ? "wide" : "")}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={t(title)}
    >
      <div className="inside">
        <div className="hubHead">
          <h2>{t(title)}</h2>
          <button className="round" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function HubButtons() {
  const { open, unread } = useHub();
  return (
    <>
      <button
        className="round hubBtn"
        aria-label={t("Menu")}
        onClick={() => open("Menu")}
      >
        <PanelLeft size={19} />
      </button>
      <button
        className={"round hubBtn " + (unread ? "rings" : "")}
        aria-label={t("Notifications")}
        onClick={() => open("Notifications")}
      >
        <Bell size={19} />
        {unread > 0 && <b>{unread}</b>}
      </button>
    </>
  );
}
export function Face({ initials }) {
  const { avatar, portrait } = useHub();
  if (portrait) return <img className="avatar" alt="" src={portrait} />;
  const I = icons[avatar];
  return (
    <span className="avatar">{avatar && I ? <I size={20} /> : initials}</span>
  );
}
export function Launcher() {
  const { open, choices, notices } = useHub();
  return (
    <div className="launch">
      {choices.map((k) => {
        const I = tools[k];
        return (
          <button key={k} aria-label={t(k)} onClick={() => open(k)}>
            <I size={19} />
            {t(k)}
            {k === "Announcements" && notices.length > 0 && (
              <b>{notices.length}</b>
            )}
          </button>
        );
      })}
    </div>
  );
}
function Inbox() {
  const { feed, seen, tickets, open, act, busy } = useHub();
  return (
    <>
      {feed.some((e) => e.id > seen) && (
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            act(() => api.patch(root + "/preferences", { seen: feed[0].id }))
          }
        >
          <Check />
          {t("Mark all read")}
        </button>
      )}
      {!feed.length && <p>{t("No updates yet")}</p>}
      {feed.map((e) => {
        const c = tickets.find((i) => i._id === e.ticket);
        return (
          <button
            className={"record " + (e.id > seen ? "unseen" : "")}
            key={e.id}
            onClick={() =>
              open(
                !c
                  ? "Announcements"
                  : e.kind === "Message"
                    ? "Chat"
                    : "Timeline",
                c,
              )
            }
          >
            <b>
              {t(e.kind)} · {c?.title || e.body}
            </b>
            <small>
              {e.name} {date(e.created)}
            </small>
          </button>
        );
      })}
    </>
  );
}
function Remove({ path, done }) {
  const { act, busy } = useHub();
  return (
    <button
      aria-label={t("Delete")}
      disabled={busy}
      onClick={() => {
        if (confirm(t("Delete this entry?")))
          act(() => api.delete(root + path), done);
      }}
    >
      <Trash2 size={17} />
    </button>
  );
}
function Notices() {
  const { user, notices, busy, act } = useHub(),
    admin = user.role === "warden";
  return (
    <>
      {admin && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget;
            act(
              () =>
                api.post(root + "/notices", { body: f.elements.notice.value }),
              () => f.reset(),
            );
          }}
        >
          <textarea
            name="notice"
            placeholder={t("Announcement")}
            required
            maxLength={1000}
          />
          <button className="primary" disabled={busy}>
            {t("Publish")}
          </button>
        </form>
      )}
      {!notices.length && <p>{t("No updates yet")}</p>}
      {notices.map((n) => (
        <div key={n.id} className="record">
          <div className="hubHead">
            <small>{date(n.created)}</small>
            {admin && <Remove path={"/notices/" + n.id} />}
          </div>
          {n.body}
        </div>
      ))}
    </>
  );
}
function Expenses({ c }) {
  const { tickets, busy, act } = useHub(),
    [rows, error, load] = useList("/expenses");
  return (
    <>
      <h3>
        {t("Total")} · {money(rows.reduce((a, r) => a + r.paise, 0))}
      </h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget,
            { ticket, item, amount } = Object.fromEntries(new FormData(f));
          act(
            () =>
              api.post(root + "/expenses", {
                ticket,
                item,
                paise: Math.round(Number(amount) * 100),
              }),
            () => {
              f.reset();
              load();
            },
          );
        }}
      >
        <select
          aria-label={t("Complaints")}
          name="ticket"
          required
          defaultValue={c?._id || ""}
        >
          <option value="">{t("Choose complaint")}</option>
          {tickets.map((x) => (
            <option key={x._id} value={x._id}>
              {x.hostelBlock} · {x.roomNumber} · {x.title} · {x._id.slice(0, 6)}
            </option>
          ))}
        </select>
        <input
          required
          name="item"
          placeholder={t("Expense details")}
          maxLength="120"
        />
        <input
          required
          name="amount"
          type="number"
          step=".01"
          min=".01"
          max="1000000"
          placeholder="₹ INR"
        />
        <button disabled={busy} className="primary">
          {t("Add expense")}
        </button>
      </form>
      {error}
      {rows.map((r) => (
        <div className="record" key={r.id}>
          <div className="hubHead">
            <b>
              {money(r.paise)} · {r.item}
            </b>
            <Remove path={"/expenses/" + r.id} done={load} />
          </div>
          <small>
            {r.label} · {date(r.created)}
          </small>
        </div>
      ))}
    </>
  );
}
function Chat({ c }) {
  const path = "/" + c._id + "/chat",
    [messages, error, load] = useList(path, 4000),
    { act, busy } = useHub(),
    box = useRef();
  useEffect(() => {
    box.current.scrollTop = box.current.scrollHeight;
  }, [messages.at(-1)?.id]);
  return (
    <>
      <b>{c.title}</b>
      <small>{t("Student and assigned technician only")}</small>
      <div className="thread" ref={box}>
        {error || (!messages.length && t("No messages yet"))}
        {messages.map((m) => (
          <div key={m.id} className={"record " + (m.mine ? "mine" : "")}>
            <small>
              {m.name} · {date(m.created)}
            </small>
            {m.body}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          act(
            () => api.post(root + path, { body: f.elements.message.value }),
            () => {
              f.reset();
              load();
            },
          );
        }}
      >
        <textarea
          required
          name="message"
          maxLength={1000}
          placeholder={t("Write a message")}
        />
        <button className="primary" disabled={busy || !!error}>
          {t("Send")}
        </button>
      </form>
    </>
  );
}
function Timeline({ c }) {
  const [rows, error] = useList("/" + c._id + "/history");
  const history = [
    { kind: "Open", created: c.createdAt },
    ...rows.filter((r) => r.kind !== "Open"),
  ];
  if (c.status !== "Open" && !history.some((r) => r.kind === "In Progress"))
    history.splice(1, 0, { kind: "In Progress" });
  if (c.resolvedAt && !history.some((r) => r.kind === "Fixed"))
    history.push({ kind: "Fixed", created: c.resolvedAt });
  return (
    <>
      <h3>{c.title}</h3>
      <small>
        {c.hostelBlock} · {c.roomNumber}
      </small>
      {error}
      {history.map((e, i) => (
        <div className="record" key={i}>
          <b>
            {t(e.kind)} {e.body}
          </b>
          <small>{e.created ? date(e.created) : t("Time unavailable")}</small>
        </div>
      ))}
      <TicketActions c={c} compact />
    </>
  );
}
function Tickets({ items }) {
  const { open } = useHub();
  return items.length ? (
    items.map((c) => (
      <button
        className="record"
        key={c._id}
        onClick={() => open("Timeline", c)}
      >
        <b>{c.title}</b>
        <small>
          {c.hostelBlock} · {c.roomNumber} · {t(c.status)}
        </small>
      </button>
    ))
  ) : (
    <p>{t("No complaints")}</p>
  );
}
function Calendar() {
  const { tickets } = useHub(),
    [d, pick] = useState(new Date()),
    y = d.getFullYear(),
    m = d.getMonth();
  const same = (v, n) =>
    v && new Date(v).toDateString() === new Date(y, m, n).toDateString();
  const at = (n) =>
    tickets.filter((c) => same(c.createdAt, n) || same(c.resolvedAt, n));
  return (
    <>
      <div className="hubHead">
        {[-1, 0, 1].map((i) =>
          i ? (
            <button
              key={i}
              className="round"
              aria-label={i < 0 ? "Previous month" : "Next month"}
              onClick={() => pick(new Date(y, m + i, 1))}
            >
              {i < 0 ? <ChevronLeft /> : <ChevronRight />}
            </button>
          ) : (
            <b key={i}>
              {d.toLocaleDateString(locale, { month: "long", year: "numeric" })}
            </b>
          ),
        )}
      </div>
      <div className="month">
        {Array.from({ length: 7 }, (_, i) => (
          <small key={i}>
            {new Date(2024, 8, i + 1).toLocaleString(locale, {
              weekday: "narrow",
            })}
          </small>
        ))}
        {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => (
          <button
            key={i}
            style={{
              gridColumnStart: i ? undefined : new Date(y, m, 1).getDay() + 1,
            }}
            aria-pressed={d.getDate() === i + 1}
            className={at(i + 1).length ? "marked" : ""}
            onClick={() => pick(new Date(y, m, i + 1))}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <b>
        {t("Reported or fixed")} · {d.toLocaleDateString(locale)}
      </b>
      <Tickets items={at(d.getDate())} />
    </>
  );
}
function MapView() {
  const { tickets } = useHub(),
    [block, set] = useState(""),
    [room, choose] = useState("");
  const blocks = [...new Set(tickets.map((c) => c.hostelBlock))].sort();
  const here = tickets.filter((c) => c.hostelBlock === block);
  return (
    <>
      <p>{t("Schematic · rooms with complaints")}</p>
      <div className="blocks">
        {blocks.map((b) => (
          <button
            key={b}
            aria-pressed={block === b}
            onClick={() => {
              set(b);
              choose("");
            }}
          >
            <b>
              {t("Block")} {b}
            </b>
            <div className="windows">
              {Array.from({ length: 12 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
            {
              tickets.filter((c) => c.hostelBlock === b && c.status !== "Fixed")
                .length
            }{" "}
            {t("Active")}
          </button>
        ))}
      </div>
      <div className="rooms">
        {[...new Set(here.map((c) => c.roomNumber))].sort().map((r) => (
          <button
            key={r}
            aria-pressed={room === r}
            onClick={() => choose(room === r ? "" : r)}
          >
            {t("Room")} {r}
          </button>
        ))}
      </div>
      <Tickets
        items={
          !block ? tickets : here.filter((c) => !room || c.roomNumber === room)
        }
      />
    </>
  );
}
function Gallery({ first }) {
  const [items, error] = useList("/photos"),
    [index, select] = useState(null),
    [zoom, set] = useState(1);
  const i =
    index ??
    Math.max(
      0,
      items.findIndex((x) => x._id === first?._id),
    );
  const photo = items[i] || first;
  function step(n) {
    select((i + n + items.length) % items.length);
    set(1);
  }
  return photo ? (
    <>
      <div className="viewer">
        <img
          style={{ width: zoom * 100 + "%" }}
          src={photo.imageUrl}
          alt={photo.title}
        />
      </div>
      <div className="hubHead">
        <button
          aria-label="Previous photo"
          disabled={items.length < 2}
          onClick={() => step(-1)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Zoom out"
          onClick={() => set(Math.max(1, zoom - 1))}
        >
          <Minus />
        </button>
        <b>
          {photo.title} · {i + 1}/{items.length || 1}
        </b>
        <button aria-label="Zoom in" onClick={() => set(Math.min(4, zoom + 1))}>
          <Plus />
        </button>
        <button
          aria-label="Next photo"
          disabled={items.length < 2}
          onClick={() => step(1)}
        >
          <ChevronRight />
        </button>
      </div>
    </>
  ) : (
    <p>{error || t("No photos")}</p>
  );
}
export function TicketActions({ c, compact }) {
  const { user, open } = useHub();
  const [error, fail] = useState("");
  return (
    <div className="queueBar extra">
      {!compact && (
        <button onClick={() => open("Timeline", c)}>
          <History size={16} />
          {t("Timeline")}
        </button>
      )}
      {user.role === "student" && (
        <button
          onClick={async () => {
            try {
              await (await import("./receipt")).receipt(c, user);
            } catch {
              fail(t("Download failed"));
            }
          }}
        >
          <Download size={16} />
          {t("Download receipt")}
        </button>
      )}
      {user.role === "warden" ? (
        <button onClick={() => open("Expenses", c)}>
          <Wallet size={16} />
          {t("Expenses")}
        </button>
      ) : (
        (c.assignedTo || c.assigned) && (
          <button onClick={() => open("Chat", c)}>
            <MessageCircle size={16} />
            {t("Chat")}
          </button>
        )
      )}
      {error}
    </div>
  );
}
export function Counter({ value }) {
  const [n, set] = useState(0);
  useEffect(() => {
    if (
      !Number.isFinite(value) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      set(value);
      return;
    }
    const start = performance.now();
    let id;
    function frame(now) {
      const f = Math.min(1, (now - start) / 600);
      set(Math.round(value * (1 - (1 - f) ** 3)));
      if (f < 1) id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return value == null ? "–" : n;
}
