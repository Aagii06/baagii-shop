const router = require("express").Router();
const { rateLimit } = require("../../middleware/rateLimit");
const controller = require("./controller");

// Нэг IP-ээс минутад 60 хайлт хүртэл бүртгэнэ (лог дүүргэхээс хамгаална)
router.post(
  "/",
  rateLimit({ windowMs: 60 * 1000, max: 60, message: "Түр хүлээнэ үү" }),
  controller.record,
);
router.get("/popular", controller.popular);

module.exports = router;
