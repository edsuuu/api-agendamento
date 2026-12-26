export interface ISession {
    user: {
        id: string;
        name: string;
        permission: string;
        businessId: string | null;
    };
    pending: {
        password: boolean;
        phone: boolean;
        business: boolean;
    };
    csrfToken: string;
}

export interface INewSession extends ISession {
    token: string;
    maxAge: number;
}
