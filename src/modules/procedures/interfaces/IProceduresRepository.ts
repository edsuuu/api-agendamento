import { ProceduresEntity } from '../entities/ProceduresEntity';

import { IUpdateProcedureData } from './IUpdateProcedureData';

export interface IProceduresRepository {
    createProcedure(
        name: string,
        description: string,
        duration: number,
        price: number,
        business_id: string,
        photo: string | null,
        procedures_categories_id: string | null,
    ): Promise<ProceduresEntity> | Error;
    verifyExistsProcedureByName(
        name: string,
        business_id: string | null,
        ignoredId?: string,
    ): Promise<boolean>;
    updateProcedure(
        procedureId: string,
        business_id: string | null,
        updateData: Partial<IUpdateProcedureData>,
    ): Promise<ProceduresEntity | null>;
    getProcedureById(
        procedureId: string,
        business_id: string | null,
    ): Promise<ProceduresEntity | null>;
    getPublicProcedureById(procedureId: string): Promise<ProceduresEntity | null>;
    deleteProcedure(procedureId: string, business_id: string | null): Promise<boolean>;
    getAllProceduresByBusiness(business_id: string): Promise<ProceduresEntity[]>;
}
