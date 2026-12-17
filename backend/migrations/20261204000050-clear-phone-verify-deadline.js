"use strict";

// Утсаа баталгаажуулаагүй хэрэглэгчийн эрхийг хаахаа больсон (helper/phoneVerify.js) —
// одоо байгаа бүх хугацааг хоосолно. Хэрэглэгчийн мэдээлэл устахгүй.
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "UPDATE users SET phone_verify_deadline = NULL WHERE phone_verify_deadline IS NOT NULL",
    );
  },

  async down() {},
};
