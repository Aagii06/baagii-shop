const router = require("express").Router();
const controller = require("./controller");

router.get("/", controller.list);
router.get("/:id", controller.show);

module.exports = router;
