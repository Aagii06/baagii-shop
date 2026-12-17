const Sequelize = require("sequelize");
const { auditFields } = require("../utils/modelFields");

module.exports = (sequelize, DataTypes) => {
  class products extends Sequelize.Model {
    static associate({ categories, productVariants, stores }) {
      this.belongsTo(categories, { as: "category", foreignKey: "category_id" });
      this.belongsTo(stores, { as: "store", foreignKey: "store_id" });
      this.hasMany(productVariants, {
        as: "variants",
        foreignKey: "product_id",
      });
    }
  }

  products.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      shop_id: { type: DataTypes.INTEGER },
      // Борлуулагч дэлгүүр (stores)
      store_id: { type: DataTypes.INTEGER },
      category_id: { type: DataTypes.INTEGER },
      date: { type: DataTypes.STRING },
      name: { type: DataTypes.STRING },
      title: { type: DataTypes.STRING },
      description: { type: DataTypes.TEXT },
      // Файлын нэрс (file/router.js-ээр харуулна)
      images: { type: DataTypes.JSON },
      // Барааны сонголтууд, утга бүрийн зурагтай нь (helper/productHelper.js)
      attrs: { type: DataTypes.JSON },
      qty: { type: DataTypes.INTEGER, defaultValue: 0 },
      main_price: { type: DataTypes.DECIMAL(14, 2), defaultValue: 0 },
      price: { type: DataTypes.DECIMAL(14, 2), defaultValue: 0 },
      // Хямдралын хугацаа (YYYY-MM-DD, огноо багтаана); null бол хязгааргүй
      sale_start: { type: DataTypes.DATEONLY },
      sale_end: { type: DataTypes.DATEONLY },
      is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
      ...auditFields(DataTypes),
    },
    {
      sequelize,
      tableName: "products",
      modelName: "products",
      timestamps: false,
    },
  );

  products.softDelete = true;

  return products;
};
