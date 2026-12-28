import { prisma } from './lib/prisma.js';
import type {
  DoctorCreateInput,
  DoctorModel,
} from '../generated/prisma/models/Doctor.js';

type CreateDoctorData = Pick<
  DoctorCreateInput,
  'name' | 'specialty' | 'email'
>;

export async function createDoctor(
  data: CreateDoctorData,
): Promise<DoctorModel> {
  return prisma.doctor.create({ data });
}

export async function listDoctors(): Promise<DoctorModel[]> {
  return prisma.doctor.findMany({
    orderBy: { id: 'asc' },
  });
}

export async function getDoctor(
  id: number,
): Promise<DoctorModel | null> {
  return prisma.doctor.findUnique({ where: { id } });
}

export async function listDoctorsBySpecialty(
  specialty: string,
): Promise<DoctorModel[]> {
  return prisma.doctor.findMany({
    where: { specialty },
  });
}

export async function deleteDoctor(id: number): Promise<DoctorModel> {
  return prisma.doctor.delete({ where: { id } });
}
