// Хаягийн төрөл (бүх дэлгүүрт нийтлэг): /api/base/addressTypes
const { addressTypes } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: addressTypes,
  middleware: adminRead,
};
