import { useMutation } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { authApi } from "../auth";
import type {
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResendOtpRequest,
  ResetPasswordRequest,
  VerifyOtpRequest,
} from "../types";

/**
 * Every hook here works the same way:
 *
 *   const m = useRegisterMutation();
 *   await m.mutateAsync(body)   // or m.mutate(body, { onSuccess, onError })
 *   m.isPending                 -> true while the request is running
 *   m.error                     -> an ApiError (show it with getErrorMessage(error))
 */

/** Create an account */
export const useRegisterMutation = () =>
  useMutation({
    mutationFn: (body: RegisterRequest) => authApi.register(body),
  });

/** Check the 6-digit code that was emailed to the user */
export const useVerifyOtpMutation = () =>
  useMutation({
    mutationFn: (body: VerifyOtpRequest) => authApi.verifyOtp(body),
  });

/** Email a new 6-digit code */
export const useResendOtpMutation = () =>
  useMutation({
    mutationFn: (body: ResendOtpRequest) => authApi.resendOtp(body),
  });

/** Email a password-reset code (also used by "Resend" on the code screen) */
export const useForgotPasswordMutation = () =>
  useMutation({
    mutationFn: (body: ForgotPasswordRequest) => authApi.forgotPassword(body),
  });

/** Check the reset code and save the new password */
export const useResetPasswordMutation = () =>
  useMutation({
    mutationFn: (body: ResetPasswordRequest) => authApi.resetPassword(body),
  });

/**
 * Sign in. On success the token and the user (including `role`) are saved,
 * so the screen can immediately ask getPostLoginDestination() where to go.
 */
export const useLoginMutation = () =>
  useMutation({
    mutationFn: async (body: LoginRequest) => {
      const res = await authApi.login(body);
      useAuthStore.getState().startSession(res);
      return res;
    },
  });