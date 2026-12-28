// Аймаг/сум/баг (бүх дэлгүүрт нийтлэг): /api/base/locations
const { locations } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: locations,
  middleware: adminRead,
};
