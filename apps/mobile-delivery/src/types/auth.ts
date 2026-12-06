export interface StaffUser {
  id: number;
  name: string;
  role: string;
  permissions: string[];
}

export interface LoginResponse {
  token: string;
  refresh_token: string;
  user: StaffUser;
}

export interface ApiErrorBody {
  error?: string;
  reason?: string;
}
