import { Request, Response, NextFunction } from 'express';

import { ResponseHandler } from '../config/ResponseHTTP/ResponseHTTP';
import { Permissions } from '../modules/users/interfaces/EnumPermissions';

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export const authPermission = (requiredPermissions: string[]) => {
    return (req: Request, res: Response, next: NextFunction): Response<void> | void => {
        const { permission } = res.locals.user;

        if (permission === Permissions.Admin || requiredPermissions.includes(permission)) {
            return next();
        }

        return ResponseHandler.error(res, 403, 'Acesso negado');
    };
};
