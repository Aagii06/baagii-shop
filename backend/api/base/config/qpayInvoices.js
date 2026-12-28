// QPay нэхэмжлэл: /api/base/qpayInvoices
const { qpayInvoices } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: qpayInvoices,
  middleware: adminRead,
};
