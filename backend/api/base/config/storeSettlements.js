// Борлуулагчтай хийсэн тооцоо; бичих нь api/storeReport: /api/base/storeSettlements
const { storeSettlements } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: storeSettlements,
  middleware: adminRead,
};
