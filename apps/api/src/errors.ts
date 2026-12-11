// Аппын алдааны классууд: route-ууд эдгээрийг шиднэ, errorHandler HTTP хариу болгоно.
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string>;

  constructor(status: number, code: string, message: string, details?: Record<string, string>) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Оруулсан мэдээлэл буруу байна', details?: Record<string, string>) {
    super(400, 'validation_error', message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Олдсонгүй') {
    super(404, 'not_found', message);
  }
}

export class ConflictError extends AppError {
  constructor(code: string, message: string) {
    super(409, code, message);
  }
}
