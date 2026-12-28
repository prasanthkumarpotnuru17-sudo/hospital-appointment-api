import { Buffer } from 'node:buffer';
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import {
  bookAppointment,
  getAppointmentFull,
  listAppointments,
  setAppointmentStatus,
} from './appointments.js';
import {
  createDoctor,
  getDoctor,
  listDoctors,
} from './doctors.js';
import {
  createPatient,
  deletePatient,
  getPatient,
  listPatients,
  updatePatient,
} from './patients.js';

const MAX_BODY_BYTES = 1024 * 1024;
const CANCELLATION_STATUS = 'cancelled';

class ApiError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function sendJson(
  response: ServerResponse,
  statusCode: number,
  data: unknown,
): void {
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
  });
  response.end(JSON.stringify(data));
}

function sendNoContent(response: ServerResponse): void {
  response.writeHead(204);
  response.end();
}

function methodNotAllowed(
  response: ServerResponse,
  allowedMethods: string[],
): void {
  response.setHeader('allow', allowedMethods.join(', '));
  sendJson(response, 405, { error: 'Method not allowed' });
}

function notFound(response: ServerResponse): void {
  sendJson(response, 404, { error: 'Route not found' });
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buffer.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new ApiError(413, 'Request body is too large');
    }
    chunks.push(buffer);
  }

  if (totalBytes === 0) {
    throw new ApiError(400, 'A JSON request body is required');
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } catch {
    throw new ApiError(400, 'Request body must contain valid JSON');
  }
}

function asObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }
  return value as Record<string, unknown>;
}

function assertAllowedFields(
  body: Record<string, unknown>,
  allowedFields: string[],
): void {
  const unexpectedField = Object.keys(body).find(
    (field) => !allowedFields.includes(field),
  );
  if (unexpectedField !== undefined) {
    throw new ApiError(400, `Unexpected field: ${unexpectedField}`);
  }
}

function requiredText(body: Record<string, unknown>, field: string): string {
  const value = body[field];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ApiError(400, `${field} must be a non-empty string`);
  }
  return value.trim();
}

function requiredEmail(body: Record<string, unknown>): string {
  const email = requiredText(body, 'email');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, 'email must be a valid email address');
  }
  return email;
}

function optionalNullableText(
  body: Record<string, unknown>,
  field: string,
): string | null | undefined {
  if (!Object.prototype.hasOwnProperty.call(body, field)) {
    return undefined;
  }
  const value = body[field];
  if (value === null) {
    return null;
  }
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ApiError(400, `${field} must be a non-empty string or null`);
  }
  return value.trim();
}

function parseDate(value: unknown, field: string): Date {
  if (typeof value !== 'string') {
    throw new ApiError(400, `${field} must be a date string`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `${field} must be a valid date`);
  }
  return date;
}

function optionalNullableDate(
  body: Record<string, unknown>,
  field: string,
): Date | null | undefined {
  if (!Object.prototype.hasOwnProperty.call(body, field)) {
    return undefined;
  }
  const value = body[field];
  if (value === null) {
    return null;
  }
  return parseDate(value, field);
}

function positiveInteger(value: unknown, field: string): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 1
  ) {
    throw new ApiError(400, `${field} must be a positive integer`);
  }
  return value;
}

function pathId(value: string | undefined): number {
  if (value === undefined || !/^[1-9]\d*$/.test(value)) {
    throw new ApiError(400, 'ID must be a positive integer');
  }
  return positiveInteger(Number(value), 'ID');
}

function parsePatientCreate(
  value: unknown,
): Parameters<typeof createPatient>[0] {
  const body = asObject(value);
  assertAllowedFields(body, ['name', 'email', 'phone', 'dateOfBirth']);
  const phone = optionalNullableText(body, 'phone');
  const dateOfBirth = optionalNullableDate(body, 'dateOfBirth');

  return {
    name: requiredText(body, 'name'),
    email: requiredEmail(body),
    ...(phone === undefined ? {} : { phone }),
    ...(dateOfBirth === undefined ? {} : { dateOfBirth }),
  };
}

function parsePatientUpdate(
  value: unknown,
): Parameters<typeof updatePatient>[1] {
  const body = asObject(value);
  assertAllowedFields(body, ['name', 'email', 'phone', 'dateOfBirth']);
  if (Object.keys(body).length === 0) {
    throw new ApiError(400, 'At least one patient field must be provided');
  }

  const data: Parameters<typeof updatePatient>[1] = {};
  if (Object.prototype.hasOwnProperty.call(body, 'name')) {
    data.name = requiredText(body, 'name');
  }
  if (Object.prototype.hasOwnProperty.call(body, 'email')) {
    data.email = requiredEmail(body);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'phone')) {
    const phone = optionalNullableText(body, 'phone');
    if (phone !== undefined) {
      data.phone = phone;
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'dateOfBirth')) {
    const dateOfBirth = optionalNullableDate(body, 'dateOfBirth');
    if (dateOfBirth !== undefined) {
      data.dateOfBirth = dateOfBirth;
    }
  }
  return data;
}

function parseDoctorCreate(
  value: unknown,
): Parameters<typeof createDoctor>[0] {
  const body = asObject(value);
  assertAllowedFields(body, ['name', 'specialty', 'email']);
  return {
    name: requiredText(body, 'name'),
    specialty: requiredText(body, 'specialty'),
    email: requiredEmail(body),
  };
}

function parseAppointmentCreate(
  value: unknown,
): Parameters<typeof bookAppointment>[0] {
  const body = asObject(value);
  assertAllowedFields(body, [
    'patientId',
    'doctorId',
    'appointmentDate',
    'notes',
  ]);
  const appointmentDate = parseDate(body['appointmentDate'], 'appointmentDate');
  if (appointmentDate.getTime() <= Date.now()) {
    throw new ApiError(400, 'appointmentDate must be in the future');
  }
  const notes = optionalNullableText(body, 'notes');

  return {
    patientId: positiveInteger(body['patientId'], 'patientId'),
    doctorId: positiveInteger(body['doctorId'], 'doctorId'),
    appointmentDate,
    ...(notes === undefined ? {} : { notes }),
  };
}

function getErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return undefined;
  }
  return typeof error.code === 'string' ? error.code : undefined;
}

function handleError(error: unknown, response: ServerResponse): void {
  if (response.headersSent) {
    response.destroy();
    return;
  }
  if (error instanceof ApiError) {
    sendJson(response, error.statusCode, { error: error.message });
    return;
  }

  switch (getErrorCode(error)) {
    case 'P2002':
      sendJson(response, 409, {
        error: 'A record with the supplied unique value already exists',
      });
      return;
    case 'P2025':
      sendJson(response, 404, {
        error: 'The requested record or related patient/doctor was not found',
      });
      return;
    case 'P2003':
      sendJson(response, 409, {
        error: 'The operation conflicts with a related record',
      });
      return;
    default:
      console.error('Unhandled API error:', error);
      sendJson(response, 500, { error: 'Internal server error' });
  }
}

async function routePatients(
  request: IncomingMessage,
  response: ServerResponse,
  path: string[],
): Promise<void> {
  if (path.length === 0) {
    if (request.method === 'GET') {
      sendJson(response, 200, await listPatients());
      return;
    }
    if (request.method === 'POST') {
      const patient = await createPatient(
        parsePatientCreate(await readJsonBody(request)),
      );
      sendJson(response, 201, patient);
      return;
    }
    methodNotAllowed(response, ['GET', 'POST']);
    return;
  }
  if (path.length !== 1) {
    notFound(response);
    return;
  }

  const id = pathId(path[0]);
  if (request.method === 'GET') {
    const patient = await getPatient(id);
    if (patient === null) {
      throw new ApiError(404, 'Patient not found');
    }
    sendJson(response, 200, patient);
    return;
  }
  if (request.method === 'PATCH') {
    const patient = await updatePatient(
      id,
      parsePatientUpdate(await readJsonBody(request)),
    );
    sendJson(response, 200, patient);
    return;
  }
  if (request.method === 'DELETE') {
    await deletePatient(id);
    sendNoContent(response);
    return;
  }
  methodNotAllowed(response, ['GET', 'PATCH', 'DELETE']);
}

async function routeDoctors(
  request: IncomingMessage,
  response: ServerResponse,
  path: string[],
): Promise<void> {
  if (path.length === 0) {
    if (request.method === 'GET') {
      sendJson(response, 200, await listDoctors());
      return;
    }
    if (request.method === 'POST') {
      const doctor = await createDoctor(
        parseDoctorCreate(await readJsonBody(request)),
      );
      sendJson(response, 201, doctor);
      return;
    }
    methodNotAllowed(response, ['GET', 'POST']);
    return;
  }
  if (path.length !== 1) {
    notFound(response);
    return;
  }
  if (request.method !== 'GET') {
    methodNotAllowed(response, ['GET']);
    return;
  }

  const doctor = await getDoctor(pathId(path[0]));
  if (doctor === null) {
    throw new ApiError(404, 'Doctor not found');
  }
  sendJson(response, 200, doctor);
}

async function routeAppointments(
  request: IncomingMessage,
  response: ServerResponse,
  path: string[],
): Promise<void> {
  if (path.length === 0) {
    if (request.method === 'GET') {
      sendJson(response, 200, await listAppointments());
      return;
    }
    if (request.method === 'POST') {
      const appointment = await bookAppointment(
        parseAppointmentCreate(await readJsonBody(request)),
      );
      sendJson(response, 201, appointment);
      return;
    }
    methodNotAllowed(response, ['GET', 'POST']);
    return;
  }

  if (path.length === 1) {
    if (request.method !== 'GET') {
      methodNotAllowed(response, ['GET']);
      return;
    }
    const appointment = await getAppointmentFull(pathId(path[0]));
    if (appointment === null) {
      throw new ApiError(404, 'Appointment not found');
    }
    sendJson(response, 200, appointment);
    return;
  }

  if (path.length !== 2) {
    notFound(response);
    return;
  }

  const id = pathId(path[0]);
  if (path[1] === 'status' && request.method === 'PATCH') {
    const body = asObject(await readJsonBody(request));
    assertAllowedFields(body, ['status']);
    const appointment = await setAppointmentStatus(
      id,
      requiredText(body, 'status'),
    );
    sendJson(response, 200, appointment);
    return;
  }
  if (path[1] === 'cancel' && request.method === 'POST') {
    const appointment = await setAppointmentStatus(id, CANCELLATION_STATUS);
    sendJson(response, 200, appointment);
    return;
  }
  if (path[1] === 'status') {
    methodNotAllowed(response, ['PATCH']);
    return;
  }
  if (path[1] === 'cancel') {
    methodNotAllowed(response, ['POST']);
    return;
  }
  notFound(response);
}

async function handleRequest(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const segments = new URL(request.url ?? '/', 'http://localhost').pathname
    .split('/')
    .filter(Boolean);
  if (segments[0] !== 'api' || segments[1] === undefined) {
    notFound(response);
    return;
  }

  const path = segments.slice(2);
  switch (segments[1]) {
    case 'patients':
      await routePatients(request, response, path);
      return;
    case 'doctors':
      await routeDoctors(request, response, path);
      return;
    case 'appointments':
      await routeAppointments(request, response, path);
      return;
    default:
      notFound(response);
  }
}

const port = Number(process.env['PORT'] ?? '3000');
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

const server = createServer((request, response) => {
  void handleRequest(request, response).catch((error: unknown) =>
    handleError(error, response),
  );
});

server.on('error', (error: Error) => {
  console.error('API server failed:', error);
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Hospital Appointment API listening on http://127.0.0.1:${port}`);
});
