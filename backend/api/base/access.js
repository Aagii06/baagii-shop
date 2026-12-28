// api/base/config/*-ийн эрхийн бэлэн багцууд
const { isAdmin } = require("../../middleware/auth");

// ADMIN зөвхөн харна: бичих нь өөрийн модулиар (бизнесийн логиктой)
module.exports.adminRead = { list: isAdmin, lookup: isAdmin, show: isAdmin };

// ADMIN бүгдийг хийнэ
module.exports.adminAll = {
  ...module.exports.adminRead,
  create: isAdmin,
  update: isAdmin,
  destroy: isAdmin,
};
