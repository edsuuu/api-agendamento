import { Transaction, UniqueConstraintError } from 'sequelize';

import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { BusinessEntity } from '../entities/BusinessEntity';
import { IBUsiness } from '../interface/IBusiness';
import { IBusinessRepository } from '../interface/IBusinessRepository';

export class BusinessRepository implements IBusinessRepository {
    public constructor(private readonly business = BusinessEntity) {}

    public async createBusiness(
        nameBusiness: string,
        idUser: string,
        transaction?: Transaction,
    ): Promise<{ id: string; name: string } | Error> {
        try {
            const { dataValues } = await this.business.create(
                {
                    name: nameBusiness,
                    user_id: idUser,
                },
                { transaction },
            );

            const id = dataValues.id;
            const name = dataValues.name;

            return { id, name };
        } catch (error) {
            emitConsole(error);
            throw new Error('Error criar business');
        }
    }

    public async getAllBusinessByIdUser(idUser: string): Promise<BusinessEntity | null> {
        try {
            const data = await this.business.findOne({
                where: {
                    user_id: idUser,
                },
            });

            return data?.dataValues;
        } catch (error) {
            emitConsole(error);
            throw new Error('Error criar business');
        }
    }

    public async getIdBusinessWithIdUser(
        idUser: string,
        transaction?: Transaction,
    ): Promise<string | undefined> {
        try {
            const data = await this.business.findOne({
                where: {
                    user_id: idUser,
                },
                transaction,
            });

            return data?.dataValues.id;
        } catch (error) {
            emitConsole(error);
            throw new Error('Error ao buscar Business ou business não existe.');
        }
    }

    public async getBusinessById(idBusiness: string): Promise<BusinessEntity | null> {
        return this.business.findByPk(idBusiness);
    }

    public async lockBusiness(
        idBusiness: string,
        transaction: Transaction,
    ): Promise<BusinessEntity | null> {
        return this.business.findByPk(idBusiness, { transaction, lock: transaction.LOCK.UPDATE });
    }

    public async updateBusiness(
        idBusiness: string,
        data: Partial<IBUsiness>,
    ): Promise<BusinessEntity | Error | null> {
        try {
            await this.business.update(data, { where: { id: idBusiness } });

            return await this.business.findByPk(idBusiness);
        } catch (error) {
            if (error instanceof UniqueConstraintError) {
                return new Error('Documento já cadastrado');
            }

            emitConsole(error);
            throw new Error('Erro ao atualizar comércio');
        }
    }
}
