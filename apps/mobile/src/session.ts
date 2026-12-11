import * as SecureStore from 'expo-secure-store';

// Токеныг утасны нууцлагдсан агуулахад (iOS Keychain / Android Keystore) хадгална.
const KEY = 'uram.token';

export const loadToken = () => SecureStore.getItemAsync(KEY);
export const saveToken = (token: string) => SecureStore.setItemAsync(KEY, token);
export const clearToken = () => SecureStore.deleteItemAsync(KEY);
