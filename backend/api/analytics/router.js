const router = require("express").Router();
const { isAdmin } = require("../../middleware/auth");
const controller = require("./controller");

// Дэлгүүр бүрийн хандалт (helper/storeVisitHelper.js) — ADMIN бүгдийг, борлуулагч өөрийн дэлгүүрийг
router.get("/stores", controller.storeVisits);

// Google Analytics 4-ийн хандалтын тойм (ADMIN) — helper/gaHelper.js
router.use(isAdmin);
router.get("/", controller.overview);

module.exports = router;
