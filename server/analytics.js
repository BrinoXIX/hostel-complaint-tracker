import { Complaint } from "./models.js";
// Facets share one collection scan. Exclude pending work and unrated repairs
// from averages so they never count as zero-hour or zero-star outcomes.
const count = (field) => [{ $sortByCount: "$" + field }];
const hours = (field) => [
  { $match: { status: "Fixed", resolvedAt: { $type: "date" } } },
  {
    $project: {
      category: 1,
      hours: {
        $divide: [{ $subtract: ["$resolvedAt", "$createdAt"] }, 3600000],
      },
    },
  },
  { $group: { _id: field, average: { $avg: "$hours" } } },
  { $sort: { average: -1 } },
];
const ratings = (field) => [
  { $match: { rating: { $ne: null } } },
  {
    $group: { _id: field, average: { $avg: "$rating" }, reviews: { $sum: 1 } },
  },
  { $sort: { average: -1 } },
];
export async function summary(req, res) {
  const [data] = await Complaint.aggregate([
    {
      $facet: {
        total: [{ $count: "n" }],
        status: count("status"),
        category: count("category"),
        block: count("hostelBlock"),
        hours: hours("$category"),
        overall: hours(null),
        categoryRatings: ratings("$category"),
        staffRatings: [
          ...ratings("$assignedTo"),
          {
            $lookup: {
              from: "users",
              localField: "_id",
              foreignField: "_id",
              as: "staff",
            },
          },
          {
            $project: {
              average: 1,
              reviews: 1,
              name: { $first: "$staff.name" },
            },
          },
        ],
      },
    },
  ]);
  res.json({
    ...data,
    total: data.total[0]?.n ?? 0,
    averageHours: data.overall[0]?.average ?? null,
  });
}
