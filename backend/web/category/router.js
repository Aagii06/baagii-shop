const router = require("express").Router();
const controller = require("./controller");

router.get("/getCategoryTree", controller.tree);

module.exports = router;
