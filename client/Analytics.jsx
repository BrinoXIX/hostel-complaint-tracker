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
const palette = ["#e9a33d", "#5588cb", "#098576"];
function Chart({ title, rows, average, donut }) {
  return (
    <section className="panel p-5 min-w-0">
      <h2>{title}</h2>
      {!rows.length ? (
        <p className="py-8">No data yet.</p>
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
                fill={average ? "#5085bc" : "#128274"}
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
export default function Analytics() {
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
      <h1>Maintenance analytics</h1>
      <p className="mb-6">All hostel blocks · All time</p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        {Object.entries({
          "Total complaints": data.total,
          Open: count("Open"),
          Resolved: count("Fixed"),
          "Average hours": data.averageHours?.toFixed(1) ?? "—",
        }).map(([label, n]) => (
          <div key={label} className="panel metric">
            <div>
              {label}
              <strong>{n}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-5">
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
                {row.name || row._id || "Unassigned"}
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
