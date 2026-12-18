"use strict";

// Вэб/апп-ын хайлт (helper/searchLogHelper.js): нэг зочин нэг өдөр нэг үгийг хайхад нэг мөр;
// searches нь тэр өдөр хэдэн удаа хайсан, results нь сүүлд хайхад хэдэн бараа олдсон нь.
// Админы "Хандалт" дахь их хайсан / илэрц олдоогүй үгс, вэбийн "Түгээмэл хайлт"-д ашиглана.
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      "searchLogs",
      {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        shop_id: { type: Sequelize.INTEGER, allowNull: false },
        query: { type: Sequelize.STRING(100), allowNull: false },
        day: { type: Sequelize.STRING(10), allowNull: false },
        visitor: { type: Sequelize.STRING(32), allowNull: false },
        results: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        searches: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 1,
        },
      },
      { charset: "utf8mb4", collate: "utf8mb4_unicode_ci" },
    );
    await queryInterface.addIndex(
      "searchLogs",
      ["shop_id", "query", "day", "visitor"],
      { unique: true, name: "searchLogs_unique_search" },
    );
    await queryInterface.addIndex("searchLogs", ["shop_id", "day"]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("searchLogs");
  },
};
