/* eslint-disable @typescript-eslint/explicit-function-return-type */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('business_hours', {
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                allowNull: false,
                primaryKey: true,
            },
            business_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'business',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'CASCADE',
            },
            weekday: {
                type: Sequelize.TINYINT,
                allowNull: false,
                comment: '0 é domingo, 6 é sábado',
            },
            opens_at: {
                type: Sequelize.TIME,
                allowNull: false,
            },
            closes_at: {
                type: Sequelize.TIME,
                allowNull: false,
                comment: 'Vai até 24:00:00',
            },
            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            },
            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
            },
        });

        await queryInterface.addIndex('business_hours', ['business_id', 'weekday', 'opens_at'], {
            unique: true,
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('business_hours');
    },
};
