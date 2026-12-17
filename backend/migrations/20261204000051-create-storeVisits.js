"use strict";

// Дэлгүүр бүрийн хандалт (helper/storeVisitHelper.js): вэб/апп-аар дэлгүүрийн хуудас (kind=store) эсвэл
// тухайн дэлгүүрийн барааг (kind=product) үзэхэд өдөрт зочин бүрт нэг мөр; views нь тэр өдрийн нийт үзэлт.
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "storeVisits",
      {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        shop_id: { type: Sequelize.INTEGER, allowNull: false },
        store_id: { type: Sequelize.INTEGER, allowNull: false },
        kind: { type: Sequelize.STRING(10), allowNull: false },
        day: { type: Sequelize.STRING(10), allowNull: false },
        visitor: { type: Sequelize.STRING(32), allowNull: false },
        views: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      },
      { charset: "utf8mb4", collate: "utf8mb4_unicode_ci" },
    );
    await queryInterface.addIndex(
      "storeVisits",
      ["shop_id", "store_id", "kind", "day", "visitor"],
      {
        unique: true,
        name: "storeVisits_unique_visit",
      },
    );
    await queryInterface.addIndex("storeVisits", ["shop_id", "day"]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("storeVisits");
  },
};
