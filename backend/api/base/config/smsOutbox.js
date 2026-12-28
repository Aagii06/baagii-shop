// SMS илгээх дараалал: shop_id-гүй тул нэг дэлгүүрийн админд бусад дэлгүүрийн утасны
// дугаар харагдах тул бүх үйлдэл хаалттай ("Passive action")
const { smsOutbox } = require("../../../models");

module.exports = { model: smsOutbox, middleware: {} };
