import { randomUUID } from 'node:crypto';
import { strict as assert } from 'node:assert';
import {
  bookAppointment,
  cancelAllPatientAppointments,
  deleteAppointment,
  getAppointmentFull,
  getDoctorUpcomingAppointments,
  listAppointments,
  setAppointmentStatus,
} from './appointments.js';
import {
  createDoctor,
  deleteDoctor,
  getDoctor,
  listDoctors,
  listDoctorsBySpecialty,
} from './doctors.js';
import {
  createPatient,
  deletePatient,
  getPatient,
  listPatients,
  searchPatients,
  updatePatient,
  updatePatientPhone,
} from './patients.js';
import { prisma } from './lib/prisma.js';

async function runTests(): Promise<void> {
  const suffix = randomUUID();
  let patientId: number | undefined;
  let doctorId: number | undefined;
  let appointmentId: number | undefined;

  try {
    const patient = await createPatient({
      name: 'CRUD Test Patient',
      email: `crud-patient-${suffix}@example.com`,
      phone: '555-0201',
    });
    patientId = patient.id;
    assert.equal((await getPatient(patient.id))?.email, patient.email);
    assert(
      (await searchPatients('CRUD Test Patient')).some(
        (result) => result.id === patient.id,
      ),
    );
    assert((await listPatients()).some((result) => result.id === patient.id));
    await updatePatientPhone(patient.id, '555-0202');
    const updatedPatient = await updatePatient(patient.id, {
      name: 'Updated CRUD Test Patient',
    });
    assert.equal(updatedPatient.phone, '555-0202');
    console.log('Patient create, read, search, update, and list passed.');

    const doctor = await createDoctor({
      name: 'CRUD Test Doctor',
      specialty: `Test-${suffix}`,
      email: `crud-doctor-${suffix}@example.com`,
    });
    doctorId = doctor.id;
    assert.equal((await getDoctor(doctor.id))?.email, doctor.email);
    assert(
      (await listDoctors()).some((result) => result.id === doctor.id),
    );
    assert(
      (await listDoctorsBySpecialty(doctor.specialty)).some(
        (result) => result.id === doctor.id,
      ),
    );
    console.log('Doctor create, read, specialty search, and list passed.');

    const appointment = await bookAppointment({
      patientId: patient.id,
      doctorId: doctor.id,
      appointmentDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      notes: 'CRUD integration test',
    });
    appointmentId = appointment.id;
    assert.equal(appointment.Patient.id, patient.id);
    assert.equal(appointment.Doctor.id, doctor.id);
    assert.equal((await getAppointmentFull(appointment.id))?.id, appointment.id);
    assert(
      (await listAppointments()).some(
        (result) => result.id === appointment.id,
      ),
    );
    assert(
      (await getDoctorUpcomingAppointments(doctor.id)).some(
        (result) => result.id === appointment.id,
      ),
    );
    await setAppointmentStatus(appointment.id, 'completed');
    await setAppointmentStatus(appointment.id, 'scheduled');
    const cancelled = await cancelAllPatientAppointments(patient.id);
    assert(cancelled.count >= 1);
    await deleteAppointment(appointment.id);
    appointmentId = undefined;
    console.log(
      'Appointment book, read, upcoming query, status update, cancel, and delete passed.',
    );

    await deleteDoctor(doctor.id);
    doctorId = undefined;
    await deletePatient(patient.id);
    patientId = undefined;
    console.log('All CRUD integration checks passed.');
  } finally {
    if (appointmentId !== undefined) {
      await deleteAppointment(appointmentId);
    }
    if (doctorId !== undefined) {
      await deleteDoctor(doctorId);
    }
    if (patientId !== undefined) {
      await deletePatient(patientId);
    }
    await prisma.$disconnect();
  }
}

try {
  await runTests();
} catch (error: unknown) {
  console.error('CRUD integration test failed:', error);
  process.exitCode = 1;
}
