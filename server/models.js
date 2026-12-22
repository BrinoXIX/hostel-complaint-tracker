import mongoose from "mongoose";
const { Schema, model } = mongoose;
export const categories = [
    "Wi-Fi",
    "Electricity",
    "Plumbing",
    "Furniture",
    "Cleaning",
    "Other",
  ],
  priorities = ["Low", "Medium", "High"],
  statuses = ["Open", "In Progress", "Fixed"];
const required = { type: String, required: true, trim: true };
const user = new Schema(
  {
    name: required,
    email: { ...required, unique: true, lowercase: true },
    passwordHash: { ...required, select: false },
    role: {
      type: String,
      enum: ["student", "warden", "staff"],
      default: "student",
    },
    hostelBlock: required,
    roomNumber: {
      type: String,
      required() {
        return this.role === "student";
      },
    },
    specialization: String,
  },
  { timestamps: true },
);
const ref = { type: Schema.Types.ObjectId, ref: "User" };
const complaint = new Schema(
  {
    student: { ...ref, required: true },
    assignedTo: { ...ref, default: null },
    hostelBlock: required,
    roomNumber: required,
    category: { ...required, enum: categories },
    priority: { type: String, enum: priorities, default: "Medium" },
    title: { ...required, maxlength: 100 },
    description: required,
    imageUrl: String,
    imagePublicId: String,
    status: { type: String, enum: statuses, default: "Open" },
    resolutionNote: String,
    resolvedAt: Date,
    rating: { type: Number, min: 1, max: 5, default: null },
  },
  { timestamps: true },
);
for (const key of ["student", "assignedTo", "status"])
  complaint.index({ [key]: 1, createdAt: -1 });
complaint.index({ createdAt: -1 });
export const User = model("User", user),
  Complaint = model("Complaint", complaint);
