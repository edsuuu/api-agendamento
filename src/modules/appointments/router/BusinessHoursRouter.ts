import { Router } from 'express';

import AuthLoginRequired from '../../../middleware/AuthLoginRequired';
import { authPermission } from '../../../middleware/AuthPermission';
import { BusinessRepository } from '../../business/repository/BusinessRepository';
import { Permissions } from '../../users/interfaces/EnumPermissions';
import { BusinessHoursController } from '../controller/BusinessHoursController';
import { BusinessHoursMiddleware } from '../middleware/BusinessHoursMiddleware';
import { BusinessHoursRepository } from '../repository/BusinessHoursRepository';
import { BusinessHoursService } from '../service/BusinessHoursService';

const businessHoursRouter = Router();

const businessHoursController = new BusinessHoursController(
    new BusinessHoursService(new BusinessHoursRepository(), new BusinessRepository()),
);

const businessHoursMiddleware = new BusinessHoursMiddleware();

businessHoursRouter.get('/:business', (req, res) => businessHoursController.getHours(req, res));

businessHoursRouter.put(
    '/',
    AuthLoginRequired,
    authPermission([Permissions.Costumer]),
    businessHoursMiddleware.replacedHours,
    (req, res) => businessHoursController.replaceHours(req, res),
);

export { businessHoursRouter };
