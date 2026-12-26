import { BusinessEntity } from '../entities/BusinessEntity';

import { IBUsiness } from './IBusiness';

export interface IBusinessService {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getAlldataBusinessAndUser(idUser: string): Promise<any>;
    createBusiness(
        idUser: string,
        name: string,
        segment_type_id: string,
    ): Promise<{ id: string; name: string } | Error>;
    updateBusiness(
        idBusiness: string,
        data: Partial<IBUsiness>,
    ): Promise<BusinessEntity | Error | null>;
}
