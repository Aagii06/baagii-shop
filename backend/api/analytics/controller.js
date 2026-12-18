const { ok, fail, handle } = require("../../helper/helper");
const ga = require("../../helper/gaHelper");
const {
  storeVisitStats,
  storeVisitDetail,
  STORE_VISIT_RANGES,
} = require("../../helper/storeVisitHelper");
const { searchStats } = require("../../helper/searchLogHelper");
const { users } = require("../../models");
const { roles } = require("../../config/constants");

// GET /analytics?range=today|yesterday|week|month
module.exports.overview = handle("analyticsOverview", async (req, res) => {
  const range = ga.RANGES[req.query.range] ? req.query.range : "today";
  return ok(res, await ga.overview(req.shopId, range));
});

// GET /analytics/stores?range=today|yesterday|week|month — дэлгүүр бүрийн зочин, үзэлт
module.exports.storeVisits = handle(
  "analyticsStoreVisits",
  async (req, res) => {
    const range = STORE_VISIT_RANGES[req.query.range]
      ? req.query.range
      : "today";
    if (req.loggedUser?.role === roles.admin)
      return ok(res, await storeVisitStats(req.shopId, range));
    const me = await users.findOne({
      where: { id: req.loggedUser?.id, shop_id: req.shopId },
      attributes: ["store_id"],
      raw: true,
    });
    if (!me?.store_id) return ok(res, { range, rows: [] });
    return ok(res, await storeVisitStats(req.shopId, range, me.store_id));
  },
);

// GET /analytics/stores/:id?range=… — нэг дэлгүүрийн дэлгэрэнгүй хандалт. Борлуулагч зөвхөн өөрийнхийгөө.
module.exports.storeVisitDetail = handle(
  "analyticsStoreVisitDetail",
  async (req, res) => {
    const range = STORE_VISIT_RANGES[req.query.range]
      ? req.query.range
      : "today";
    const id = Number(req.params.id);
    if (req.loggedUser?.role !== roles.admin) {
      const me = await users.findOne({
        where: { id: req.loggedUser?.id, shop_id: req.shopId },
        attributes: ["store_id"],
        raw: true,
      });
      if (!me?.store_id || me.store_id !== id)
        return fail(res, "Дэлгүүр олдсонгүй");
    }
    const data = await storeVisitDetail(req.shopId, id, range);
    if (!data) return fail(res, "Дэлгүүр олдсонгүй");
    return ok(res, data);
  },
);

// GET /analytics/search?range=… — их хайсан үгс, илэрц олдоогүй хайлт (ADMIN)
module.exports.search = handle("analyticsSearch", async (req, res) => {
  const range = STORE_VISIT_RANGES[req.query.range] ? req.query.range : "today";
  return ok(res, await searchStats(req.shopId, range));
});
