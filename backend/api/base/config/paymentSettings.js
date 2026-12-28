// Төлбөрийн тохиргоо; хадгалах нь api/paymentSetting: /api/base/paymentSettings
const { paymentSettings } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: paymentSettings,
  middleware: adminRead,
  hidden: ["qpay_password"],
};
