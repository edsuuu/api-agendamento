/* eslint-disable @typescript-eslint/explicit-function-return-type */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('appointments', {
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
            procedure_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: 'procedures',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
            },
            client_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: 'users',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
            },
            client_name: {
                type: Sequelize.STRING(128),
                allowNull: false,
            },
            procedure_name: {
                type: Sequelize.STRING(100),
                allowNull: false,
            },
            price: {
                type: Sequelize.DECIMAL(10, 2),
                allowNull: false,
            },
            starts_on: {
                type: Sequelize.DATEONLY,
                allowNull: false,
                comment: 'Dia do atendimento no fuso do comércio',
            },
            starts_at: {
                type: Sequelize.DATE,
                allowNull: false,
            },
            ends_at: {
                type: Sequelize.DATE,
                allowNull: false,
            },
            status: {
                type: Sequelize.ENUM('scheduled', 'confirmed', 'completed', 'canceled', 'no_show'),
                allowNull: false,
                defaultValue: 'scheduled',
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

        await queryInterface.addIndex('appointments', ['business_id', 'starts_at']);
        await queryInterface.addIndex('appointments', ['business_id', 'starts_on']);
        await queryInterface.addIndex('appointments', ['client_id', 'starts_on']);
    },

    async down(queryInterface) {
        await queryInterface.dropTable('appointments');
    },
};
