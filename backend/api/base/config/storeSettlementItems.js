// Тооцооны мөр — storeSettlements-аар дэлгүүрт хамаарна: /api/base/storeSettlementItems
const { storeSettlementItems, storeSettlements } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: storeSettlementItems,
  middleware: adminRead,
  parent: { column: "settlement_id", model: storeSettlements },
};
