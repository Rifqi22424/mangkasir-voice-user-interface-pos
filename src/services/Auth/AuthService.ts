import axios from 'axios';
import {
  editProfile,
  LoginData,
  LoginResponse,
  RegisterData,
  ResponseApi,
  User,
  VerifyOtpPayload,
  ResendOtpPayload,
} from '../../types/AuthInterfcae';
import {
  axiosInstanceWithoutToken,
  createAxiosInstanceWithToken,
} from '../../api/AxiosIntance';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {apiRequest} from '../ApiClient/ApiClient';
import {REACT_APP_BASE_URL} from '@env';

const RegisterService = async (data: RegisterData): Promise<ResponseApi> => {
  try {
    const response = await axiosInstanceWithoutToken.post<ResponseApi>(
      '/service/v1/auth/register?isMobile=true',
      data,
    );
    console.log('Register response:', response);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data;
      if (errorData?.errors) {
        throw new Error(JSON.stringify(errorData));
      }
      if (error.response?.status === 502) {
        throw new Error('Server error: Bad Gateway');
      }
      throw new Error(error.message || 'Registration failed');
    } else {
      throw new Error('An unexpected error occurred');
    }
  }
};

const LoginService = async (
  data: LoginData,
): Promise<ResponseApi<LoginResponse>> => {
  try {
    const response = await axiosInstanceWithoutToken.post<
      ResponseApi<LoginResponse>
    >('/service/v1/auth/login', data);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data;
      if (error.response?.status === 502) {
        throw new Error('Server error: Bad Gateway');
      }
      if (errorData) {
        throw new Error(JSON.stringify(errorData));
      }
      throw new Error(error.message || 'Login failed');
    } else {
      throw new Error('An unexpected error occurred');
    }
  }
};

const verifyOtpService = async (
  payload: VerifyOtpPayload,
): Promise<ResponseApi> => {
  try {
    console.log("payload", payload)
    const response = await axiosInstanceWithoutToken.post<ResponseApi>(
      '/service/v1/auth/verify-otp',
      payload,
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data;
      if (errorData?.errors) {
        throw new Error(JSON.stringify(errorData));
      }
      if (error.response?.status === 502) {
        throw new Error('Server error: Bad Gateway');
      }
      throw new Error(
        error.response?.data?.message || error.message || 'OTP verification failed',
      );
    } else {
      throw new Error('An unexpected error occurred');
    }
  }
};

const resendOtpService = async (
  payload: ResendOtpPayload,
): Promise<ResponseApi> => {
  try {
    const response = await axiosInstanceWithoutToken.post<ResponseApi>(
      '/service/v1/auth/resend-otp',
      payload,
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data;
      if (errorData?.errors) {
        throw new Error(JSON.stringify(errorData));
      }
      if (error.response?.status === 502) {
        throw new Error('Server error: Bad Gateway');
      }
      throw new Error(
        error.response?.data?.message || error.message || 'Failed to resend OTP',
      );
    } else {
      throw new Error('An unexpected error occurred');
    }
  }
};

const revokeToken = async (refreshToken: string) => {
  try {
    console.log('Revoking token...' + refreshToken);
    const url = `/service/v1/auth/revoke-token?token=${refreshToken}`;
    console.log('url', url);
    await apiRequest('get', url);
    console.log('Token revoked successfully');
    return true; 
  } catch (error) {
    console.warn(' Error revoking token (continuing anyway):', error);
    return false;
  }
};

const getMe = async () => {
  try {
    const url = '/service/v1/me';
    const response: any = await apiRequest('get', url);
    const res = response.data.user;
    return res as User;
  } catch (error) {
    throw new Error('An unexpected error occurred');
  }
};

const EditProfile = async (data: editProfile) => {
  try {
    const url = '/service/v1/profile';
    const response = await apiRequest('put', url, data);
    return response;
  } catch (error) {
    throw new Error('An unexpected error occurred');
  }
};

export {
  RegisterService,
  LoginService,
  EditProfile,
  getMe,
  revokeToken,
  verifyOtpService,
  resendOtpService,
};
