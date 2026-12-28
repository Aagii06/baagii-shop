// Дэлгүүрийн данс: /api/base/shopBankAccounts
const { shopBankAccounts } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: shopBankAccounts,
  middleware: adminRead,
};
