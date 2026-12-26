import { Request, Response, NextFunction } from 'express';
import validator from 'validator';

import { PhotoUrl } from '../../../utils/PhotoUrl';

interface ErrorsProtocol {
    message: string;
    campo: string;
}

export class ValidationUser {
    public constructor() {}

    public createdUsers(
        req: Request,
        res: Response,
        next: NextFunction,
    ): void | Response<string, Record<string, string>> {
        try {
            const { number_phone } = req.body;
            const name = ValidationUser.textOf(req.body.name);
            const email = ValidationUser.textOf(req.body.email);
            const password = ValidationUser.textOf(req.body.password);

            const errors: Array<ErrorsProtocol> = [];

            const fieldsToValidate = [
                { value: name, fieldName: 'Nome' },
                { value: email, fieldName: 'Email' },
                { value: password, fieldName: 'Senha' },
                { value: number_phone, fieldName: 'Número do Celular' },
            ];

            fieldsToValidate.forEach((field) => {
                ValidationUser.validateEmptyField(field.value, field.fieldName, errors);
            });

            if (name.length < 3) {
                errors.push({
                    message: 'Campo nome não pode ser menor que 3 caracteres',
                    campo: 'Nome',
                });
            }

            if (email.length < 3) {
                errors.push({
                    message: 'Campo email não pode ser menor que 3 caracteres',
                    campo: 'Email',
                });
            }
            if (password.length < 6) {
                errors.push({
                    message: 'Campo Senha não pode ser menor que 6 caracteres',
                    campo: 'Senha',
                });
            }

            if (number_phone && !validator.isMobilePhone(String(number_phone), 'pt-BR')) {
                errors.push({ message: 'Número inválido', campo: 'Número de Telefone' });
            }

            if (!validator.isEmail(email)) {
                errors.push({ message: 'Email invalido', campo: 'E-mail' });
            }

            if (errors.length > 0) {
                return res.status(400).json({ errors });
            }

            return next();
        } catch (error) {
            next(error);
        }
    }

    public createdUserBusiness(
        req: Request,
        res: Response,
        next: NextFunction,
    ): void | Response<string, Record<string, string>> {
        try {
            const { number_phone } = req.body;
            const name = ValidationUser.textOf(req.body.name);
            const email = ValidationUser.textOf(req.body.email);
            const name_business = ValidationUser.textOf(req.body.name_business);
            const password = ValidationUser.textOf(req.body.password);
            const segment_type_id = ValidationUser.textOf(req.body.segment_type_id);

            const errors: Array<ErrorsProtocol> = [];

            const fieldsToValidate = [
                { value: name, fieldName: 'Nome' },
                { value: email, fieldName: 'Email' },
                { value: name_business, fieldName: 'Nome do negócio' },
                { value: password, fieldName: 'Senha' },
                { value: number_phone, fieldName: 'Número do Celular' },
            ];

            fieldsToValidate.forEach((field) => {
                ValidationUser.validateEmptyField(field.value, field.fieldName, errors);
            });

            if (name.length < 3) {
                errors.push({
                    message: 'Campo nome não pode ser menor que 3 caracteres',
                    campo: 'Nome',
                });
            }

            if (!segment_type_id) {
                errors.push({
                    message: 'Campo ID do segmento não pode está vazio',
                    campo: 'ID do segmento',
                });
            }

            if (email.length < 3) {
                errors.push({
                    message: 'Campo email não pode ser menor que 3 caracteres',
                    campo: 'Email',
                });
            }
            if (name_business.length < 3) {
                errors.push({
                    message: 'Campo nome do negócio não pode ser menor que 3 caracteres',
                    campo: 'Nome do negócio',
                });
            }
            if (password.length < 6) {
                errors.push({
                    message: 'Campo Senha não pode ser menor que 6 caracteres',
                    campo: 'Senha',
                });
            }

            if (number_phone && !validator.isMobilePhone(String(number_phone), 'pt-BR')) {
                errors.push({ message: 'Número inválido', campo: 'Número de Telefone' });
            }

            if (!validator.isEmail(email)) {
                errors.push({ message: 'Email invalido', campo: 'E-mail' });
            }

            if (errors.length > 0) {
                return res.status(400).json({ errors });
            }

            return next();
        } catch (error) {
            next(error);
        }
    }

    public updatedProfile(req: Request, res: Response, next: NextFunction): void | Response {
        const { name, number_phone, photo } = req.body;

        const errors: Array<ErrorsProtocol> = [];

        if (
            name !== undefined &&
            !validator.isLength(ValidationUser.textOf(name), { min: 3, max: 128 })
        ) {
            errors.push({ message: 'Campo nome deve ter de 3 a 128 caracteres', campo: 'Nome' });
        }

        const phone = ValidationUser.textOf(number_phone);

        if (
            number_phone !== undefined &&
            (phone.length > 15 || !validator.isMobilePhone(phone, 'pt-BR'))
        ) {
            errors.push({ message: 'Número inválido', campo: 'Número de Telefone' });
        }

        if (photo !== undefined && !PhotoUrl.isValid(photo, 255)) {
            errors.push({
                message: 'Campo Foto deve ser uma URL de até 255 caracteres',
                campo: 'Foto',
            });
        }

        if (errors.length > 0) {
            return res.status(400).json({ errors });
        }

        return next();
    }

    public updatedPassword(req: Request, res: Response, next: NextFunction): void | Response {
        if (ValidationUser.textOf(req.body.new_password).length < 6) {
            const errors: Array<ErrorsProtocol> = [
                { message: 'Campo Senha não pode ser menor que 6 caracteres', campo: 'Senha' },
            ];

            return res.status(400).json({ errors });
        }

        return next();
    }

    // Campo ausente ou de outro tipo conta como vazio.
    private static textOf(value: unknown): string {
        return typeof value === 'string' ? value : '';
    }

    private static validateEmptyField(
        value: string,
        fieldName: string,
        errors: ErrorsProtocol[],
    ): void {
        if (value === '') {
            errors.push({
                message: `Campo ${fieldName} não pode ficar vazio`,
                campo: fieldName,
            });
        }
    }
}
