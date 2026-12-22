import { patch } from '@/assets/utils/api';
import { saveTokens } from './auth-storage';

export interface NewPassword {
  old_password: string;
  password: string;
  password_confirmation: string;
}

/**
 * Changes the signed-in person's password, whoever they are: students,
 * tutors and parents share one address. Every sign-in from before ends,
 * this one too, so the new tokens in the answer are kept.
 */
export const changePassword = async (password: NewPassword) => {
  const { headers } = await patch('/users/passwords', password);
  const accessToken = headers['access-token'];
  if (!accessToken) return;
  saveTokens({
    accessToken,
    refreshToken: headers['refresh-token'],
    expireAt: headers['expire-at'],
  });
};
