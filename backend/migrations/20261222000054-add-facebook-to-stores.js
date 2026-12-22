"use strict";

// Дэлгүүрийн Facebook хуудасны холбоос — борлуулагч өөрөө хадгална (PUT /store/own/facebook),
// вэб/апп-ын дэлгүүрийн хуудсанд товчоор харагдана
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("stores", "facebook", {
      type: Sequelize.STRING(255),
      allowNull: true,
      after: "logo",
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("stores", "facebook");
  },
};
