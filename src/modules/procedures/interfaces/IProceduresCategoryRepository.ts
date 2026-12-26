import { ProcedureCategoryEntity } from '../entities/ProcedureCategoryEntity';

export interface IProceduresCategoryRepository {
    createProcedureCategory(name: string, business_id: string): Promise<ProcedureCategoryEntity>;
    verifyExistsProcedureCategoryByName(
        name: string,
        business_id: string | null,
        ignoredId?: string,
    ): Promise<boolean>;
    verifyExistsProcedureCategoryById(
        procedureCategoryId: string,
        business_id: string | null,
    ): Promise<boolean>;
    getAllProceduresCategoryByBusiness(business_id: string): Promise<ProcedureCategoryEntity[]>;
    deleteProcedureCategory(
        procedureCategoryId: string,
        business_id: string | null,
    ): Promise<boolean>;
    editProcedureCategory(
        procedureCategoryId: string,
        business_id: string | null,
        name: string,
    ): Promise<ProcedureCategoryEntity | null>;
}
