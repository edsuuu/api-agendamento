import { Transaction } from 'sequelize';

import { Permissions } from './EnumPermissions';
import { IUser } from './IUser';

export interface IUserRepository {
    createUser(
        received_name: string,
        received_email: string,
        received_password: string | null,
        received_photo: string,
        received_number_phone: string | null,
        received_api_key: string,
        received_permission: Permissions,
        transaction?: Transaction,
    ): Promise<{ id: string; name: string; email: string; permission: string } | Error>;

    verifyEmailExists(emailReceived: string): Promise<boolean>;
    getAllDataUser(emailReceived: string): Promise<IUser | undefined>;
    getDataByUser(idUser: string): Promise<IUser | undefined>;
    updateUser(idUser: string, data: Partial<IUser>, transaction?: Transaction): Promise<void>;
    lockUser(idUser: string, transaction: Transaction): Promise<void>;
    findByEmail(emailReceived: string): Promise<IUser | undefined>;
}
