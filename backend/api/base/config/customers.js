// Худалдан авагч: /api/base/customers
const { customers } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: customers,
  middleware: adminRead,
};
