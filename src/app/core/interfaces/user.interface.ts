import type { AuthProvider } from '../enums/auth-provider.enum';

export interface User {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
  isLender: boolean;
  phoneNumber: string | null;
  isOnboarded: boolean;
  authProvider: AuthProvider;
  packetaDefaultPickupPointId: string | null;
  packetaDefaultPickupPointName: string | null;
  isAdmin: boolean;
}

export interface AuthResponse {
  user: User;
}

export interface MessageResponse {
  message: string;
}
