/* eslint-disable @typescript-eslint/no-explicit-any */
import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { ProcedureCategoryEntity } from '../entities/ProcedureCategoryEntity';
import { ProceduresEntity } from '../entities/ProceduresEntity';
import { IProceduresCategoryRepository } from '../interfaces/IProceduresCategoryRepository';
import { IProceduresRepository } from '../interfaces/IProceduresRepository';
import { IProceduresService } from '../interfaces/IProceduresService';
import { IUpdateProcedureData } from '../interfaces/IUpdateProcedureData';

export class ProceduresService implements IProceduresService {
    public constructor(
        private readonly proceduresRepository: IProceduresRepository,
        private readonly proceduresCategoryRepository: IProceduresCategoryRepository,
    ) {}

    public async gellAllProceduresByBusiness(idBusiness: string): Promise<ProceduresEntity[]> {
        try {
            const procedures =
                await this.proceduresRepository.getAllProceduresByBusiness(idBusiness);

            return procedures;
        } catch (error: any) {
            emitConsole(error);
            throw new Error(error.message);
        }
    }

    public async getOneProcedure(idProcedure: string): Promise<ProceduresEntity | null> {
        return this.proceduresRepository.getPublicProcedureById(idProcedure);
    }

    public async createdNewProcedure(
        name: string,
        description: string,
        duration: number,
        price: number,
        business_id: string,
        photo: string | undefined,
        procedures_categories_id: string | undefined,
    ): Promise<ProceduresEntity | Error> {
        try {
            const verifyExists = await this.proceduresRepository.verifyExistsProcedureByName(
                name,
                business_id,
            );

            if (verifyExists) {
                return new Error('Já existe um procedimento com esse nome');
            }

            if (await this.isUnknownCategory(procedures_categories_id, business_id)) {
                return new Error('Categoria não encontrada');
            }

            const created = await this.proceduresRepository.createProcedure(
                name,
                description,
                duration,
                price,
                business_id,
                photo || null,
                procedures_categories_id || null,
            );

            return created;
        } catch (error: any) {
            emitConsole(error);
            throw new Error(error.message);
        }
    }

    public async updateProcedure(
        name: string | undefined,
        description: string | undefined,
        duration: string | number | undefined,
        price: string | number | undefined,
        idProcedure: string,
        business_id: string | null,
        procedures_categories_id: string | undefined,
        photo: string | undefined,
    ): Promise<ProceduresEntity | Error | null> {
        try {
            const existingProcedure = await this.proceduresRepository.getProcedureById(
                idProcedure,
                business_id,
            );

            if (!existingProcedure) {
                return null;
            }

            if (
                name &&
                (await this.proceduresRepository.verifyExistsProcedureByName(
                    name,
                    business_id,
                    idProcedure,
                ))
            ) {
                return new Error('Já existe um procedimento com esse nome');
            }

            if (await this.isUnknownCategory(procedures_categories_id, business_id)) {
                return new Error('Categoria não encontrada');
            }

            const updateData: Partial<IUpdateProcedureData> = {
                updated_at: new Date(),
            };

            if (name !== undefined && name !== '') {
                updateData.name = name;
            }

            if (description !== undefined && description !== '') {
                updateData.description = description;
            }

            if (duration !== undefined && duration !== '') {
                const parsedDuration = parseFloat(duration as string);
                if (!isNaN(parsedDuration)) {
                    updateData.duration = parsedDuration;
                }
            }

            if (price !== undefined && price !== '') {
                const parsedPrice = parseFloat(price as string);
                if (!isNaN(parsedPrice)) {
                    updateData.price = parsedPrice;
                }
            }

            if (photo !== undefined && photo !== '') {
                updateData.photo = photo;
            }

            if (procedures_categories_id !== undefined && procedures_categories_id !== '') {
                updateData.procedures_categories_id = procedures_categories_id;
            }

            if (Object.keys(updateData).length === 1) {
                return existingProcedure;
            }

            return await this.proceduresRepository.updateProcedure(
                idProcedure,
                business_id,
                updateData,
            );
        } catch (error: any) {
            emitConsole(error);
            throw new Error('Erro ao atualizar o procedimento');
        }
    }

    public async deleteProcedure(
        idProcedure: string,
        business_id: string | null,
    ): Promise<boolean> {
        try {
            return await this.proceduresRepository.deleteProcedure(idProcedure, business_id);
        } catch (error: any) {
            emitConsole(error);
            throw new Error(error.message);
        }
    }

    public async createdNewProcedureCategory(
        name: string,
        business_id: string,
    ): Promise<ProcedureCategoryEntity | Error> {
        try {
            const verifyExists =
                await this.proceduresCategoryRepository.verifyExistsProcedureCategoryByName(
                    name,
                    business_id,
                );

            if (verifyExists) {
                return new Error('Já existe uma categoria com esse nome');
            }

            const created = await this.proceduresCategoryRepository.createProcedureCategory(
                name,
                business_id,
            );

            return created;
        } catch (error: any) {
            emitConsole(error);
            throw new Error(error.message);
        }
    }

    public async gellAllProceduresCategoryByBusiness(
        idBusiness: string,
    ): Promise<ProcedureCategoryEntity[]> {
        try {
            const procedures =
                await this.proceduresCategoryRepository.getAllProceduresCategoryByBusiness(
                    idBusiness,
                );

            return procedures;
        } catch (error: any) {
            emitConsole(error);
            throw new Error(error.message);
        }
    }

    public async updateProcedureCategory(
        name: string,
        idProcedureCategory: string,
        business_id: string | null,
    ): Promise<ProcedureCategoryEntity | Error | null> {
        try {
            if (name.trim() === '') {
                return new Error('Nome da categoria não pode estar vazio');
            }

            if (await this.isUnknownCategory(idProcedureCategory, business_id)) {
                return null;
            }

            const verifyExists =
                await this.proceduresCategoryRepository.verifyExistsProcedureCategoryByName(
                    name,
                    business_id,
                    idProcedureCategory,
                );

            if (verifyExists) {
                return new Error('Já existe uma categoria com esse nome');
            }

            return await this.proceduresCategoryRepository.editProcedureCategory(
                idProcedureCategory,
                business_id,
                name,
            );
        } catch (error: any) {
            emitConsole(error);
            throw new Error('Erro ao atualizar a categoria');
        }
    }

    public async deleteProcedureCategory(
        idProcedureCategory: string,
        business_id: string | null,
    ): Promise<boolean> {
        try {
            return await this.proceduresCategoryRepository.deleteProcedureCategory(
                idProcedureCategory,
                business_id,
            );
        } catch (error: any) {
            emitConsole(error);
            throw new Error(error.message);
        }
    }

    private async isUnknownCategory(
        idProcedureCategory: string | undefined,
        business_id: string | null,
    ): Promise<boolean> {
        if (!idProcedureCategory) {
            return false;
        }

        return !(await this.proceduresCategoryRepository.verifyExistsProcedureCategoryById(
            idProcedureCategory,
            business_id,
        ));
    }
}
