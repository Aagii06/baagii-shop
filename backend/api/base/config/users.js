// Админ самбарын хэрэглэгч; бичих нь api/user (нууц үг hash): /api/base/users
const { users } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: users,
  middleware: adminRead,
  hidden: ["password"],
};
