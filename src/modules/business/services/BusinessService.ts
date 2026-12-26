import { sequelizeConnection } from '../../../config/db/database';
import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { ISegmentsTypesRepository } from '../../segments/intefaces/ISegmentsTypesRepository';
import { IUserRepository } from '../../users/interfaces/IUserRepository';
import { BusinessEntity } from '../entities/BusinessEntity';
import { IBUsiness } from '../interface/IBusiness';
import { IBusinessRepository } from '../interface/IBusinessRepository';
import { IBusinessSegmentsTypesRepository } from '../interface/IBusinessSegmentsTypesRepository';
import { IBusinessService } from '../interface/IBusinessService';

export class BusinessService implements IBusinessService {
    public constructor(
        private readonly businessRepository: IBusinessRepository,
        private readonly userRepository: IUserRepository,
        private readonly segmentTypesRepository: ISegmentsTypesRepository,
        private readonly businessSegmentsTypesRepository: IBusinessSegmentsTypesRepository,
    ) {}

    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
    public async getAlldataBusinessAndUser(idUser: string) {
        try {
            const getDataUser = await this.userRepository.getDataByUser(idUser);

            if (!getDataUser) {
                throw new Error('Usuário não encontrado');
            }

            const getDataBusiness = await this.businessRepository.getAllBusinessByIdUser(idUser);

            return {
                id: getDataUser.id,
                name: getDataUser.name,
                email: getDataUser.email,
                permission: getDataUser.permission,
                business: getDataBusiness ?? null,
            };
        } catch (error) {
            emitConsole(error);
            throw new Error('Error ao trazer dados');
        }
    }

    // Trava o usuário: dois pedidos ao mesmo tempo criariam dois comércios.
    public async createBusiness(
        idUser: string,
        name: string,
        segment_type_id: string,
    ): Promise<{ id: string; name: string } | Error> {
        if (!(await this.segmentTypesRepository.verifySegmentTypeExists(segment_type_id))) {
            return new Error('Segmento não existe');
        }

        return sequelizeConnection.transaction(async (transaction) => {
            await this.userRepository.lockUser(idUser, transaction);

            if (await this.businessRepository.getIdBusinessWithIdUser(idUser, transaction)) {
                return new Error('Usuário já possui comércio');
            }

            const business = await this.businessRepository.createBusiness(
                name,
                idUser,
                transaction,
            );

            if (business instanceof Error) {
                throw business;
            }

            await this.businessSegmentsTypesRepository.createBondBusinessSegmentsTypes(
                business.id,
                segment_type_id,
                transaction,
            );

            return business;
        });
    }

    public async updateBusiness(
        idBusiness: string,
        data: Partial<IBUsiness>,
    ): Promise<BusinessEntity | Error | null> {
        return this.businessRepository.updateBusiness(idBusiness, data);
    }
}
