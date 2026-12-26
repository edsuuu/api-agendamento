/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-var-requires */
/* eslint-disable @typescript-eslint/explicit-function-return-type */
const { randomUUID } = require('crypto');

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.bulkInsert('segments', [
            {
                id: randomUUID(),
                name: 'Beleza',
                created_at: new Date(),
                updated_at: new Date(),
            },
            {
                id: randomUUID(),
                name: 'Bem estar',
                created_at: new Date(),
                updated_at: new Date(),
            },
            {
                id: randomUUID(),
                name: 'Saúde',
                created_at: new Date(),
                updated_at: new Date(),
            },
            {
                id: randomUUID(),
                name: 'Serviços',
                created_at: new Date(),
                updated_at: new Date(),
            },
            {
                id: randomUUID(),
                name: 'Agenda inteligente',
                created_at: new Date(),
                updated_at: new Date(),
            },
        ]);
    },

    async down(queryInterface) {
        await queryInterface.bulkDelete('segments', null, {});
    },
};
