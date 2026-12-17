const router = require("express").Router();
const controller = require("./controller");

router.get("/", controller.list);
router.get("/:slug", controller.show);

module.exports = router;
