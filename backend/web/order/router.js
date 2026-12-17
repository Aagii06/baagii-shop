const router = require("express").Router();
const controller = require("./controller");

router.get("/", controller.list);
router.get("/:id", controller.show);
router.post("/", controller.create);
router.post("/:id/pay", controller.pay);
router.post("/:id/cancel", controller.cancel);
router.post("/:id/qpay", controller.createQpayInvoice);
router.get("/:id/qpay", controller.checkQpay);

module.exports = router;
