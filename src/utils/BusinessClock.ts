const minute = 60_000;

// ponytail: Fernando de Noronha e o oeste do Amazonas ficam com o fuso do resto do estado, e o
// Nordeste com o de São Paulo, igual enquanto não houver horário de verão. Para acertar esses casos,
// o fuso vira coluna em business.
const timeZoneByState: Record<string, string> = {
    AC: 'America/Rio_Branco',
    AM: 'America/Manaus',
    MS: 'America/Campo_Grande',
    MT: 'America/Cuiaba',
    RO: 'America/Porto_Velho',
    RR: 'America/Boa_Vista',
};

export class BusinessClock {
    public readonly timeZone: string;

    public constructor(state: string | null) {
        this.timeZone = timeZoneByState[(state ?? '').toUpperCase()] ?? 'America/Sao_Paulo';
    }

    // Minutos contados da meia-noite de `date`; passando de 1440, cai no dia seguinte.
    public instantOf(date: string, minutes: number): number {
        const wallTime = Date.parse(`${date}T00:00:00Z`) + minutes * minute;

        return wallTime - this.offsetAt(wallTime - this.offsetAt(wallTime));
    }

    public dateOf(instant: Date): string {
        return this.format(instant).slice(0, 10);
    }

    public format(instant: Date): string {
        const offset = this.offsetAt(instant.getTime()) / minute;
        const hours = String(Math.trunc(Math.abs(offset) / 60)).padStart(2, '0');
        const minutes = String(Math.abs(offset) % 60).padStart(2, '0');
        const local = new Date(instant.getTime() + offset * minute).toISOString().slice(0, 19);

        return `${local}${offset < 0 ? '-' : '+'}${hours}:${minutes}`;
    }

    private offsetAt(instant: number): number {
        const second = Math.floor(instant / 1000) * 1000;
        const local = new Date(second).toLocaleString('sv-SE', { timeZone: this.timeZone });

        return Date.parse(`${local.replace(' ', 'T')}Z`) - second;
    }
}
