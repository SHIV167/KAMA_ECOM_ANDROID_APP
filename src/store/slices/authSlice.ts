import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { ApiError, apiRequest } from '../../lib/api';
import { clearToken, setToken } from '../../lib/token';

export type User = {
  id: string;
  name?: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  role?: 'user' | 'admin';
  avatar?: string;
  createdAt?: string;
  updatedAt?: string;
};

type LoginResponse = User & { token?: string };

type RegisterResponse = LoginResponse & { requiresOtp?: boolean; email?: string };

type AuthState = {
  user: User | null;
  isLoading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  justLoggedIn: boolean;
  requiresOtp: boolean;
  pendingOtpEmail: string | null;
  showDiscountModal: boolean;
};

const initialState: AuthState = {
  user: null,
  isLoading: false,
  error: null,
  isAuthenticated: false,
  justLoggedIn: false,
  requiresOtp: false,
  pendingOtpEmail: null,
  showDiscountModal: false,
};

const normalizeUser = (u: any): User => ({
  ...u,
  id: u.id || u._id,
});

export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const resp = await apiRequest<LoginResponse>('POST', '/api/auth/login', credentials, {
        returnToken: true,
        auth: false,
      });

      if (resp.token) {
        await setToken(resp.token);
      }

      const user = normalizeUser(resp);
      return { user };
    } catch (e) {
      console.error('[Auth] Login failed:', e);
      return rejectWithValue(e instanceof Error ? e.message : 'Login failed');
    }
  }
);

export const sendLoginOtp = createAsyncThunk(
  'auth/sendLoginOtp',
  async (payload: { contact: string; method: 'email' | 'phone' }, { rejectWithValue }) => {
    try {
      await apiRequest<any>('POST', '/api/auth/send-login-otp', payload, {
        returnToken: true,
        auth: false,
      });
      return { ok: true };
    } catch (e) {
      console.error('[Auth] Send OTP failed:', e);
      return rejectWithValue(e instanceof Error ? e.message : 'Failed to send OTP');
    }
  }
);

export const verifyLoginOtp = createAsyncThunk(
  'auth/verifyLoginOtp',
  async (payload: { contact: string; otp: string }, { rejectWithValue }) => {
    try {
      const resp = await apiRequest<any>('POST', '/api/auth/verify-login-otp', payload, {
        returnToken: true,
        auth: false,
      });

      const token = resp?.token;
      if (token) {
        await setToken(String(token));
      }

      const rawUser = (resp as any)?.user ? (resp as any).user : resp;
      const user = normalizeUser(rawUser);
      return { user };
    } catch (e) {
      console.error('[Auth] OTP verification failed:', e);
      return rejectWithValue(e instanceof Error ? e.message : 'OTP verification failed');
    }
  }
);

export const googleLoginUser = createAsyncThunk(
  'auth/googleLogin',
  async (payload: { idToken?: string; token?: string }, { rejectWithValue }) => {
    try {
      // If we already have a JWT token (from native WebView flow), just use it
      if (payload.token) {
        await setToken(payload.token);
        // Fetch user data using the token
        const user = await apiRequest<User>('GET', '/api/users/me');
        return { user: normalizeUser(user) };
      }

      // Otherwise exchange idToken for a JWT
      const resp = await apiRequest<LoginResponse>('POST', '/api/auth/google', payload, {
        returnToken: true,
        auth: false,
      });

      if (resp.token) {
        await setToken(resp.token);
      }

      const user = normalizeUser(resp);
      return { user };
    } catch (e) {
      console.error('[Auth] Google login failed:', e);
      return rejectWithValue(e instanceof Error ? e.message : 'Google login failed');
    }
  }
);

export const facebookLoginUser = createAsyncThunk(
  'auth/facebookLogin',
  async (payload: { accessToken?: string; token?: string }, { rejectWithValue }) => {
    try {
      // If we already have a JWT token (from native WebView flow), just use it
      if (payload.token) {
        await setToken(payload.token);
        // Fetch user data using the token
        const user = await apiRequest<User>('GET', '/api/users/me');
        return { user: normalizeUser(user) };
      }

      // Otherwise exchange accessToken for a JWT
      const resp = await apiRequest<LoginResponse>('POST', '/api/auth/facebook', payload, {
        returnToken: true,
        auth: false,
      });

      if (resp.token) {
        await setToken(resp.token);
      }

      const user = normalizeUser(resp);
      return { user };
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Facebook login failed');
    }
  }
);

export const registerUser = createAsyncThunk(
  'auth/register',
  async (payload: { name: string; email: string; password: string; phone?: string }, { rejectWithValue }) => {
    try {
      const resp = await apiRequest<RegisterResponse>('POST', '/api/auth/register', payload, {
        returnToken: true,
        auth: false,
      });

      if ((resp as any)?.requiresOtp) {
        const email = String((resp as any)?.email || payload.email || '').trim().toLowerCase();
        return { requiresOtp: true, email } as any;
      }

      if (resp.token) {
        await setToken(resp.token);
      }

      const user = normalizeUser(resp);
      return { user };
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Registration failed');
    }
  }
);

export const verifyEmailOtp = createAsyncThunk(
  'auth/verifyEmailOtp',
  async (payload: { email: string; otp: string }, { rejectWithValue }) => {
    try {
      const resp = await apiRequest<LoginResponse>('POST', '/api/auth/otp/verify', payload, {
        returnToken: true,
        auth: false,
      });

      if ((resp as any)?.token) {
        await setToken((resp as any).token);
      }

      const user = normalizeUser(resp);
      return { user };
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'OTP verification failed');
    }
  }
);

export const resendEmailOtp = createAsyncThunk(
  'auth/resendEmailOtp',
  async (payload: { email: string }, { rejectWithValue }) => {
    try {
      await apiRequest<any>('POST', '/api/auth/otp/resend', payload, {
        returnToken: true,
        auth: false,
      });
      return { ok: true };
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Resend OTP failed');
    }
  }
);

export const fetchCurrentUser = createAsyncThunk(
  'auth/fetchCurrentUser',
  async (_, { rejectWithValue }) => {
    try {
      const user = await apiRequest<User>('GET', '/api/users/me');
      return { user: normalizeUser(user) };
    } catch (e) {
      if (e instanceof ApiError) {
        return rejectWithValue({ message: e.message, status: e.status });
      }
      return rejectWithValue({ message: e instanceof Error ? e.message : 'Request failed' });
    }
  }
);

export const updateProfile = createAsyncThunk(
  'auth/updateProfile',
  async (data: Partial<User>, { rejectWithValue, getState }) => {
    try {
      const state = getState() as { auth: AuthState };
      const user = state.auth.user;
      if (!user?.id) {
        throw new Error('Not authenticated');
      }

      const updated = await apiRequest<User>('PUT', `/api/users/${user.id}`, data);
      return { user: normalizeUser(updated) };
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Profile update failed');
    }
  }
);

export const logoutUser = createAsyncThunk('auth/logout', async () => {
  await clearToken();
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearJustLoggedIn: (state) => {
      state.justLoggedIn = false;
    },
    setUser: (state, action: PayloadAction<User | null>) => {
      state.user = action.payload;
      state.isAuthenticated = Boolean(action.payload);
    },
    clearDiscountModal: (state) => {
      state.showDiscountModal = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.justLoggedIn = false;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.justLoggedIn = true;
        state.requiresOtp = false;
        state.pendingOtpEmail = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.user = null;
        state.isAuthenticated = false;
        state.justLoggedIn = false;
      })
      .addCase(googleLoginUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.justLoggedIn = false;
      })
      .addCase(googleLoginUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.justLoggedIn = true;
        state.requiresOtp = false;
        state.pendingOtpEmail = null;
      })
      .addCase(googleLoginUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.user = null;
        state.isAuthenticated = false;
        state.justLoggedIn = false;
      })
      .addCase(facebookLoginUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.justLoggedIn = false;
      })
      .addCase(facebookLoginUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.justLoggedIn = true;
        state.requiresOtp = false;
        state.pendingOtpEmail = null;
      })
      .addCase(facebookLoginUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.user = null;
        state.isAuthenticated = false;
        state.justLoggedIn = false;
      })
      .addCase(registerUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.justLoggedIn = false;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.isLoading = false;
        if ((action.payload as any)?.requiresOtp) {
          state.user = null;
          state.isAuthenticated = false;
          state.justLoggedIn = false;
          state.requiresOtp = true;
          state.pendingOtpEmail = String((action.payload as any)?.email || '').trim().toLowerCase() || null;
        } else {
          state.user = (action.payload as any).user;
          state.isAuthenticated = true;
          state.justLoggedIn = true;
          state.requiresOtp = false;
          state.pendingOtpEmail = null;
          state.showDiscountModal = true;
        }
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.user = null;
        state.isAuthenticated = false;
        state.justLoggedIn = false;
        state.requiresOtp = false;
        state.pendingOtpEmail = null;
      })
      .addCase(verifyEmailOtp.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.justLoggedIn = false;
      })
      .addCase(verifyEmailOtp.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.justLoggedIn = true;
        state.requiresOtp = false;
        state.pendingOtpEmail = null;
        state.showDiscountModal = true;
      })
      .addCase(verifyEmailOtp.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.user = null;
        state.isAuthenticated = false;
        state.justLoggedIn = false;
      })
      .addCase(resendEmailOtp.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(resendEmailOtp.fulfilled, (state) => {
        state.isLoading = false;
        state.error = null;
      })
      .addCase(resendEmailOtp.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(sendLoginOtp.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.justLoggedIn = false;
      })
      .addCase(sendLoginOtp.fulfilled, (state) => {
        state.isLoading = false;
        state.error = null;
      })
      .addCase(sendLoginOtp.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(verifyLoginOtp.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.justLoggedIn = false;
      })
      .addCase(verifyLoginOtp.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.justLoggedIn = true;
        state.requiresOtp = false;
        state.pendingOtpEmail = null;
      })
      .addCase(verifyLoginOtp.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.justLoggedIn = false;
      })
      .addCase(fetchCurrentUser.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.error = null;
        state.justLoggedIn = false;
      })
      .addCase(fetchCurrentUser.rejected, (state, action) => {
        state.isLoading = false;
        state.justLoggedIn = false;

        const payload = action.payload as { message?: string; status?: number } | undefined;
        const status = payload?.status;

        if (status === 401 || status === 403) {
          state.user = null;
          state.isAuthenticated = false;
        }
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.isAuthenticated = false;
        state.error = null;
        state.justLoggedIn = false;
        state.requiresOtp = false;
        state.pendingOtpEmail = null;
      })
      .addCase(updateProfile.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearError, clearJustLoggedIn, setUser, clearDiscountModal } = authSlice.actions;
export default authSlice.reducer;
