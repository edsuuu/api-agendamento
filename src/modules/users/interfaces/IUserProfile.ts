import { IUser } from './IUser';

export type IUserProfile = Pick<IUser, 'id' | 'name' | 'number_phone' | 'photo'>;
