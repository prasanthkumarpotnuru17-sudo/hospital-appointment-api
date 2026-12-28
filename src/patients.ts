import { prisma } from './lib/prisma.js';
import type {
  PatientCreateInput,
  PatientModel,
  PatientUpdateInput,
} from '../generated/prisma/models/Patient.js';

type CreatePatientData = Pick<
  PatientCreateInput,
  'name' | 'email' | 'phone' | 'dateOfBirth'
>;

type UpdatePatientData = Pick<
  PatientUpdateInput,
  'name' | 'email' | 'phone' | 'dateOfBirth'
>;

export async function createPatient(
  data: CreatePatientData,
): Promise<PatientModel> {
  return prisma.patient.create({ data });
}

export async function listPatients(): Promise<PatientModel[]> {
  return prisma.patient.findMany({
    orderBy: { id: 'asc' },
  });
}

export async function getPatient(
  id: number,
): Promise<PatientModel | null> {
  return prisma.patient.findUnique({ where: { id } });
}

export async function updatePatient(
  id: number,
  data: UpdatePatientData,
): Promise<PatientModel> {
  return prisma.patient.update({
    where: { id },
    data,
  });
}

export async function searchPatients(
  name: string,
): Promise<PatientModel[]> {
  return prisma.patient.findMany({
    where: {
      name: {
        contains: name,
        mode: 'insensitive',
      },
    },
  });
}

export async function updatePatientPhone(
  id: number,
  phone: string | null,
): Promise<PatientModel> {
  return prisma.patient.update({
    where: { id },
    data: { phone },
  });
}

export async function deletePatient(id: number): Promise<PatientModel> {
  return prisma.patient.delete({ where: { id } });
}
