/**
 * Auth endpoints that talk to the real server.
 * (Everything for sign-in and account recovery lives here.)
 */
import type {
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  MessageResponse,
  RefreshResponse,
  RegisterRequest,
  RegisterResponse,
  ResendOtpRequest,
  ResendOtpResponse,
  ResetPasswordRequest,
  VerifyOtpRequest,
} from "./types";
import { api } from "./http";

export interface AppleLoginRequest {
  identityToken: string; // the token Apple returned to the app
  fullName?: string; // Apple only shares the name the first time
  nonce: string; // the plain random value (Apple got its SHA-256 hash)
}

export const authApi = {
  /** POST /api/v1/user/login: accepts an email or a phone number */
  login: (body: LoginRequest) =>
    api.post<LoginResponse>("/api/v1/user/login", body, { auth: false }),

  /** POST /api/v1/user/apple: signs in (or signs up) with the token Apple gave the app */
  apple: (body: AppleLoginRequest) =>
    api.post<LoginResponse>("/api/v1/user/apple", body, { auth: false }),

  /** POST /api/v1/user/register  (public: no login token is sent) */
  register: (body: RegisterRequest) =>
    api.post<RegisterResponse>("/api/v1/user/register", body, { auth: false }),

  /** POST /api/v1/user/verifyOtp */
  verifyOtp: (body: VerifyOtpRequest) =>
    api.post<MessageResponse>("/api/v1/user/verifyOtp", body, { auth: false }),

  /** POST /api/v1/user/resendOtp */
  resendOtp: (body: ResendOtpRequest) =>
    api.post<ResendOtpResponse>("/api/v1/user/resendOtp", body, { auth: false }),

  /** POST /api/v1/user/forgotPassword: emails a reset code */
  forgotPassword: (body: ForgotPasswordRequest) =>
    api.post<MessageResponse>("/api/v1/user/forgotPassword", body, { auth: false }),

  /** POST /api/v1/user/resetPassword: checks the code and saves the new password */
  resetPassword: (body: ResetPasswordRequest) =>
    api.post<MessageResponse>("/api/v1/user/resetPassword", body, { auth: false }),

    /** POST /api/v1/user/changePassword: needs login (token is sent automatically) */
  changePassword: (body: ChangePasswordRequest) =>
    api.post<MessageResponse>("/api/v1/user/changePassword", body),

  /** POST /api/v1/user/refresh: returns a new access token */
  refresh: (refreshToken?: string | null) =>
    api.post<RefreshResponse>(
      "/api/v1/user/refresh",
      refreshToken ? { refreshToken } : undefined,
      { auth: false },
    ),

  /** POST /api/v1/user/logout: the token is passed in by hand because the app clears it first */
  logout: (token?: string | null, refreshToken?: string | null) =>
    api.post<MessageResponse>(
      "/api/v1/user/logout",
      refreshToken ? { refreshToken } : undefined,
      { auth: false, headers: token ? { Authorization: `Bearer ${token}` } : undefined },
    ),
};