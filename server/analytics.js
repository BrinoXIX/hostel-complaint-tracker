import { query } from "./db.js";
// Group only completed repairs for elapsed hours. AVG ignores unrated work.
// Overall resolution time is weighted by repair, independent of category size.
export async function summary(req, res) {
  const counts = (field) =>
    query(
      `select ${field} as _id,count(*)::int as count from hostel.complaints group by 1 order by 2 desc`,
    );
  const hours =
    'avg(extract(epoch from ("resolvedAt"-"createdAt"))/3600)::float8';
  const [
    status,
    category,
    block,
    byCategory,
    [totals],
    categoryRatings,
    staffRatings,
  ] = await Promise.all([
    counts("status"),
    counts("category"),
    counts('"hostelBlock"'),
    query(
      `select category _id,${hours} average from hostel.complaints where status='Fixed' group by category order by average desc`,
    ),
    query(
      `select count(*)::int total,${hours} "averageHours" from hostel.complaints`,
    ),
    query(
      "select category _id,avg(rating)::float8 average,count(*)::int reviews from hostel.complaints where rating is not null group by category order by average desc",
    ),
    query(
      'select u._id,u.name,avg(c.rating)::float8 average,count(*)::int reviews from hostel.complaints c left join hostel.users u on u._id=c."assignedTo" where c.rating is not null group by u._id,u.name order by average desc',
    ),
  ]);
  res.json({
    ...totals,
    status,
    category,
    block,
    hours: byCategory,
    categoryRatings,
    staffRatings,
  });
}
