import { Transaction } from 'sequelize';

import { BusinessEntity } from '../entities/BusinessEntity';

import { IBUsiness } from './IBusiness';

export interface IBusinessRepository {
    createBusiness(
        nameBusiness: string,
        idUser: string,
        transaction?: Transaction,
    ): Promise<{ id: string; name: string } | Error>;
    getAllBusinessByIdUser(idUser: string): Promise<BusinessEntity | null>;
    getIdBusinessWithIdUser(idUser: string, transaction?: Transaction): Promise<string | undefined>;
    updateBusiness(
        idBusiness: string,
        data: Partial<IBUsiness>,
    ): Promise<BusinessEntity | Error | null>;
}
