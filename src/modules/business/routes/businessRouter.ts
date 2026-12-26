import { Router } from 'express';

import AuthLoginRequired from '../../../middleware/AuthLoginRequired';
import { authPermission } from '../../../middleware/AuthPermission';
import { SegmentsTypesRepository } from '../../segments/repositories/SegmentsTypesRepository';
import { Permissions } from '../../users/interfaces/EnumPermissions';
import { UserRepository } from '../../users/repository/UserRepository';
import { BusinessController } from '../controllers/BusinessController';
import { BusinessMiddleware } from '../middleware/BusinessMiddleware';
import { BusinessRepository } from '../repository/BusinessRepository';
import { BusinessSegmentsTypesRepository } from '../repository/BusinessSegmentsTypesRepository';
import { BusinessService } from '../services/BusinessService';

const businessRouter = Router();

const businessRepository = new BusinessRepository();
const userRepository = new UserRepository();

const businessService = new BusinessService(
    businessRepository,
    userRepository,
    new SegmentsTypesRepository(),
    new BusinessSegmentsTypesRepository(),
);

const businessController = new BusinessController(businessService);

const businessMiddleware = new BusinessMiddleware();

businessRouter.get('/profile', AuthLoginRequired, (req, res) =>
    businessController.getAlldataUserAndBusiness(req, res),
);

businessRouter.post('/', AuthLoginRequired, businessMiddleware.createdBusiness, (req, res) =>
    businessController.createBusiness(req, res),
);

businessRouter.put(
    '/',
    AuthLoginRequired,
    authPermission([Permissions.Costumer]),
    businessMiddleware.updatedBusiness,
    (req, res) => businessController.updateBusiness(req, res),
);

export { businessRouter };
