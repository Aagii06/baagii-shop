const router = require("express").Router();
const { isAdmin } = require("../../middleware/auth");
const { byAndAt } = require("../../middleware/timeStamp");
const controller = require("./controller");

// Борлуулагч (SHOPPER) захиалга харахгүй, өөрчлөхгүй — зөвхөн ADMIN
router.use(isAdmin);
router.route("/").get(controller.list).post(byAndAt, controller.create);
// ?range=today|yesterday|week|month
router.get("/sales", controller.sales);
router.get("/:id", controller.show);
router.put("/:id/status", byAndAt, controller.setStatus);
router.post("/:id/return", byAndAt, controller.returnItem);
router.post("/:id/cancel", byAndAt, controller.cancel);

module.exports = router;
