import validator from 'validator';

export class PhotoUrl {
    public static isValid(value: unknown, maxLength: number): boolean {
        return (
            typeof value === 'string' &&
            value.length <= maxLength &&
            validator.isURL(value, { protocols: ['http', 'https'], require_protocol: true })
        );
    }
}
