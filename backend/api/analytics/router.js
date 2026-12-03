const router = require("express").Router();
const { isAdmin } = require("../../middleware/auth");
const controller = require("./controller");

// Google Analytics 4-ийн хандалтын тойм (ADMIN) — helper/gaHelper.js
router.use(isAdmin);
router.get("/", controller.overview);

module.exports = router;
