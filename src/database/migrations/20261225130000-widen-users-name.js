/* eslint-disable @typescript-eslint/explicit-function-return-type */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.changeColumn('users', 'name', {
            type: Sequelize.STRING(128),
            allowNull: false,
        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('users', 'name', {
            type: Sequelize.STRING(20),
            allowNull: false,
        });
    },
};
