
import { db } from "./db.js";

import type {
  DoctorProfileDocument,
  ClinicDocument,
  DepartmentDocument,
} from "../types/database.types.js";

// Doctor Profiles
export const doctorProfilesCollection =
  db.collection<DoctorProfileDocument>(
    "doctor_profiles"
  );

// Clinics
export const clinicsCollection =
  db.collection<ClinicDocument>(
    "clinics"
  );

// Departments
export const departmentsCollection =
  db.collection<DepartmentDocument>(
    "departments"
  );
