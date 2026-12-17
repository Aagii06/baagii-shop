"use strict";

// Дэлгүүрийн хандалтын дэлгэрэнгүйд "их үзсэн бараа" харуулахын тулд аль барааг үзсэнийг хадгална.
// kind=store мөрөнд product_id = 0. Өмнөх мөрүүдэд бараа мэдэгдэхгүй тул 0 хэвээр үлдэнэ.
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("storeVisits", "product_id", {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0,
      after: "kind",
    });
    await queryInterface.removeIndex("storeVisits", "storeVisits_unique_visit");
    await queryInterface.addIndex(
      "storeVisits",
      ["shop_id", "store_id", "kind", "product_id", "day", "visitor"],
      {
        unique: true,
        name: "storeVisits_unique_visit",
      },
    );
  },

  async down(queryInterface) {
    // Нэг зочин нэг өдөр олон бараа үзсэн мөрүүдийг нэгтгэхгүйгээр хуучин unique түлхүүр тавих боломжгүй.
    await queryInterface.sequelize.query(
      `DELETE a FROM storeVisits a JOIN storeVisits b
         ON a.shop_id = b.shop_id AND a.store_id = b.store_id AND a.kind = b.kind AND a.day = b.day
        AND a.visitor = b.visitor AND a.id > b.id`,
    );
    await queryInterface.removeIndex("storeVisits", "storeVisits_unique_visit");
    await queryInterface.addIndex(
      "storeVisits",
      ["shop_id", "store_id", "kind", "day", "visitor"],
      {
        unique: true,
        name: "storeVisits_unique_visit",
      },
    );
    await queryInterface.removeColumn("storeVisits", "product_id");
  },
};
