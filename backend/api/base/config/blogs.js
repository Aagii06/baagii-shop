// Блог; бичих нь api/blog (slug үүсгэнэ): /api/base/blogs
const { blogs } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: blogs,
  middleware: adminRead,
};
