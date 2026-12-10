generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Patient {
  id            String    @id @default(cuid())
  patientId     Int       @unique @default(autoincrement()) @map("patient_id")
  fullName      String
  age           Int?
  phone         String
  mainComplaint String?
  medicalNotes  String?
  registeredBy  String
  registeredAt  DateTime  @default(now())
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  isDeleted    Boolean   @default(false)

  visits           Visit[]
  payments         Payment[]
  visitConsumables VisitConsumable[] @relation("PatientVisitConsumables")

  @@index([patientId])
  @@index([phone])
  @@index([fullName])
}