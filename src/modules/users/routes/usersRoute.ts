import { Router } from 'express';

import AuthLoginRequired from '../../../middleware/AuthLoginRequired';
import { authPermission } from '../../../middleware/AuthPermission';
import { SessionRepository } from '../../auth/repository/SessionRepository';
import { AuthService } from '../../auth/services/AuthService';
import { BusinessRepository } from '../../business/repository/BusinessRepository';
import { BusinessSegmentsTypesRepository } from '../../business/repository/BusinessSegmentsTypesRepository';
import { SegmentsTypesRepository } from '../../segments/repositories/SegmentsTypesRepository';
import { UserController } from '../controllers/UsersController';
import { Permissions } from '../interfaces/EnumPermissions';
import { ValidationUser } from '../middleware/ValidationsUser';
import { UserRepository } from '../repository/UserRepository';
import { UserService } from '../services/UserService';

const validationUser = new ValidationUser();

const userRepository = new UserRepository();

const businessRepository = new BusinessRepository();

const segmentTypeRepository = new SegmentsTypesRepository();

const businessSegmentsTypesRepository = new BusinessSegmentsTypesRepository();

const authService = new AuthService(userRepository, businessRepository, new SessionRepository());

const userService = new UserService(
    userRepository,
    businessRepository,
    segmentTypeRepository,
    businessSegmentsTypesRepository,
    authService,
);

const userController = new UserController(userService);

const usersRoute = Router();

usersRoute.post('/client', validationUser.createdUsers, (req, res) =>
    userController.createClientUser(req, res),
);
usersRoute.post(
    '/admin',
    AuthLoginRequired,
    authPermission([Permissions.Admin]),
    validationUser.createdUsers,
    (req, res) => userController.createAdminUser(req, res),
);
usersRoute.post('/business', validationUser.createdUserBusiness, (req, res) =>
    userController.createBusinessUser(req, res),
);

usersRoute.put('/me', AuthLoginRequired, validationUser.updatedProfile, (req, res) =>
    userController.updateProfile(req, res),
);
usersRoute.put('/me/password', AuthLoginRequired, validationUser.updatedPassword, (req, res) =>
    userController.updatePassword(req, res),
);

export { usersRoute };
