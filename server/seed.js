import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { User, Complaint, categories, statuses, priorities } from "./models.js";
import { pathToFileURL } from "node:url";
export async function seed() {
  if (
    process.env.NODE_ENV === "production" ||
    (await User.exists({})) ||
    (await Complaint.exists({}))
  )
    throw Error("Seed only an empty development database");
  const passwordHash = await bcrypt.hash("Campus@123", 12);
  const users = await User.create(
    [
      "Anita Rao",
      "Raj Kumar",
      "Imran Ali",
      "Meera Shah",
      "Aarav Patel",
      "Diya Singh",
      "Neha Roy",
      "Aditya Das",
      "Riya Jain",
    ].map((name, i) => ({
      name,
      email:
        (i === 0 ? "warden" : i < 4 ? "staff" + i : "student" + (i - 3)) +
        "@campus.edu",
      passwordHash,
      role: i === 0 ? "warden" : i < 4 ? "staff" : "student",
      specialization: [null, "Electrical", "Plumbing", "Wi-Fi"][i],
      hostelBlock: i < 4 ? "Central" : "ABCAB"[i - 4],
      roomNumber:
        i < 4 ? undefined : ["204", "116", "305", "102", "221"][i - 4],
    })),
  );
  const issues = [
    [
      1,
      "Ceiling fan makes a grinding noise",
      "The fan rattles at higher speeds above the study desk.",
    ],
    [
      2,
      "Leaking basin tap",
      "Water drips continuously even when the tap is closed.",
    ],
    [
      0,
      "Weak signal near study area",
      "The connection drops every few minutes beside the windows.",
      "Repositioned the access point and checked coverage.",
    ],
    [
      3,
      "Broken wardrobe hinge",
      "The upper hinge has come off and the door hangs loose.",
    ],
    [
      1,
      "Desk socket has no power",
      "The socket next to the study table stopped working.",
    ],
    [
      2,
      "Blocked shower drain",
      "Water pools on the bathroom floor after each shower.",
      "Cleared the drain and tested water flow.",
    ],
    [
      4,
      "Dust in corridor",
      "Please sweep the corridor outside our room after the renovation.",
    ],
    [
      0,
      "Unable to connect to hostel network",
      "Multiple devices fail to obtain an IP address.",
    ],
    [
      1,
      "Tube light flickers",
      "The light above the door flickers after a few minutes.",
      "Replaced the faulty LED driver.",
    ],
    [5, "Door lock sticking", "The key gets stuck whenever we try to leave."],
    [2, "Low water pressure", "The washbasin tap barely flows in the morning."],
    [
      0,
      "No internet after power cut",
      "The floor router has no indicator lights.",
      "Replaced the router power adapter.",
    ],
    [
      1,
      "Switchboard feels hot",
      "The board heats up when the fan runs. We have switched it off.",
    ],
    [
      0,
      "Slow network in the evening",
      "Downloads stall between 7 pm and 10 pm.",
    ],
    [
      2,
      "Cistern keeps filling",
      "Water keeps running after flushing.",
      "Adjusted the float valve and verified shutoff.",
    ],
  ];
  await Complaint.insertMany(
    issues.map(([cat, title, description, resolutionNote], i) => {
      const student = users[4 + (i % 5)],
        createdAt = new Date(Date.now() - (2 + i * i * 3) * 3600000);
      return {
        student: student.id,
        hostelBlock: student.hostelBlock,
        roomNumber: student.roomNumber,
        category: categories[cat],
        title,
        description,
        resolutionNote,
        createdAt,
        priority: priorities[(i * 7 + Math.floor(i / 3) + 2) % 3],
        status: statuses[i % 3],
        assignedTo: i % 3 ? users[[3, 1, 2][cat]].id : null,
        resolvedAt: resolutionNote
          ? new Date(+createdAt + (3 + i * 1.5) * 3600000)
          : undefined,
        rating:
          resolutionNote && i !== 5 ? (i === 8 ? 4 : i === 11 ? 3 : 5) : null,
      };
    }),
  );
  return users;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    await seed();
    console.log("Created 9 accounts and 15 complaints");
  } finally {
    await mongoose.disconnect();
  }
}
