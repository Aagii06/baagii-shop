// Дэлгүүр — зөвхөн өөрийнх нь: /api/base/shops
const { shops } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: shops,
  middleware: adminRead,
  scope: (req) => ({ id: req.shopId }),
};
