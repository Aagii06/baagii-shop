const crypto = require("crypto");
const moment = require("moment");
const { sequelize, stores, op } = require("../models");
const { readToken } = require("../middleware/auth");
const { clientIp } = require("../middleware/rateLimit");

// Дэлгүүр бүрийн хандалт (storeVisits хүснэгт). Вэб, апп хоёулаа /web/store/:id, /web/post/:id-г
// дууддаг тул хоёулаа тоологдоно. Зочин = вэбийн зочны токен (guestId), токенгүй бол IP + браузер.
// Нэг зочин өдөрт нэг мөр (visitors-д 1 удаа), views нь тэр өдөр хэдэн удаа үзсэн нь.

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|monitor|curl|wget|python|headless/i;
const today = () => moment().utcOffset("+0800").format("YYYY-MM-DD");

const visitorOf = (req) => {
  const guestId = readToken(req)?.guestId;
  const raw = guestId ? `g:${guestId}` : `ip:${clientIp(req)}|${req.headers["user-agent"] || ""}`;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 32);
};

// kind: "store" | "product". Хариуг удаашруулахгүй — алдааг зөвхөн лог хийнэ.
module.exports.recordStoreVisit = (req, storeId, kind) => {
  if (!storeId || BOT.test(req.headers["user-agent"] || "")) return;
  sequelize
    .query(
      `INSERT INTO storeVisits (shop_id, store_id, kind, day, visitor, views) VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE views = views + 1`,
      { replacements: [req.shopId, storeId, kind, today(), visitorOf(req)] },
    )
    .catch((error) => console.error("[storeVisit]", error.message));
};

// admin-ийн dashboard / analytics-ийн хугацаатай ижил: [эхлэх өдөр, дуусах өдөр], өмнөх ижил урттай хугацаа
const RANGES = { today: [0, 1], yesterday: [1, 1], week: [0, 7], month: [0, 30] };
module.exports.STORE_VISIT_RANGES = RANGES;

const span = (range, shift = 0) => {
  const [ago, days] = RANGES[range];
  const end = moment().utcOffset("+0800").subtract(ago + shift * days, "days");
  return [end.clone().subtract(days - 1, "days").format("YYYY-MM-DD"), end.format("YYYY-MM-DD")];
};

const totals = async (shopId, [from, to], storeId) => {
  const [rows] = await sequelize.query(
    `SELECT store_id,
            COUNT(DISTINCT visitor) AS visitors,
            SUM(CASE WHEN kind = 'store' THEN views ELSE 0 END) AS storeViews,
            SUM(CASE WHEN kind = 'product' THEN views ELSE 0 END) AS productViews
       FROM storeVisits
      WHERE shop_id = ? AND day BETWEEN ? AND ? ${storeId ? "AND store_id = ?" : ""}
      GROUP BY store_id`,
    { replacements: [shopId, from, to, ...(storeId ? [storeId] : [])] },
  );
  return new Map(rows.map((r) => [r.store_id, { visitors: Number(r.visitors), storeViews: Number(r.storeViews), productViews: Number(r.productViews) }]));
};

// Буцаах: { range, rows: [{ id, name, logo, visitors, storeViews, productViews, previousVisitors }] } —
// зочин ихтэй нь эхэндээ. storeId өгвөл зөвхөн тэр дэлгүүр (борлуулагч өөрийнхөө дэлгүүрийг).
module.exports.storeVisitStats = async (shopId, range, storeId = null) => {
  const [cur, prev] = await Promise.all([totals(shopId, span(range), storeId), totals(shopId, span(range, 1), storeId)]);
  const ids = [...new Set([...cur.keys(), ...prev.keys()])];
  const list = ids.length
    ? await stores.findAll({ where: { id: { [op.in]: ids }, shop_id: shopId }, attributes: ["id", "name", "logo"], raw: true })
    : [];
  const rows = list
    .map((s) => {
      const c = cur.get(s.id) ?? { visitors: 0, storeViews: 0, productViews: 0 };
      return { id: s.id, name: s.name, logo: s.logo || null, ...c, previousVisitors: prev.get(s.id)?.visitors ?? 0 };
    })
    .filter((r) => r.visitors > 0 || r.previousVisitors > 0)
    .sort((a, b) => b.visitors - a.visitors || b.storeViews + b.productViews - (a.storeViews + a.productViews));
  return { range, rows };
};
