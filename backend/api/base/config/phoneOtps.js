// SMS баталгаажуулах код: /api/base/phoneOtps
const { phoneOtps } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: phoneOtps,
  middleware: adminRead,
  hidden: ["otp_hash"],
};
