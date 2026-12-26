import { IUserProfile } from './IUserProfile';

export interface IUserService {
    updateProfile(
        idUser: string,
        name: string | undefined,
        number_phone: string | undefined,
        photo: string | undefined,
    ): Promise<IUserProfile>;

    updatePassword(
        idUser: string,
        currentPassword: unknown,
        newPassword: string,
        currentToken: string,
    ): Promise<Error | null>;

    createUserClient(
        name: string,
        email: string,
        password: string,
        photo: string,
        number_phone: string,
    ): Promise<{ id: string; name: string; email: string } | Error>;

    createUserAdmin(
        name: string,
        email: string,
        password: string,
        photo: string,
        number_phone: string,
    ): Promise<{ id: string; name: string; email: string } | Error>;

    createUserBusiness(
        name: string,
        email: string,
        name_business: string,
        password: string,
        photo: string,
        number_phone: string,
        segment_type_id: string,
    ): Promise<{ id: string; name: string; email: string } | Error>;
}
