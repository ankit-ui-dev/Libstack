import AsyncStorage from '@react-native-async-storage/async-storage';

export const StorageKey = {
  ACTIVE_SESSION: 'libstack_mobile_active_session',
  USER_PROFILE: 'libstack_mobile_user_profile',
  ACTIVE_LIBRARY_ID: 'libstack_mobile_active_library_id'
};

export const storage = {
  async getItem<T>(key: string): Promise<T | null> {
    try {
      const value = await AsyncStorage.getItem(key);
      return value ? JSON.parse(value) : null;
    } catch (e) {
      console.warn(`Error reading AsyncStorage key "${key}":`, e);
      return null;
    }
  },

  async setItem<T>(key: string, value: T): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn(`Error writing AsyncStorage key "${key}":`, e);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch (e) {
      console.warn(`Error removing AsyncStorage key "${key}":`, e);
    }
  },

  async clearAll(): Promise<void> {
    try {
      await AsyncStorage.clear();
    } catch (e) {
      console.warn('Error clearing AsyncStorage:', e);
    }
  }
};
