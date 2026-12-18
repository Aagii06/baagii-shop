const crypto = require("crypto");
const moment = require("moment");
const { sequelize, stores, products, op } = require("../models");
const { readToken } = require("../middleware/auth");
const { clientIp } = require("../middleware/rateLimit");

// Дэлгүүр бүрийн хандалт (storeVisits хүснэгт). Вэб, апп хоёулаа /web/store/:id, /web/post/:id-г
// дууддаг тул хоёулаа тоологдоно. Зочин = вэбийн зочны токен (guestId), токенгүй бол IP + браузер.
// Нэг зочин өдөрт нэг мөр (visitors-д 1 удаа), views нь тэр өдөр хэдэн удаа үзсэн нь.

const BOT =
  /bot|crawl|spider|slurp|facebookexternalhit|preview|monitor|curl|wget|python|headless/i;
const today = () => moment().utcOffset("+0800").format("YYYY-MM-DD");

const visitorOf = (req) => {
  const guestId = readToken(req)?.guestId;
  const raw = guestId
    ? `g:${guestId}`
    : `ip:${clientIp(req)}|${req.headers["user-agent"] || ""}`;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 32);
};

// kind: "store" | "product" (productId-тай). Хариуг удаашруулахгүй — алдааг зөвхөн лог хийнэ.
module.exports.recordStoreVisit = (req, storeId, kind, productId = 0) => {
  if (!storeId || BOT.test(req.headers["user-agent"] || "")) return;
  sequelize
    .query(
      `INSERT INTO storeVisits (shop_id, store_id, kind, product_id, day, visitor, views) VALUES (?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE views = views + 1`,
      {
        replacements: [
          req.shopId,
          storeId,
          kind,
          kind === "product" ? Number(productId) || 0 : 0,
          today(),
          visitorOf(req),
        ],
      },
    )
    .catch((error) => console.error("[storeVisit]", error.message));
};

// admin-ийн dashboard / analytics-ийн хугацаатай ижил: [эхлэх өдөр, дуусах өдөр], өмнөх ижил урттай хугацаа
const RANGES = {
  today: [0, 1],
  yesterday: [1, 1],
  week: [0, 7],
  month: [0, 30],
};
module.exports.STORE_VISIT_RANGES = RANGES;

const span = (range, shift = 0) => {
  const [ago, days] = RANGES[range];
  const end = moment()
    .utcOffset("+0800")
    .subtract(ago + shift * days, "days");
  return [
    end
      .clone()
      .subtract(days - 1, "days")
      .format("YYYY-MM-DD"),
    end.format("YYYY-MM-DD"),
  ];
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
  return new Map(
    rows.map((r) => [
      r.store_id,
      {
        visitors: Number(r.visitors),
        storeViews: Number(r.storeViews),
        productViews: Number(r.productViews),
      },
    ]),
  );
};

// Буцаах: { range, rows: [{ id, name, logo, visitors, storeViews, productViews, previousVisitors }] } —
// зочин ихтэй нь эхэндээ. storeId өгвөл зөвхөн тэр дэлгүүр (борлуулагч өөрийнхөө дэлгүүрийг).
module.exports.storeVisitStats = async (shopId, range, storeId = null) => {
  const [cur, prev] = await Promise.all([
    totals(shopId, span(range), storeId),
    totals(shopId, span(range, 1), storeId),
  ]);
  const ids = [...new Set([...cur.keys(), ...prev.keys()])];
  const list = ids.length
    ? await stores.findAll({
        where: { id: { [op.in]: ids }, shop_id: shopId },
        attributes: ["id", "name", "logo"],
        raw: true,
      })
    : [];
  const rows = list
    .map((s) => {
      const c = cur.get(s.id) ?? {
        visitors: 0,
        storeViews: 0,
        productViews: 0,
      };
      return {
        id: s.id,
        name: s.name,
        logo: s.logo || null,
        ...c,
        previousVisitors: prev.get(s.id)?.visitors ?? 0,
      };
    })
    .filter((r) => r.visitors > 0 || r.previousVisitors > 0)
    .sort(
      (a, b) =>
        b.visitors - a.visitors ||
        b.storeViews + b.productViews - (a.storeViews + a.productViews),
    );
  return { range, rows };
};

// Нэг дэлгүүрийн дэлгэрэнгүй: нийт ба өмнөх хугацааны тоо, өдөр бүрийн зочин/үзэлт, их үзсэн бараа.
// Буцаах: null (дэлгүүр олдохгүй) эсвэл { range, store, current, previous, series, products }
module.exports.storeVisitDetail = async (shopId, storeId, range) => {
  const store = await stores.findOne({
    where: { id: storeId, shop_id: shopId },
    attributes: ["id", "name", "logo"],
    raw: true,
  });
  if (!store) return null;
  const empty = { visitors: 0, storeViews: 0, productViews: 0 };
  const [from, to] = span(range);
  const [cur, prev, [daily], [byProduct]] = await Promise.all([
    totals(shopId, [from, to], store.id),
    totals(shopId, span(range, 1), store.id),
    sequelize.query(
      `SELECT day, COUNT(DISTINCT visitor) AS visitors, SUM(views) AS views
         FROM storeVisits WHERE shop_id = ? AND store_id = ? AND day BETWEEN ? AND ?
        GROUP BY day`,
      { replacements: [shopId, store.id, from, to] },
    ),
    sequelize.query(
      `SELECT product_id, COUNT(DISTINCT visitor) AS visitors, SUM(views) AS views
         FROM storeVisits WHERE shop_id = ? AND store_id = ? AND kind = 'product' AND product_id > 0 AND day BETWEEN ? AND ?
        GROUP BY product_id ORDER BY visitors DESC, views DESC LIMIT 20`,
      { replacements: [shopId, store.id, from, to] },
    ),
  ]);

  // Хугацааны өдөр бүр (хандалтгүй өдөр 0), хуучнаас шинэ рүү
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const series = [];
  for (let d = moment(from); d.format("YYYY-MM-DD") <= to; d.add(1, "day")) {
    const key = d.format("YYYY-MM-DD");
    series.push({
      day: key,
      visitors: Number(byDay.get(key)?.visitors ?? 0),
      views: Number(byDay.get(key)?.views ?? 0),
    });
  }

  const ids = byProduct.map((p) => p.product_id);
  const info = ids.length
    ? await products.findAll({
        where: { id: { [op.in]: ids }, shop_id: shopId },
        attributes: ["id", "name", "images"],
        raw: true,
      })
    : [];
  const infoById = new Map(info.map((p) => [p.id, p]));
  // Тэр хугацаанд захиалсан ширхэг (цуцлагдсан, буцаагдсаныг хасна) — сонирхол захиалга болсон эсэх
  const [orderedRows] = ids.length
    ? await sequelize.query(
        `SELECT oi.product_id, SUM(oi.qty - COALESCE(oi.returned_qty, 0)) AS qty
           FROM orderItems oi JOIN orders o ON o.id = oi.order_id
          WHERE o.shop_id = :shopId AND oi.store_id = :storeId AND oi.product_id IN (:ids)
            AND o.status <> 'cancelled' AND o.created_at >= :from AND o.created_at < :to
          GROUP BY oi.product_id`,
        {
          replacements: {
            shopId,
            storeId: store.id,
            ids,
            from: `${from} 00:00:00`,
            to: moment(to).add(1, "day").format("YYYY-MM-DD 00:00:00"),
          },
        },
      )
    : [[]];
  const orderedById = new Map(
    orderedRows.map((r) => [r.product_id, Math.max(0, Number(r.qty) || 0)]),
  );
  const firstImage = (images) => {
    const list =
      typeof images === "string" ? JSON.parse(images || "[]") : images;
    return Array.isArray(list) && list.length ? list[0] : null;
  };
  const productRows = byProduct
    .filter((p) => infoById.has(p.product_id))
    .map((p) => {
      const pr = infoById.get(p.product_id);
      return {
        id: pr.id,
        name: pr.name,
        image: firstImage(pr.images),
        visitors: Number(p.visitors),
        views: Number(p.views),
        ordered: orderedById.get(pr.id) ?? 0,
      };
    });

  return {
    range,
    store: { id: store.id, name: store.name, logo: store.logo || null },
    current: cur.get(store.id) ?? empty,
    previous: prev.get(store.id) ?? empty,
    series,
    products: productRows,
  };
};

// Хайлтын лог (searchLogHelper.js) ижил зочин, хугацааг ашиглана
module.exports.BOT = BOT;
module.exports.visitorOf = visitorOf;
module.exports.visitDay = today;
module.exports.visitSpan = span;
