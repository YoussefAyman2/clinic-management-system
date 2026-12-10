-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Visit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "visitId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "receptionId" TEXT,
    "visitDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "complaint" TEXT NOT NULL,
    "clinicalNotes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "discount" REAL NOT NULL DEFAULT 0,
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "paidAmount" REAL NOT NULL DEFAULT 0,
    "remainingBalance" REAL NOT NULL DEFAULT 0,
    "commissionRate" REAL NOT NULL DEFAULT 0,
    "commissionAmount" REAL NOT NULL DEFAULT 0,
    "consumableCost" REAL NOT NULL DEFAULT 0,
    "netProfit" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Visit_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Visit_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Visit_receptionId_fkey" FOREIGN KEY ("receptionId") REFERENCES "Reception" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Visit" ("clinicalNotes", "commissionAmount", "commissionRate", "complaint", "consumableCost", "createdAt", "discount", "doctorId", "id", "netProfit", "paidAmount", "patientId", "receptionId", "remainingBalance", "status", "totalAmount", "updatedAt", "visitDate", "visitId") SELECT "clinicalNotes", "commissionAmount", "commissionRate", "complaint", "consumableCost", "createdAt", "discount", "doctorId", "id", "netProfit", "paidAmount", "patientId", "receptionId", "remainingBalance", "status", "totalAmount", "updatedAt", "visitDate", "visitId" FROM "Visit";
DROP TABLE "Visit";
ALTER TABLE "new_Visit" RENAME TO "Visit";
CREATE UNIQUE INDEX "Visit_visitId_key" ON "Visit"("visitId");
CREATE INDEX "Visit_patientId_idx" ON "Visit"("patientId");
CREATE INDEX "Visit_doctorId_idx" ON "Visit"("doctorId");
CREATE INDEX "Visit_receptionId_idx" ON "Visit"("receptionId");
CREATE INDEX "Visit_visitDate_idx" ON "Visit"("visitDate");
CREATE INDEX "Visit_status_idx" ON "Visit"("status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
