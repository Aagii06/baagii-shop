const router = require("express").Router();
const controller = require("./controller");

router.get("/getActiveCarts", controller.activeCarts);
router.get("/getCartsProductCnt", controller.productCount);
router.post("/addProduct", controller.addProduct);
router.delete("/:id", controller.remove);

module.exports = router;
