export interface ISession {
    user: {
        id: string;
        name: string;
        permission: string;
        businessId: string | null;
    };
    csrfToken: string;
}

export interface INewSession extends ISession {
    token: string;
    maxAge: number;
}
