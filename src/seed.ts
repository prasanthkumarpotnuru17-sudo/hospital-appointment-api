import { prisma } from './lib/prisma.js';

async function ensureAppointment(
  patientId: number,
  doctorId: number,
  appointmentDate: Date,
  notes: string,
): Promise<void> {
  const existingAppointment = await prisma.appointment.findFirst({
    where: {
      patientId,
      doctorId,
      appointmentDate,
    },
  });

  if (existingAppointment !== null) {
    return;
  }

  await prisma.appointment.create({
    data: {
      appointmentDate,
      notes,
      Patient: { connect: { id: patientId } },
      Doctor: { connect: { id: doctorId } },
    },
  });
}

async function seed(): Promise<void> {
  const firstPatient = await prisma.patient.upsert({
    where: { email: 'seed.alex@example.com' },
    update: { name: 'Alex Rivera' },
    create: {
      name: 'Alex Rivera',
      email: 'seed.alex@example.com',
      phone: '555-0101',
    },
  });
  const secondPatient = await prisma.patient.upsert({
    where: { email: 'seed.jamie@example.com' },
    update: { name: 'Jamie Chen' },
    create: {
      name: 'Jamie Chen',
      email: 'seed.jamie@example.com',
      phone: '555-0102',
    },
  });

  const firstDoctor = await prisma.doctor.upsert({
    where: { email: 'seed.morgan@example.com' },
    update: { name: 'Morgan Patel', specialty: 'Cardiology' },
    create: {
      name: 'Morgan Patel',
      specialty: 'Cardiology',
      email: 'seed.morgan@example.com',
    },
  });
  const secondDoctor = await prisma.doctor.upsert({
    where: { email: 'seed.taylor@example.com' },
    update: { name: 'Taylor Brooks', specialty: 'Neurology' },
    create: {
      name: 'Taylor Brooks',
      specialty: 'Neurology',
      email: 'seed.taylor@example.com',
    },
  });

  const appointmentDate = new Date('2030-01-15T10:00:00.000Z');
  await ensureAppointment(
    firstPatient.id,
    firstDoctor.id,
    appointmentDate,
    'Seed appointment: cardiology consultation',
  );
  await ensureAppointment(
    secondPatient.id,
    secondDoctor.id,
    new Date('2030-01-16T11:00:00.000Z'),
    'Seed appointment: neurology consultation',
  );

  console.log('Seed data is ready: 2 patients, 2 doctors, and 2 appointments.');
}

try {
  await seed();
} catch (error: unknown) {
  console.error('Prisma seed failed:', error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
