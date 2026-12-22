import { beforeEach, describe, expect, it, vi } from 'vitest';
import { patch } from '@/assets/utils/api';
import { changePassword } from './change-password';
import { saveTokens } from './auth-storage';

vi.mock('@/assets/utils/api', () => ({ patch: vi.fn() }));
vi.mock('./auth-storage', () => ({ saveTokens: vi.fn() }));

const password = {
  old_password: 'Before123!',
  password: 'After1234!',
  password_confirmation: 'After1234!',
};

describe('changing the password', () => {
  beforeEach(() => vi.clearAllMocks());

  it('goes to the one address the backend has, and keeps the new sign-in', async () => {
    vi.mocked(patch).mockResolvedValue({
      headers: {
        'access-token': 'new-access',
        'refresh-token': 'new-refresh',
        'expire-at': '1766400000',
      },
    } as never);

    await changePassword(password);
    expect(patch).toHaveBeenCalledWith('/users/passwords', password);
    expect(saveTokens).toHaveBeenCalledWith({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      expireAt: '1766400000',
    });
  });

  it('keeps the tokens it has when the answer brings none, or is a refusal', async () => {
    vi.mocked(patch).mockResolvedValue({ headers: {} } as never);
    await changePassword(password);
    vi.mocked(patch).mockRejectedValue(new Error('wrong password'));
    await expect(changePassword(password)).rejects.toThrow('wrong password');
    expect(saveTokens).not.toHaveBeenCalled();
  });
});
