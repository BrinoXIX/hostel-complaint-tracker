import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { t, locale } from "./language";

const dashboard = "https://resolv-campus.vercel.app/student#tickets";
const ink = "#131e40",
  blue = "#3846dc",
  muted = "#536380",
  rule = "#d9dfef",
  white = "#ffffff";
const stages = ["Open", "In Progress", "Fixed"];

// Browser text shaping keeps multilingual names and labels intact in the PDF.
export async function receipt(c, user) {
  const logo = new Image(200, 200);
  logo.src = "/resolv.svg";
  const [qr] = await Promise.all([
    QRCode.toCanvas(dashboard, { width: 320, margin: 3, color: { dark: ink } }),
    logo.decode(),
    document.fonts.ready,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 2480;
  canvas.height = 3508;
  const g = canvas.getContext("2d");
  g.scale(2, 2);
  function box(x, y, w, h, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function font(size, weight) {
    g.font = weight + " " + size + 'px "Inter Variable",sans-serif';
  }
  function text(
    value,
    x,
    y,
    size,
    weight = 500,
    color = ink,
    width = 1060,
    align = "left",
  ) {
    font(size, weight);
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(String(value), x, y, width);
  }
  function label(key, x, y) {
    text(t(key).toLocaleUpperCase(locale), x, y, 21, 700, muted, 475);
  }
  function date(value) {
    return new Date(value).toLocaleString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }
  const stage = stages.indexOf(c.status);
  const accent = ["#a0430c", blue, "#067257"][stage];
  const ref = "RES-" + c._id.slice(0, 8).toUpperCase();
  box(0, 0, 1240, 1754, 0, white);
  box(0, 0, 1240, 16, 0, blue);
  g.drawImage(logo, 83, 79, 86, 86);
  g.save();
  g.transform(1, 0, -0.13, 1, 0, 0);
  text("RESOLV", 204, 145, 61, 950);
  g.restore();
  text(t("Hostel maintenance"), 1150, 109, 25, 600, muted, 540, "right");
  text(ref, 1150, 151, 30, 800, blue, 520, "right");
  box(90, 208, 1060, 2, 0, rule);
  text(t("Complaint receipt"), 90, 318, 64, 850, ink, 735);
  box(855, 251, 295, 80, 40, ["#fff1df", "#eceeff", "#dff8ef"][stage]);
  box(881, 283, 16, 16, 8, accent);
  text(t(c.status), 1017, 301, 28, 750, accent, 218, "center");

  // Ticket panel with a geometric hostel skyline.
  box(90, 386, 1060, 340, 30, blue);
  g.save();
  g.clip();
  for (const [x, y, w] of [
    [793, 593, 122],
    [1004, 493, 160],
    [898, 427, 139],
  ]) {
    box(x, y, w, 310, 5, "#606cf0");
    box(x + 4, y + 4, w - 8, 310, 3, "#4755df");
    for (let i = x + 20; i < x + w - 20; i += 38)
      for (let j = y + 26; j < 726; j += 49)
        box(i, j, 19, 26, 2, (i + j) % 7 === 0 ? "#ffda3e" : "#828dfa");
  }
  g.restore();
  for (const x of [90, 1150]) box(x - 16, 620, 32, 32, 16, white);
  box(139, 443, 42, 6, 3, "#ffda3e");
  text(t(c.category), 200, 455, 28, 650, white, 620);
  // Fit up to 100 characters, including titles with no spaces.
  const chars = Array.from(
    new Intl.Segmenter(locale).segment(c.title),
    (s) => s.segment,
  );
  let lines = [],
    size = 58;
  for (; size >= 22; size -= 2) {
    font(size, 800);
    lines = [];
    let line = "";
    for (const char of chars) {
      if (g.measureText(line + char).width > 640) {
        const split = line.lastIndexOf(" ");
        const end = split > line.length / 2 ? split + 1 : line.length;
        lines.push(line.slice(0, end));
        line = line.slice(end);
      }
      line += char;
    }
    lines.push(line);
    if (lines.length * size * 1.32 <= 200) break;
  }
  lines.forEach((line, i) =>
    text(
      line,
      138,
      588 + (i - (lines.length - 1) / 2) * size * 1.32,
      size,
      800,
      white,
      640,
    ),
  );

  const rows = [
    [
      ["Full name", user.name],
      ["Reported", date(c.createdAt)],
    ],
    [
      ["Hostel block", c.hostelBlock],
      ["Room number", c.roomNumber],
    ],
    [
      ["Category", t(c.category)],
      c.resolvedAt
        ? ["Fixed", date(c.resolvedAt)]
        : c.priority
          ? ["Priority", t(c.priority)]
          : ["Status", t(c.status)],
    ],
  ];
  rows.forEach((row, i) => {
    const y = 814 + i * 139;
    row.forEach(([key, value], j) => {
      const x = 90 + j * 551;
      label(key, x, y);
      text(value, x, y + 54, 33, 680, ink, 493);
    });
    box(90, y + 96, 1060, 2, 0, rule);
  });
  label("Status", 90, 1260);
  box(235, 1330, 770, 7, 3, rule);
  if (stage > 0) box(235, 1330, 385 * stage, 7, 3, blue);
  stages.forEach((key, i) => {
    const x = 235 + 385 * i;
    box(x - 37, 1297, 74, 74, 37, white);
    box(x - 30, 1304, 60, 60, 30, i <= stage ? blue : "#edf0f8");
    if (i <= stage) {
      g.beginPath();
      g.moveTo(x - 12, 1334);
      g.lineTo(x - 3, 1343);
      g.lineTo(x + 13, 1325);
      g.strokeStyle = white;
      g.lineWidth = 5;
      g.lineCap = "round";
      g.stroke();
    } else text(i + 1, x, 1343, 25, 700, muted, 45, "center");
    text(t(key), x, 1425, 28, 700, i <= stage ? ink : muted, 290, "center");
  });

  box(90, 1500, 1060, 180, 22, "#f1f4ff");
  text(t("Dashboard"), 130, 1560, 30, 750, blue, 740);
  text("resolv-campus.vercel.app", 130, 1602, 26, 600);
  text("ID   " + c._id, 130, 1644, 22, 500, muted, 756);
  g.drawImage(qr, 967, 1515, 150, 150);
  const pdf = new jsPDF({ compress: true });
  pdf.setProperties({
    title: t("Complaint receipt") + " | " + ref,
    author: "RESOLV",
  });
  pdf.addImage(canvas, "PNG", 0, 0, 210, 297);
  pdf.link(15, 254, 180, 31, { url: dashboard });
  pdf.save("RESOLV-" + c._id + ".pdf");
}
