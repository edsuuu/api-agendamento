/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-var-requires */
/* eslint-disable @typescript-eslint/explicit-function-return-type */
const bcrypt = require('bcrypt');
const { randomUUID } = require('crypto');

module.exports = {
    async up(queryInterface, Sequelize) {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('Os usuários de exemplo têm senha conhecida e não entram em produção');
        }

        try {
            await queryInterface.bulkInsert('users', [
                {
                    id: randomUUID(),
                    name: 'edsu',
                    email: 'edson@admin.com',
                    password: await bcrypt.hash('12345678', 12),
                    photo: null,
                    number_phone: '+5511987654321',
                    permission: 'admin',
                    api_key: randomUUID(),
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Jhony',
                    email: 'jhony@admin.com',
                    password: await bcrypt.hash('12345678', 12),
                    photo: null,
                    number_phone: '+5511987654321',
                    permission: 'admin',
                    api_key: randomUUID(),
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'João',
                    email: 'joao@admin.com',
                    password: await bcrypt.hash('12345678', 12),
                    photo: null,
                    number_phone: '+5511987654321',
                    permission: 'admin',
                    api_key: randomUUID(),
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Lorena',
                    email: 'lorena@costumer.com',
                    password: await bcrypt.hash('12345678', 12),
                    photo: null,
                    number_phone: '+5511912345678',
                    permission: 'costumer',
                    api_key: randomUUID(),
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Douglas',
                    email: 'douglas@costumer.com',
                    password: await bcrypt.hash('12345678', 12),
                    photo: null,
                    number_phone: '+5511912345678',
                    permission: 'costumer',
                    api_key: randomUUID(),
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Amanda',
                    email: 'amanda@costumer.com',
                    password: await bcrypt.hash('12345678', 12),
                    photo: null,
                    number_phone: '+5511912345678',
                    permission: 'costumer',
                    api_key: randomUUID(),
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Thais',
                    email: 'thais@client.com',
                    password: await bcrypt.hash('12345678', 12),
                    photo: null,
                    number_phone: '+5511912345678',
                    permission: 'client',
                    api_key: randomUUID(),
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Roberto',
                    email: 'roberto@client.com',
                    password: await bcrypt.hash('12345678', 12),
                    photo: null,
                    number_phone: '+5511912345678',
                    permission: 'client',
                    api_key: randomUUID(),
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Nayara',
                    email: 'nayara@client.com',
                    password: await bcrypt.hash('12345678', 12),
                    photo: null,
                    number_phone: '+5511912345678',
                    permission: 'client',
                    api_key: randomUUID(),
                    created_at: new Date(),
                    updated_at: new Date(),
                },
            ]);
        } catch (error) {
            console.error(error);
        }
    },

    async down(queryInterface, Sequelize) {
        return queryInterface.bulkDelete('users', {
            email: {
                [Sequelize.Op.in]: [
                    'edson@admin.com',
                    'jhony@admin.com',
                    'joao@admin.com',
                    'lorena@costumer.com',
                    'douglas@costumer.com',
                    'amanda@costumer.com',
                    'thais@client.com',
                    'roberto@client.com',
                    'nayara@client.com',
                ],
            },
        });
    },
};
