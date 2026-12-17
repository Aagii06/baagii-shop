const router = require("express").Router();
const controller = require("./controller");

router.get("/thumbnail/:name", controller.thumbnail);
router.get("/grid/:name", controller.grid);
router.get("/icon/:name", controller.icon);
router.get("/:name", controller.main);

module.exports = router;
