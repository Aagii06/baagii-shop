const { ok, handle } = require("../../helper/helper");
const ga = require("../../helper/gaHelper");
const { storeVisitStats, STORE_VISIT_RANGES } = require("../../helper/storeVisitHelper");
const { users } = require("../../models");
const { roles } = require("../../config/constants");

// GET /analytics?range=today|yesterday|week|month
module.exports.overview = handle("analyticsOverview", async (req, res) => {
  const range = ga.RANGES[req.query.range] ? req.query.range : "today";
  return ok(res, await ga.overview(req.shopId, range));
});

// GET /analytics/stores?range=today|yesterday|week|month — дэлгүүр бүрийн зочин, үзэлт
module.exports.storeVisits = handle("analyticsStoreVisits", async (req, res) => {
  const range = STORE_VISIT_RANGES[req.query.range] ? req.query.range : "today";
  if (req.loggedUser?.role === roles.admin) return ok(res, await storeVisitStats(req.shopId, range));
  const me = await users.findOne({ where: { id: req.loggedUser?.id, shop_id: req.shopId }, attributes: ["store_id"], raw: true });
  if (!me?.store_id) return ok(res, { range, rows: [] });
  return ok(res, await storeVisitStats(req.shopId, range, me.store_id));
});
