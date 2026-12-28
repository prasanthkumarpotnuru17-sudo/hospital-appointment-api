import { prisma } from './lib/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import type {
  AppointmentCreateInput,
  AppointmentGetPayload,
  AppointmentModel,
} from '../generated/prisma/models/Appointment.js';

type BookAppointmentData = Pick<
  AppointmentCreateInput,
  'appointmentDate' | 'notes'
> & {
  patientId: number;
  doctorId: number;
};

type AppointmentWithPatientAndDoctor = AppointmentGetPayload<{
  include: { Patient: true; Doctor: true };
}>;

export async function bookAppointment(
  data: BookAppointmentData,
): Promise<AppointmentWithPatientAndDoctor> {
  const { patientId, doctorId, appointmentDate, notes } = data;

  return prisma.appointment.create({
    data: {
      appointmentDate,
      ...(notes === undefined ? {} : { notes }),
      Patient: { connect: { id: patientId } },
      Doctor: { connect: { id: doctorId } },
    },
    include: {
      Patient: true,
      Doctor: true,
    },
  });
}

export async function listAppointments(): Promise<
  AppointmentWithPatientAndDoctor[]
> {
  return prisma.appointment.findMany({
    include: {
      Patient: true,
      Doctor: true,
    },
    orderBy: { appointmentDate: 'asc' },
  });
}

export async function getAppointmentFull(
  id: number,
): Promise<AppointmentWithPatientAndDoctor | null> {
  return prisma.appointment.findUnique({
    where: { id },
    include: {
      Patient: true,
      Doctor: true,
    },
  });
}

export async function getDoctorUpcomingAppointments(
  doctorId: number,
): Promise<AppointmentModel[]> {
  return prisma.appointment.findMany({
    where: {
      doctorId,
      appointmentDate: { gt: new Date() },
      status: 'scheduled',
    },
    orderBy: { appointmentDate: 'asc' },
  });
}

export async function setAppointmentStatus(
  id: number,
  status: string,
): Promise<AppointmentModel> {
  return prisma.appointment.update({
    where: { id },
    data: { status },
  });
}

export async function cancelAllPatientAppointments(
  patientId: number,
): Promise<Prisma.BatchPayload> {
  return prisma.appointment.updateMany({
    where: {
      patientId,
      status: 'scheduled',
    },
    data: { status: 'cancelled' },
  });
}

export async function deleteAppointment(
  id: number,
): Promise<AppointmentModel> {
  return prisma.appointment.delete({ where: { id } });
}
