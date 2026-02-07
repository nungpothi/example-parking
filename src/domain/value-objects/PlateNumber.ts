import { ValidationError } from '../../shared/errors';

export class PlateNumber {
    private static readonly MAX_LENGTH = 20;

    private constructor(private readonly value: string) { }

    static create(value: string): PlateNumber {
        if (!value || value.trim().length === 0) {
            throw new ValidationError(
                'Plate number cannot be empty',
                { field: 'plateNumber', value }
            );
        }

        if (value.length > PlateNumber.MAX_LENGTH) {
            throw new ValidationError(
                `Plate number cannot exceed ${PlateNumber.MAX_LENGTH} characters`,
                { field: 'plateNumber', value, maxLength: PlateNumber.MAX_LENGTH }
            );
        }

        return new PlateNumber(value);
    }

    getValue(): string {
        return this.value;
    }

    equals(other: PlateNumber): boolean {
        return this.value === other.value;
    }
}
