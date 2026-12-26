/* eslint-disable quotes */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-var-requires */
/* eslint-disable @typescript-eslint/explicit-function-return-type */

const { randomUUID } = require('crypto');

module.exports = {
    async up(queryInterface, Sequelize) {
        try {
            const servicoID = await queryInterface.sequelize.query(
                "SELECT id FROM segments WHERE name = 'Serviços' LIMIT 1;",
                { type: Sequelize.QueryTypes.SELECT },
            );

            if (servicoID === null) {
                return new Error('Segmento Serviços não encontrado');
            }

            const bemEstarID = await queryInterface.sequelize.query(
                "SELECT id FROM segments WHERE name = 'Bem estar' LIMIT 1;",
                { type: Sequelize.QueryTypes.SELECT },
            );

            if (bemEstarID === null) {
                return new Error('Segmento Serviços não encontrado');
            }

            const saudeID = await queryInterface.sequelize.query(
                "SELECT id FROM segments WHERE name = 'Saúde' LIMIT 1;",
                { type: Sequelize.QueryTypes.SELECT },
            );

            if (saudeID === null) {
                return new Error('Segmento Serviços não encontrado');
            }

            const belezaID = await queryInterface.sequelize.query(
                "SELECT id FROM segments WHERE name = 'Beleza' LIMIT 1;",
                { type: Sequelize.QueryTypes.SELECT },
            );

            if (belezaID === null) {
                return new Error('Segmento Serviços não encontrado');
            }

            const agendaInteligenteID = await queryInterface.sequelize.query(
                "SELECT id FROM segments WHERE name = 'Agenda inteligente' LIMIT 1;",
                { type: Sequelize.QueryTypes.SELECT },
            );

            if (agendaInteligenteID === null) {
                return new Error('Segmento Serviços não encontrado');
            }

            await queryInterface.bulkInsert('segments_types', [
                {
                    id: randomUUID(),
                    name: 'Clínica de Estética',
                    segment_id: belezaID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Esmalteria e manicure',
                    segment_id: belezaID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Salão de beleza',
                    segment_id: belezaID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Barbearia',
                    segment_id: belezaID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Maquiagem',
                    segment_id: belezaID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Sobrancelhas e Cílios',
                    segment_id: belezaID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Depilação',
                    segment_id: belezaID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Cabeleireiro',
                    segment_id: belezaID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Acupuntura',
                    segment_id: bemEstarID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Massagem',
                    segment_id: bemEstarID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Yoga e Pilates',
                    segment_id: bemEstarID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'SPA',
                    segment_id: bemEstarID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Psicologia e Pedagogia',
                    segment_id: bemEstarID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Quiropraxia',
                    segment_id: bemEstarID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Personal e Fitness',
                    segment_id: bemEstarID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Terapias Holísticas',
                    segment_id: bemEstarID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Psiquiatra',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Endocrinologista',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Podologia',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Cardiologista',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Fisioterapia',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Neurologista',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Dermatologia',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Clínica Odontológica',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Pediatra',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Consultório Médico',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Clínica Oftalmológica',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Geriatra',
                    segment_id: saudeID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Pet Shop',
                    segment_id: servicoID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Oficina Mecânica',
                    segment_id: servicoID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Coloração Pessoal',
                    segment_id: servicoID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Serviços Automotivos',
                    segment_id: servicoID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Tatuagem e Piercing',
                    segment_id: servicoID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Consultoria de Estilo',
                    segment_id: servicoID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Clínica Veterinária',
                    segment_id: servicoID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Consultas',
                    segment_id: agendaInteligenteID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Mentorias',
                    segment_id: agendaInteligenteID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Locação de Quadras',
                    segment_id: agendaInteligenteID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Coworking',
                    segment_id: agendaInteligenteID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Professores',
                    segment_id: agendaInteligenteID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                {
                    id: randomUUID(),
                    name: 'Reuniões',
                    segment_id: agendaInteligenteID[0].id,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
            ]);
        } catch (error) {
            console.error(error);
        }
    },

    async down(queryInterface) {
        // Remover todos os registros da tabela segments_types
        await queryInterface.bulkDelete('segments_types', null, {});
    },
};
