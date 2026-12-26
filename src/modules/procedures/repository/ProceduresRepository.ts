import { Op } from 'sequelize';

import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { ProceduresEntity } from '../entities/ProceduresEntity';
import { IProceduresRepository } from '../interfaces/IProceduresRepository';
import { IUpdateProcedureData } from '../interfaces/IUpdateProcedureData';

export class ProceduresRepository implements IProceduresRepository {
    public constructor(private readonly proceduresEntity = ProceduresEntity) {}

    public async createProcedure(
        name: string,
        description: string,
        duration: number,
        price: number,
        business_id: string,
        photo: string | null,
        procedures_categories_id: string | null,
    ): Promise<ProceduresEntity> {
        try {
            const data = await this.proceduresEntity.create({
                name,
                description,
                duration,
                price,
                business_id,
                photo,
                procedures_categories_id,
            });

            return data;
        } catch (error) {
            emitConsole(error);
            throw new Error('Erro ao criar procedimento');
        }
    }

    public async verifyExistsProcedureByName(
        name: string,
        business_id: string | null,
        ignoredId?: string,
    ): Promise<boolean> {
        try {
            const data = await this.proceduresEntity.findOne({
                where: {
                    name,
                    business_id,
                    ...(ignoredId && { id: { [Op.ne]: ignoredId } }),
                },
            });

            return !!data;
        } catch (error) {
            emitConsole(error);
            throw new Error('Erro ao verificar se existe procedimento por nome');
        }
    }

    public async getProcedureById(
        procedureId: string,
        business_id: string | null,
    ): Promise<ProceduresEntity | null> {
        try {
            return await this.proceduresEntity.findOne({
                where: { id: procedureId, business_id },
            });
        } catch (error) {
            emitConsole(error);
            throw new Error('Erro ao buscar procedimento por ID');
        }
    }

    public async getPublicProcedureById(procedureId: string): Promise<ProceduresEntity | null> {
        try {
            return await this.proceduresEntity.findByPk(procedureId);
        } catch (error) {
            emitConsole(error);
            throw new Error('Erro ao buscar procedimento por ID');
        }
    }

    public async getAllProceduresByBusiness(business_id: string): Promise<ProceduresEntity[]> {
        try {
            const data = await this.proceduresEntity.findAll({
                where: {
                    business_id,
                },
            });

            return data;
        } catch (error) {
            emitConsole(error);
            throw new Error('Erro ao buscar procedimentos');
        }
    }

    public async updateProcedure(
        procedureId: string,
        business_id: string | null,
        updateData: Partial<IUpdateProcedureData>,
    ): Promise<ProceduresEntity | null> {
        try {
            await this.proceduresEntity.update(updateData, {
                where: { id: procedureId, business_id },
            });

            return await this.getProcedureById(procedureId, business_id);
        } catch (error) {
            emitConsole(error);
            throw new Error('Erro ao editar procedimentos');
        }
    }

    public async deleteProcedure(
        procedureId: string,
        business_id: string | null,
    ): Promise<boolean> {
        try {
            const bool = await this.proceduresEntity.destroy({
                where: { id: procedureId, business_id },
            });

            return !!bool;
        } catch (error) {
            emitConsole(error);
            throw new Error('Erro ao deletar procedimentos');
        }
    }
}
