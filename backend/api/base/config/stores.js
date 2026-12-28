// Борлуулагч дэлгүүр; бичих нь api/store: /api/base/stores
const { stores } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: stores,
  middleware: adminRead,
};
