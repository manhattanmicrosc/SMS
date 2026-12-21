export type UserRole = 'super_admin' | 'admin' | 'faculty' | 'teacher' | 'student';
export type UserStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export interface DbUser {
  id: string; full_name: string; full_name_ur: string; email: string;
  password_hash: string; role: UserRole; status: UserStatus;
  roll_number: string | null; class_name: string | null; section: string | null;
  phone: string | null; guardian_name: string | null; subject_specialty: string | null;
  token_version: number; created_at: string; approved_at: string | null; approved_by: string | null;
}
export interface DbDue {
  id: string; student_id: string; class_name: string; section: string;
  title_en: string; title_ur: string; amount_due: number; amount_paid: number;
  due_date: string; status: 'paid' | 'partial' | 'pending' | 'overdue';
  paid_at: string | null; created_at: string;
}
