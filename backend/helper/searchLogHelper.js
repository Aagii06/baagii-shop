const { sequelize } = require("../models");
const {
  BOT,
  visitorOf,
  visitDay,
  visitSpan,
} = require("./storeVisitHelper");

// Вэб/апп-ын хайлтын үгс (searchLogs хүснэгт). Зочныг дэлгүүрийн хандалттай (storeVisits) ижлээр тодорхойлно:
// нэг зочин нэг өдөр нэг үгийг хэд ч хайсан нэг мөр (searchers-д 1), searches нь нийт хайсан тоо.

// "  Ноолуур   ЦАМЦ " → "ноолуур цамц". 2-оос богино үгийг тоолохгүй.
const normalize = (value) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .slice(0, 100);
module.exports.normalizeSearch = normalize;

// Хариуг удаашруулахгүй — алдааг зөвхөн лог хийнэ.
module.exports.recordSearch = (req, rawQuery, results) => {
  const query = normalize(rawQuery);
  if (query.length < 2 || BOT.test(req.headers["user-agent"] || "")) return;
  const found = Math.max(0, Math.min(Number(results) || 0, 100000));
  sequelize
    .query(
      `INSERT INTO searchLogs (shop_id, query, day, visitor, results, searches) VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE searches = searches + 1, results = VALUES(results)`,
      { replacements: [req.shopId, query, visitDay(), visitorOf(req), found] },
    )
    .catch((error) => console.error("[searchLog]", error.message));
};

// Үг бүрийн хэдэн зочин, хэдэн удаа хайсан, сүүлд хэдэн бараа олдсон
const grouped = async (shopId, [from, to], limit) => {
  const [rows] = await sequelize.query(
    `SELECT query,
            COUNT(DISTINCT visitor) AS searchers,
            SUM(searches) AS searches,
            SUBSTRING_INDEX(GROUP_CONCAT(results ORDER BY day DESC, id DESC), ',', 1) AS results
       FROM searchLogs
      WHERE shop_id = ? AND day BETWEEN ? AND ?
      GROUP BY query
      ORDER BY searchers DESC, searches DESC
      LIMIT ?`,
    { replacements: [shopId, from, to, limit] },
  );
  return rows.map((r) => ({
    query: r.query,
    searchers: Number(r.searchers),
    searches: Number(r.searches),
    results: Number(r.results) || 0,
  }));
};

const sums = async (shopId, [from, to]) => {
  const [[row]] = await sequelize.query(
    `SELECT COUNT(DISTINCT visitor) AS searchers, COALESCE(SUM(searches), 0) AS searches
       FROM searchLogs WHERE shop_id = ? AND day BETWEEN ? AND ?`,
    { replacements: [shopId, from, to] },
  );
  return { searchers: Number(row.searchers), searches: Number(row.searches) };
};

// Админы "Хандалт": { range, current, previous, top, zero } — top нь бараа олдсон их хайсан үгс,
// zero нь сүүлд хайхад нэг ч бараа олдоогүй үгс (ямар бараа нэмэхийг харуулна).
module.exports.searchStats = async (shopId, range) => {
  const [current, previous, rows] = await Promise.all([
    sums(shopId, visitSpan(range)),
    sums(shopId, visitSpan(range, 1)),
    grouped(shopId, visitSpan(range), 500),
  ]);
  return {
    range,
    current,
    previous,
    top: rows.filter((r) => r.results > 0).slice(0, 20),
    zero: rows.filter((r) => r.results === 0).slice(0, 20),
  };
};

// Вэб/апп-ын хайлтын талбарт харуулах "Түгээмэл хайлт": сүүлийн 30 хоногт их хайсан, бараа олддог үгс.
// Бараа олдсон үг л гарна (бараа нэрийн хэсэг) тул санамсаргүй/зохисгүй бичвэр харагдахгүй.
const POPULAR_MS = 10 * 60 * 1000;
const popularCache = new Map();
module.exports.popularSearches = async (shopId, limit = 8) => {
  const hit = popularCache.get(shopId);
  if (hit && Date.now() - hit.at < POPULAR_MS) return hit.rows.slice(0, limit);
  const rows = (await grouped(shopId, visitSpan("month"), 100))
    .filter((r) => r.results > 0)
    .slice(0, 20)
    .map((r) => r.query);
  popularCache.set(shopId, { at: Date.now(), rows });
  return rows.slice(0, limit);
};
