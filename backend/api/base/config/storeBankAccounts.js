// Борлуулагчийн данс: /api/base/storeBankAccounts
const { storeBankAccounts } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: storeBankAccounts,
  middleware: adminRead,
};
