const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function convertPatientIds() {
  console.log('🔄 Checking if patientId conversion is needed...');

  try {
    // Check if patientId column is still String type (contains non-numeric values)
    const sample = await prisma.$queryRaw`
      SELECT patient_id FROM "Patient" WHERE patient_id !~ '^\d+$' LIMIT 1
    `;

    if (sample.length === 0) {
      console.log('✅ patientId already converted to integers');
      return;
    }

    console.log('🔄 Converting patientId from String to sequential Int...');

    // Get all patients ordered by createdAt
    const patients = await prisma.$queryRaw`
      SELECT id, patient_id, created_at FROM "Patient" ORDER BY created_at ASC
    `;

    console.log(`📊 Found ${patients.length} patients to convert`);

    // Convert each patient to sequential numbers starting from 1
    for (let i = 0; i < patients.length; i++) {
      const patient = patients[i];
      const newPatientId = i + 1;

      await prisma.$executeRaw`
        UPDATE "Patient" SET "patient_id" = ${newPatientId} WHERE "id" = ${patient.id}
      `;

      console.log(`   ${patient.patient_id} → ${newPatientId} (${patient.id.substring(0, 8)}...)`);
    }

    // Reset the sequence to continue from the max patientId + 1
    const maxId = patients.length;
    await prisma.$executeRaw`
      SELECT setval(pg_get_serial_sequence('"Patient"', 'patient_id'), ${maxId + 1}, false)
    `;

    console.log(`✅ Conversion complete. Next patientId will be ${maxId + 1}`);

  } catch (error) {
    console.error('❌ Conversion error:', error.message);
    // Don't throw - let the app start even if conversion fails
  } finally {
    await prisma.$disconnect();
  }
}

// Run if this file is executed directly
if (require.main === module) {
  convertPatientIds();
}

module.exports = { convertPatientIds };