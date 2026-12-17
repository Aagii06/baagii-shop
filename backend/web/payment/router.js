const router = require("express").Router();
const controller = require("./controller");

router.get("/methods", controller.methods);

module.exports = router;
