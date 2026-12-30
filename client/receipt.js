import { jsPDF } from "jspdf";
import { t, locale } from "./language";
// Render with browser fonts so local scripts and student names keep their shaping.
export async function receipt(c, user) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 1240, 1754);
  ctx.fillStyle = "#394ad9";
  ctx.fillRect(0, 0, 1240, 240);
  ctx.font = "bold 72px sans-serif";
  ctx.fillStyle = "white";
  ctx.fillText("RESOLV", 88, 120);
  ctx.font = "34px sans-serif";
  ctx.fillText(t("Complaint receipt"), 90, 190);
  let y = 325;
  for (const [label, value] of [
    ["ID", c._id],
    ["Full name", user.name],
    ["Title", c.title],
    ["Room", c.hostelBlock + " / " + c.roomNumber],
    ["Category", t(c.category)],
    ["Status", t(c.status)],
    ["Reported", new Date(c.createdAt).toLocaleString(locale)],
  ]) {
    ctx.fillStyle = "#4655ae";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(t(label), 90, y);
    ctx.fillStyle = "#172344";
    ctx.font = "36px sans-serif";
    y += 58;
    let line = "";
    for (const char of value) {
      if (ctx.measureText(line + char).width > 1050) {
        ctx.fillText(line, 90, y);
        y += 50;
        line = "";
      }
      line += char;
    }
    ctx.fillText(line, 90, y);
    y += 88;
  }
  ctx.font = "26px sans-serif";
  ctx.fillText("resolv-campus.vercel.app", 90, 1670);
  const pdf = new jsPDF({ compress: true });
  pdf.addImage(canvas, "PNG", 0, 0, 210, 297);
  pdf.save("RESOLV-" + c._id + ".pdf");
}
