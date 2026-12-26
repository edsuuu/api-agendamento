import { Transaction } from 'sequelize';

import { sequelizeConnection } from '../../../config/db/database';
import { BusinessClock } from '../../../utils/BusinessClock';
import { IBusinessRepository } from '../../business/interface/IBusinessRepository';
import { IProceduresRepository } from '../../procedures/interfaces/IProceduresRepository';
import { Permissions } from '../../users/interfaces/EnumPermissions';
import { AppointmentsEntity } from '../entities/AppointmentsEntity';
import { AppointmentError } from '../errors/AppointmentError';
import { AppointmentStatus } from '../interfaces/EnumAppointmentStatus';
import {
    IAppointmentChanges,
    IAppointmentFilters,
    IAppointmentScope,
    IAppointmentUser,
} from '../interfaces/IAppointment';
import { IAppointmentsRepository } from '../interfaces/IAppointmentsRepository';
import { IAppointmentsService } from '../interfaces/IAppointmentsService';
import { IBusinessHoursRepository } from '../interfaces/IBusinessHoursRepository';

const { Scheduled, Confirmed, Completed, Canceled, NoShow } = AppointmentStatus;

const minute = 60_000;
const minutesInDay = 1440;
const slotStep = 15;

// Remarcar leva de volta a Scheduled.
const transitions: Record<AppointmentStatus, AppointmentStatus[]> = {
    [Scheduled]: [Scheduled, Confirmed, Completed, Canceled, NoShow],
    [Confirmed]: [Scheduled, Completed, Canceled, NoShow],
    [Completed]: [],
    [Canceled]: [],
    [NoShow]: [],
};

export class AppointmentsService implements IAppointmentsService {
    public constructor(
        private readonly appointmentsRepository: IAppointmentsRepository,
        private readonly businessHoursRepository: IBusinessHoursRepository,
        private readonly businessRepository: IBusinessRepository,
        private readonly proceduresRepository: IProceduresRepository,
    ) {}

    public async getSlots(idProcedure: string, date: string): Promise<string[]> {
        const procedure = await this.proceduresRepository.getPublicProcedureById(idProcedure);

        if (!procedure) {
            throw new AppointmentError(404, 'Procedimento não encontrado');
        }

        const { business_id, duration } = procedure.dataValues;
        const business = await this.businessRepository.getBusinessById(business_id);
        const clock = new BusinessClock(business?.dataValues.state);
        const slots = await this.findSlots(business_id, clock, date, duration);

        return slots.map((slot) => clock.format(new Date(slot)));
    }

    public async getAppointments(
        user: IAppointmentUser,
        filters: IAppointmentFilters,
    ): Promise<{ rows: AppointmentsEntity[]; count: number }> {
        return this.appointmentsRepository.getAppointments(this.scopeOf(user), filters);
    }

    public async createAppointment(
        user: IAppointmentUser,
        idProcedure: string,
        startsAt: Date,
        clientName: string,
    ): Promise<AppointmentsEntity> {
        const isClient = user.permission === Permissions.Client;
        const procedure = await this.proceduresRepository.getPublicProcedureById(idProcedure);

        if (!procedure || (!isClient && procedure.dataValues.business_id !== user.businessId)) {
            throw new AppointmentError(404, 'Procedimento não encontrado');
        }

        const { business_id, name, price, duration } = procedure.dataValues;

        return sequelizeConnection.transaction(async (transaction) => {
            const clock = await this.lockAgenda(business_id, transaction);
            const time = await this.reserve(
                business_id,
                clock,
                startsAt,
                duration,
                undefined,
                transaction,
            );
            const id = await this.appointmentsRepository.createAppointment(
                {
                    business_id,
                    procedure_id: idProcedure,
                    client_id: isClient ? user.id : null,
                    client_name: isClient ? user.name : clientName,
                    procedure_name: name,
                    price,
                    ...time,
                },
                transaction,
            );

            return this.findAppointment(id, { business_id }, transaction);
        });
    }

    // Vale a duração combinada na marcação, mesmo que o procedimento tenha mudado ou sumido.
    public async reschedule(
        user: IAppointmentUser,
        idAppointment: string,
        startsAt: Date,
    ): Promise<AppointmentsEntity> {
        return this.change(
            user,
            idAppointment,
            Scheduled,
            async ({ dataValues }, clock, transaction) =>
                this.reserve(
                    dataValues.business_id,
                    clock,
                    startsAt,
                    (dataValues.ends_at - dataValues.starts_at) / minute,
                    idAppointment,
                    transaction,
                ),
        );
    }

    public async changeStatus(
        user: IAppointmentUser,
        idAppointment: string,
        status: AppointmentStatus,
    ): Promise<AppointmentsEntity> {
        if (user.permission === Permissions.Client && status !== Canceled) {
            throw new AppointmentError(403, 'Acesso negado');
        }

        return this.change(user, idAppointment, status);
    }

    // Relê o agendamento depois da trava: outro pedido pode ter mudado o estado na espera.
    private async change(
        user: IAppointmentUser,
        idAppointment: string,
        status: AppointmentStatus,
        getTime?: (
            appointment: AppointmentsEntity,
            clock: BusinessClock,
            transaction: Transaction,
        ) => Promise<Partial<IAppointmentChanges>>,
    ): Promise<AppointmentsEntity> {
        const scope = this.scopeOf(user);
        const { business_id } = (await this.findAppointment(idAppointment, scope)).dataValues;

        return sequelizeConnection.transaction(async (transaction) => {
            const clock = await this.lockAgenda(business_id, transaction);
            const appointment = await this.findAppointment(idAppointment, scope, transaction);

            this.assertTransition(user, appointment, status);

            const time = await getTime?.(appointment, clock, transaction);

            await this.appointmentsRepository.updateAppointment(
                idAppointment,
                { status, ...time },
                transaction,
            );

            return this.findAppointment(idAppointment, scope, transaction);
        });
    }

    private async findAppointment(
        idAppointment: string,
        scope: IAppointmentScope,
        transaction?: Transaction,
    ): Promise<AppointmentsEntity> {
        const appointment = await this.appointmentsRepository.getAppointment(
            idAppointment,
            scope,
            transaction,
        );

        if (!appointment) {
            throw new AppointmentError(404, 'Agendamento não encontrado');
        }

        return appointment;
    }

    private assertTransition(
        user: IAppointmentUser,
        { dataValues }: AppointmentsEntity,
        status: AppointmentStatus,
    ): void {
        const hasStarted = dataValues.starts_at.getTime() <= Date.now();

        if (!transitions[dataValues.status as AppointmentStatus].includes(status)) {
            throw new AppointmentError(409, 'O estado atual do agendamento não permite a mudança');
        }

        if (hasStarted && user.permission === Permissions.Client) {
            throw new AppointmentError(409, 'O horário já começou. Fale com o comércio');
        }

        if (!hasStarted && [Completed, NoShow].includes(status)) {
            throw new AppointmentError(409, 'O horário do agendamento ainda não chegou');
        }
    }

    // A trava na linha do comércio põe em fila tudo o que muda a agenda dele. Precisa ser a primeira
    // consulta da transação: a leitura repetível do MySQL fixa o que se enxerga na primeira leitura
    // sem trava.
    private async lockAgenda(idBusiness: string, transaction: Transaction): Promise<BusinessClock> {
        const business = await this.businessRepository.lockBusiness(idBusiness, transaction);

        return new BusinessClock(business?.dataValues.state);
    }

    private async reserve(
        idBusiness: string,
        clock: BusinessClock,
        startsAt: Date,
        duration: number,
        ignoredId: string | undefined,
        transaction: Transaction,
    ): Promise<{ starts_on: string; starts_at: Date; ends_at: Date }> {
        const starts_on = clock.dateOf(startsAt);
        const slots = await this.findSlots(
            idBusiness,
            clock,
            starts_on,
            duration,
            ignoredId,
            transaction,
        );

        if (!slots.includes(startsAt.getTime())) {
            throw new AppointmentError(409, 'Horário indisponível');
        }

        return {
            starts_on,
            starts_at: startsAt,
            ends_at: new Date(startsAt.getTime() + Math.ceil(duration) * minute),
        };
    }

    // Inícios possíveis em `date`. O dia seguinte entra na conta porque o atendimento pode passar da
    // meia-noite; por isso um serviço que passe do fim do dia seguinte nunca tem horário.
    private async findSlots(
        idBusiness: string,
        clock: BusinessClock,
        date: string,
        duration: number,
        ignoredId?: string,
        transaction?: Transaction,
    ): Promise<number[]> {
        const midnight = clock.instantOf(date, minutesInDay);
        const length = Math.ceil(duration) * minute;
        const occupied = await this.appointmentsRepository.getOccupied(
            idBusiness,
            new Date(clock.instantOf(date, 0)),
            new Date(clock.instantOf(date, 2 * minutesInDay)),
            ignoredId,
            transaction,
        );
        const slots: number[] = [];

        for (const { start, end } of await this.findOpenRanges(
            idBusiness,
            clock,
            date,
            transaction,
        )) {
            for (
                let slot = start;
                slot < midnight && slot + length <= end;
                slot += slotStep * minute
            ) {
                const isFree = !occupied.some(
                    ({ dataValues }) =>
                        dataValues.starts_at.getTime() < slot + length &&
                        dataValues.ends_at.getTime() > slot,
                );

                if (isFree && slot > Date.now()) {
                    slots.push(slot);
                }
            }
        }

        return slots;
    }

    // Períodos de `date` e do dia seguinte. Os que se encostam viram um só.
    private async findOpenRanges(
        idBusiness: string,
        clock: BusinessClock,
        date: string,
        transaction?: Transaction,
    ): Promise<{ start: number; end: number }[]> {
        const periods = await this.businessHoursRepository.getPeriods(idBusiness, transaction);
        const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
        const ranges: { start: number; end: number }[] = [];

        for (const day of [0, 1]) {
            for (const period of periods.filter((item) => item.weekday === (weekday + day) % 7)) {
                const [start, end] = [period.opens_at, period.closes_at].map((time) => {
                    const [hours, minutes] = time.split(':').map(Number);

                    return clock.instantOf(date, day * minutesInDay + hours * 60 + minutes);
                });
                const previous = ranges.at(-1);

                if (previous?.end === start) {
                    previous.end = end;
                } else {
                    ranges.push({ start, end });
                }
            }
        }

        return ranges;
    }

    private scopeOf({ id, permission, businessId }: IAppointmentUser): IAppointmentScope {
        return permission === Permissions.Client ? { client_id: id } : { business_id: businessId };
    }
}
