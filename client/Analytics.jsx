import { Counter } from "./Hub";
import { t } from "./language";
import { ArrowUpRight, Table2, ChartNoAxesCombined } from "lucide-react";
import { Welcome } from "./Campus";
import { Link } from "react-router-dom";
import React, { useState, useEffect } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  CartesianGrid,
  Legend,
} from "recharts";
import { api, errorText, statuses } from "./api";
const palette = ["#369ce5", "#9971f5", "#ef5687"];
function Chart({ title, rows, average, donut }) {
  const [numbers, setNumbers] = useState(false);
  return (
    <section className="panel p-5 min-w-0">
      <div className="flex items-center gap-3 justify-between mb-2">
        <h2>{t(title)}</h2>
        <button
          className="round shrink-0"
          title={numbers ? "Show chart" : "Show values"}
          aria-label={numbers ? "Show chart" : "Show values"}
          onClick={() => setNumbers(!numbers)}
        >
          {numbers ? <ChartNoAxesCombined size={18} /> : <Table2 size={18} />}
        </button>
      </div>
      {!rows.length ? (
        <p className="py-8">No data yet.</p>
      ) : numbers ? (
        <dl className="numbers">
          {rows.map((r) => (
            <div key={r._id}>
              <dt>{r._id}</dt>
              <dd>{average ? r.average.toFixed(1) + " h" : r.count}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <ResponsiveContainer
          width="100%"
          height={Math.max(240, rows.length * 38)}
        >
          {donut ? (
            <PieChart>
              <Pie
                data={rows.map((row) => ({
                  ...row,
                  fill: palette[statuses.indexOf(row._id)],
                }))}
                dataKey="count"
                nameKey="_id"
                innerRadius={58}
                outerRadius={88}
                paddingAngle={3}
              />
              <Tooltip />
              <Legend />
            </PieChart>
          ) : (
            <BarChart
              layout="vertical"
              data={rows}
              margin={{ top: 16, right: 14 }}
            >
              <CartesianGrid horizontal={false} stroke="#e5eeec" />
              <XAxis type="number" allowDecimals={!!average} />
              <YAxis
                type="category"
                dataKey="_id"
                width={85}
                tick={{ fontSize: 12 }}
                interval={0}
              />
              <Tooltip
                formatter={(v) => (average ? Number(v).toFixed(1) : v)}
              />
              <Bar
                dataKey={average ? "average" : "count"}
                name={average ? "Hours" : "Complaints"}
                fill={average ? "#9971f5" : "#369ce5"}
                radius={[0, 5, 5, 0]}
                maxBarSize={22}
              />
            </BarChart>
          )}
        </ResponsiveContainer>
      )}
    </section>
  );
}
function download(data) {
  const rows = [
    ["Measure", "Group", "Value", "Reviews"],
    ["Total", "All", data.total, ""],
    ["Average hours", "All", data.averageHours, ""],
  ];
  for (const key of [
    "status",
    "category",
    "block",
    "hours",
    "categoryRatings",
    "staffRatings",
  ]) {
    for (const item of data[key])
      rows.push([
        key,
        item.name || item._id || t("Unassigned"),
        item.count ?? item.average,
        item.reviews ?? "",
      ]);
  }
  // Escape CSV delimiters and keep spreadsheet programs from executing labels.
  function cell(value) {
    const text = String(value ?? "");
    return (
      '"' +
      (/^\s*[=+@-]/.test(text) ? "'" : "") +
      text.replaceAll('"', '""') +
      '"'
    );
  }
  const url = URL.createObjectURL(
    new Blob([rows.map((row) => row.map(cell).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "RESOLV-analytics.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Analytics({ user }) {
  const [data, set] = useState(),
    [error, fail] = useState("");
  useEffect(() => {
    api
      .get("/analytics/summary")
      .then((r) => set(r.data))
      .catch((e) => fail(errorText(e)));
  }, []);
  if (!data) return <p>{error || "Loading analytics…"}</p>;
  const count = (status) =>
    data.status.find((x) => x._id === status)?.count || 0;
  return (
    <>
      <Welcome analytics user={user}>
        <Link className="primary" to="/warden">
          {t("View complaints")} <ArrowUpRight size={18} />
        </Link>
      </Welcome>
      <div className="reportBar">
        <h2>{t("All blocks · All time")}</h2>
        <button className="primary" onClick={() => download(data)}>
          {t("Export CSV")}
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        {Object.entries({
          "Total complaints": data.total,
          Open: count("Open"),
          Resolved: count("Fixed"),
          "Average hours": data.averageHours?.toFixed(1) ?? "—",
        }).map(([label, n]) => (
          <div key={label} className="panel metric">
            <div>
              {t(label)}
              <strong>
                {typeof n === "number" ? <Counter value={n} /> : n}
              </strong>
            </div>
          </div>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-5 reports">
        <Chart
          title="Average resolution time (hours)"
          rows={data.hours}
          average
        />
        <Chart title="Complaints by status" rows={data.status} donut />
        <Chart title="Complaints by category" rows={data.category} />
        <Chart title="Complaints by block" rows={data.block} />
        {["category", "staff"].map((k) => (
          <section key={k} className="panel p-5">
            <h2>Average rating by {k}</h2>
            {!data[k + "Ratings"].length && <p>No ratings yet.</p>}
            {data[k + "Ratings"].map((row) => (
              <div className="flex justify-between mt-4" key={row._id}>
                {row.name || row._id || t("Unassigned")}
                <span>
                  ★ {row.average.toFixed(1)} / 5 ({row.reviews})
                </span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
