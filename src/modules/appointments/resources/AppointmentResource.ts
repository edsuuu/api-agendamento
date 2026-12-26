import { BusinessClock } from '../../../utils/BusinessClock';
import { AppointmentsEntity } from '../entities/AppointmentsEntity';

export class AppointmentResource {
    public static toJson({ dataValues }: AppointmentsEntity): Record<string, unknown> {
        const { id, name, state } = dataValues.business.dataValues;
        const clock = new BusinessClock(state);

        return {
            id: dataValues.id,
            status: dataValues.status,
            starts_at: clock.format(dataValues.starts_at),
            ends_at: clock.format(dataValues.ends_at),
            time_zone: clock.timeZone,
            client_name: dataValues.client_name,
            business: { id, name },
            procedure: {
                id: dataValues.procedure_id,
                name: dataValues.procedure_name,
                price: dataValues.price,
            },
        };
    }
}
