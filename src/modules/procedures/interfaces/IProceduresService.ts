import { ProcedureCategoryEntity } from '../entities/ProcedureCategoryEntity';
import { ProceduresEntity } from '../entities/ProceduresEntity';

export interface IProceduresService {
    gellAllProceduresByBusiness(idBusiness: string): Promise<ProceduresEntity[]>;
    getOneProcedure(idProcedure: string): Promise<ProceduresEntity | null>;
    createdNewProcedure(
        name: string,
        description: string,
        duration: number,
        price: number,
        business_id: string,
        photo: string | undefined,
        procedures_categories_id: string | undefined,
    ): Promise<ProceduresEntity | Error>;
    updateProcedure(
        name: string | undefined,
        description: string | undefined,
        duration: string | number | undefined,
        price: string | number | undefined,
        idProcedure: string,
        business_id: string | null,
        procedures_categories_id: string | undefined,
        photo: string | undefined,
    ): Promise<ProceduresEntity | Error | null>;
    deleteProcedure(idProcedure: string, business_id: string | null): Promise<boolean>;
    createdNewProcedureCategory(
        name: string,
        business_id: string,
    ): Promise<ProcedureCategoryEntity | Error>;
    gellAllProceduresCategoryByBusiness(idBusiness: string): Promise<ProcedureCategoryEntity[]>;
    deleteProcedureCategory(
        idProcedureCategory: string,
        business_id: string | null,
    ): Promise<boolean>;
    updateProcedureCategory(
        name: string,
        idProcedureCategory: string,
        business_id: string | null,
    ): Promise<ProcedureCategoryEntity | Error | null>;
}
