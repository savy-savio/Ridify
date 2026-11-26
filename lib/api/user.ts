/**
 * User account actions.
 *
 * updateUser, roleSelect and whatAreYouLookingFor talk to the real server.
 * The rest still run on the device, as before.
 */
import { ApiError, getToken, pause } from "./client";
import { api } from "./http";
import {
  LocalAccount,
  SESSION_PREFIX,
  checkPassword,
  findAccountByIdentifier,
  loadAccounts,
  normalizeEmail,
  removePassword,
  requireCurrentAccount,
  saveAccounts,
  setPassword,
} from "./local-db";
import {
  ChangePasswordRequest,
  ForgotPasswordRequest,
  GetUserResponse,
  LoginRequest,
  LoginResponse,
  MessageResponse,
  PickedImage,
  RegisterRequest,
  RegisterResponse,
  ResendOtpRequest,
  ResendOtpResponse,
  ResetPasswordRequest,
  RoleSelectRequest,
  RoleSelectResponse,
  UpdateUserResponse,
  VerifyOtpRequest,
  WhatAreYouLookingForRequest,
  WhatAreYouLookingForResponse,
} from "./types";

const OTP_LENGTH = 6;
const isCode = (otp: string) => new RegExp(`^\\d{${OTP_LENGTH}}$`).test(otp);

const summary = (a: LocalAccount) => ({
  fullName: a.fullName,
  email: a.email,
  phoneNumber: a.phoneNumber,
});

export const userApi = {
  // ----- no login needed -----
  register: async (body: RegisterRequest): Promise<RegisterResponse> => {
    await pause();
    const email = normalizeEmail(body.email);
    const accounts = await loadAccounts();
    if (accounts[email]) {
      throw new ApiError("An account with this email already exists.", 409);
    }
    const phoneTaken = Object.values(accounts).some(
      (a) => a.phoneNumber && a.phoneNumber === body.phoneNumber,
    );
    if (phoneTaken) {
      throw new ApiError("An account with this phone number already exists.", 409);
    }
    const account: LocalAccount = {
      fullName: body.fullName.trim(),
      email,
      phoneNumber: body.phoneNumber,
      verified: false,
      image: null,
      searchingFor: null,
      roleForHome: null,
      roleForJob: null,
      categoryForJob: null,
      createdAt: new Date().toISOString(),
    };
    await setPassword(email, body.password);
    await saveAccounts({ ...accounts, [email]: account });
    return {
      message: "Account created. Enter the 6-digit code to verify it.",
      data: summary(account),
    };
  },

  verifyOtp: async (body: VerifyOtpRequest): Promise<MessageResponse> => {
    await pause();
    const email = normalizeEmail(body.email);
    const accounts = await loadAccounts();
    const account = accounts[email];
    if (!account) throw new ApiError("We could not find that account.", 404);
    if (!isCode(body.otp)) throw new ApiError("Enter the 6-digit code.", 400);
    await saveAccounts({ ...accounts, [email]: { ...account, verified: true } });
    return { message: "Your account is verified. You can now sign in." };
  },

  resendOtp: async (body: ResendOtpRequest): Promise<ResendOtpResponse> => {
    await pause();
    const accounts = await loadAccounts();
    const account = accounts[normalizeEmail(body.email)];
    if (!account) throw new ApiError("We could not find that account.", 404);
    return { message: "Code sent.", data: summary(account) };
  },

  forgotPassword: async (body: ForgotPasswordRequest): Promise<MessageResponse> => {
    await pause();
    const accounts = await loadAccounts();
    if (!accounts[normalizeEmail(body.email)]) {
      throw new ApiError("We could not find an account with that email.", 404);
    }
    return { message: "Enter the 6-digit code to continue." };
  },

  resetPassword: async (body: ResetPasswordRequest): Promise<MessageResponse> => {
    await pause();
    const email = normalizeEmail(body.email);
    const accounts = await loadAccounts();
    if (!accounts[email]) {
      throw new ApiError("We could not find that account.", 404);
    }
    if (!isCode(body.otp)) throw new ApiError("Enter the 6-digit code.", 400);
    await setPassword(email, body.newPassword);
    return { message: "Your password has been updated." };
  },

  login: async (body: LoginRequest): Promise<LoginResponse> => {
    await pause();
    const account = await findAccountByIdentifier(body.emailOrPhoneNumber);
    if (!account || !(await checkPassword(account.email, body.password))) {
      throw new ApiError("Incorrect email/phone number or password.", 401);
    }
    if (!account.verified) {
      throw new ApiError("Please verify your account before signing in.", 403);
    }
    return {
      message: "Signed in.",
      token: `${SESSION_PREFIX}${account.email}`,
      data: {
        fullName: account.fullName,
        email: account.email,
        phoneNumber: account.phoneNumber,
        searchingFor: account.searchingFor,
        roleForHome: account.roleForHome,
        roleForJob: account.roleForJob,
      },
    };
  },

  // ----- login needed -----
    // ----- login needed -----
  changePassword: async (body: ChangePasswordRequest): Promise<MessageResponse> => {
    await pause();
    const { account } = await requireCurrentAccount();
    if (!(await checkPassword(account.email, body.password))) {
      throw new ApiError("Your current password is incorrect.", 400);
    }
    if (body.newPassword !== body.confirmPassword) {
      throw new ApiError("The new passwords do not match.", 400);
    }
    await setPassword(account.email, body.newPassword);
    return { message: "Your password has been changed." };
  },

  /** POST /api/v1/user/roleSelect */
  roleSelect: (body: RoleSelectRequest) =>
    api.post<RoleSelectResponse>("/api/v1/user/roleSelect", body),

  /** POST /api/v1/user/whatAreYouLookingFor */
  whatAreYouLookingFor: (body: WhatAreYouLookingForRequest) =>
    api.post<WhatAreYouLookingForResponse>(
      "/api/v1/user/whatAreYouLookingFor",
      body,
    ),

  getUser: async (): Promise<GetUserResponse> => {
    const { account } = await requireCurrentAccount();
    return {
      message: "OK",
      info: {
        fullName: account.fullName,
        email: account.email,
        phoneNumber: account.phoneNumber,
        searchingFor: account.searchingFor,
        roleForHome: account.roleForHome,
        roleForJob: account.roleForJob,
        categoryForJob: account.categoryForJob,
      },
      img: account.image,
    };
  },

  /** PUT /api/v1/user/updateUser (multipart: fullName + image) */
  updateUser: async (input: {
    fullName?: string;
    image?: PickedImage;
  }): Promise<UpdateUserResponse> => {
    const form = new FormData();
    if (input.fullName?.trim()) form.append("fullName", input.fullName.trim());
    if (input.image) {
      form.append("image", {
        uri: input.image.uri,
        name: input.image.name,
        type: input.image.type,
      } as any);
    }
    return api.put<UpdateUserResponse>("/api/v1/user/updateUser", form);
  },

  deleteAccount: async (): Promise<void> => {
    const token = getToken();
    if (!token?.startsWith(SESSION_PREFIX)) return;
    const email = token.slice(SESSION_PREFIX.length);
    const accounts = await loadAccounts();
    delete accounts[email];
    await saveAccounts(accounts);
    await removePassword(email);
  },
};