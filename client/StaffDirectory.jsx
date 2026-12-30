import React, { useState } from "react";
import { UserPlus, Eye, EyeOff, RefreshCw, CheckCircle2 } from "lucide-react";
import { api, errorText } from "./api";
import { t } from "./language";

function generate() {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  return Array.from(
    crypto.getRandomValues(new Uint8Array(18)),
    (v) => alphabet[v % 64],
  ).join("");
}
export default function StaffDirectory({ staff, created, start }) {
  const [editing, edit] = useState(start),
    [password, setPassword] = useState(generate),
    [visible, reveal] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [account, setAccount] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    lock(true);
    fail("");
    try {
      const { data } = await api.post("/users/staff", { ...fields, password });
      created(data);
      setAccount(data);
      edit(false);
      reveal(false);
    } catch (e) {
      fail(errorText(e));
    } finally {
      lock(false);
    }
  }
  const secret = (
    <div className="flex gap-2 items-center">
      <input
        aria-label={t("Password")}
        type={visible ? "text" : "password"}
        value={password}
        readOnly={!editing}
        disabled={busy}
        autoComplete="new-password"
        minLength={8}
        maxLength={72}
        required
        onChange={(e) => setPassword(e.target.value)}
        style={{ minWidth: 0, flex: 1 }}
      />
      <button
        type="button"
        className="round"
        disabled={busy}
        aria-label={visible ? "Hide password" : "Show password"}
        onClick={() => reveal(!visible)}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
      {editing && (
        <button
          type="button"
          className="round"
          disabled={busy}
          title={t("Generate password")}
          aria-label={t("Generate password")}
          onClick={() => {
            setPassword(generate());
            reveal(false);
          }}
        >
          <RefreshCw size={16} />
        </button>
      )}
    </div>
  );
  if (editing)
    return (
      <form className="grid gap-4" onSubmit={submit}>
        <label>
          {t("Full name")}
          <input name="name" required maxLength={80} autoComplete="off" />
        </label>
        <label>
          {t("Email address")}
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="off"
          />
        </label>
        <label>
          {t("Hostel block")}
          <input name="hostelBlock" required maxLength={30} />
        </label>
        <label>
          {t("Specialization")}
          <input name="specialization" list="trades" required maxLength={60} />
        </label>
        <datalist id="trades">
          {[
            "Electrical",
            "Plumbing",
            "Wi-Fi",
            "Furniture",
            "Cleaning",
            "General maintenance",
          ].map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
        <div>
          <b>{t("Password")}</b>
          {secret}
          <small>
            {t("Use the generated password or enter at least 8 characters.")}
          </small>
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          <UserPlus size={18} />
          {busy ? "…" : t("Create staff account")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            edit(false);
            setPassword("");
            fail("");
          }}
        >
          {t("Staff directory")}
        </button>
      </form>
    );
  return (
    <div className="grid gap-4">
      {account && (
        <div className="record unseen">
          <strong role="status">
            <CheckCircle2 size={18} className="inline" />{" "}
            {t("Staff account created")}
          </strong>
          <b>{account.email}</b>
          {secret}
          <small>
            {t(
              "Share these details privately. The password cannot be viewed again after closing.",
            )}
          </small>
          <button
            onClick={() => {
              setPassword("");
              setAccount(null);
            }}
          >
            {t("Done")}
          </button>
        </div>
      )}
      {!account && (
        <button
          className="primary"
          onClick={() => {
            edit(true);
            reveal(false);
            setPassword(generate());
          }}
        >
          <UserPlus size={18} />
          {t("Add staff")}
        </button>
      )}
      {staff.map((s) => (
        <div key={s._id} className="record">
          <b>{s.name}</b>
          <small>{s.email}</small>
          <span>
            {s.specialization} · {t("Block")} {s.hostelBlock}
          </span>
        </div>
      ))}
    </div>
  );
}
