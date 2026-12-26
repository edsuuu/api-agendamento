import { NextFunction, Request, Response } from 'express';
import validator from 'validator';

import { PhotoUrl } from '../../../utils/PhotoUrl';

interface ErrorsProtocol {
    message: string;
    campo: string;
}
export class ProceduresMiddleware {
    public createdProcedure(
        req: Request,
        res: Response,
        next: NextFunction,
    ): void | Response<string> {
        const { name, description, duration, price } = req.body;

        const errors: Array<ErrorsProtocol> = [];

        const fieldsToValidate = [
            { value: name, fieldName: 'Nome' },
            { value: description, fieldName: 'Descrição' },
            { value: duration, fieldName: 'Duração' },
            { value: price, fieldName: 'Preço' },
        ];

        fieldsToValidate.forEach((field) => {
            ProceduresMiddleware.validateEmptyField(field.value, field.fieldName, errors);
        });

        if (typeof duration === 'string' || typeof price === 'string') {
            errors.push({
                message: 'Campos Duração e Preço devem ser números',
                campo: 'Duração e Preço',
            });
        }

        ProceduresMiddleware.validateSentFields(req.body, errors);

        return ProceduresMiddleware.finish(errors, res, next);
    }

    public editedProcedure(
        req: Request,
        res: Response,
        next: NextFunction,
    ): void | Response<string> {
        const errors: Array<ErrorsProtocol> = [];

        ProceduresMiddleware.validateSentFields(req.body, errors);

        return ProceduresMiddleware.finish(errors, res, next);
    }

    public validatedCategory(
        req: Request,
        res: Response,
        next: NextFunction,
    ): void | Response<string> {
        const { name } = req.body;

        const errors: Array<ErrorsProtocol> = [];

        ProceduresMiddleware.validateEmptyField(name, 'Nome', errors);
        ProceduresMiddleware.validateSentFields({ name }, errors);

        return ProceduresMiddleware.finish(errors, res, next);
    }

    // Preço e duração em texto passam na edição: a listagem devolve o preço assim ("50.00").
    private static validateSentFields(
        body: Record<string, unknown>,
        errors: ErrorsProtocol[],
    ): void {
        const { name, description, duration, price, photo, procedures_categories_id } = body;

        if (!this.isEmpty(name) && (typeof name !== 'string' || name.length < 3)) {
            errors.push({
                message: 'Campo nome não pode ser menor que 3 caracteres',
                campo: 'Nome',
            });
        }

        if (!this.isEmpty(description) && typeof description !== 'string') {
            errors.push({ message: 'Campo Descrição deve ser um texto', campo: 'Descrição' });
        }

        if (!this.isEmpty(duration) && !validator.isFloat(String(duration), { gt: 0 })) {
            errors.push({
                message: 'Campo Duração deve ser um número maior que zero',
                campo: 'Duração',
            });
        }

        if (!this.isEmpty(price) && !this.isPrice(price)) {
            errors.push({
                message: 'Campo Preço deve ser um número não negativo, com até 2 casas decimais',
                campo: 'Preço',
            });
        }

        if (!this.isEmpty(photo) && !PhotoUrl.isValid(photo, 150)) {
            errors.push({
                message: 'Campo Foto deve ser uma URL de até 150 caracteres',
                campo: 'Foto',
            });
        }

        if (
            !this.isEmpty(procedures_categories_id) &&
            typeof procedures_categories_id !== 'string'
        ) {
            errors.push({ message: 'Campo Categoria deve ser um ID', campo: 'Categoria' });
        }
    }

    private static isPrice(price: unknown): boolean {
        return validator.isDecimal(String(price), { decimal_digits: '1,2' }) && Number(price) >= 0;
    }

    private static isEmpty(value: unknown): boolean {
        return value === undefined || value === '';
    }

    private static validateEmptyField(
        value: unknown,
        fieldName: string,
        errors: ErrorsProtocol[],
    ): void {
        if (this.isEmpty(value)) {
            errors.push({
                message: `Campo ${fieldName} não pode ficar vazio`,
                campo: fieldName,
            });
        }
    }

    private static finish(
        errors: ErrorsProtocol[],
        res: Response,
        next: NextFunction,
    ): void | Response<string> {
        if (errors.length > 0) {
            return res.status(400).json({ errors });
        }

        return next();
    }
}
