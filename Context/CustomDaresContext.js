import React, { createContext, useContext, useRef, useEffect, useState } from 'react';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const CustomDaresContext = createContext();

class CustomDaresManager {
  constructor() {
    this.baseDir = new Directory(Paths.document, 'DaresOnly');
    this.customPacksDir = new Directory(this.baseDir, 'customDarePacks');

    this.maxRetries = Platform.OS === 'android' ? 3 : 1;
    this.retryDelay = 300; // ms

    console.log('Storage paths:', {
      base: this.baseDir.uri,
      custom: this.customPacksDir.uri,
      platform: Platform.OS,
    });
  }

  async initialize() {
    try {
      await this.retryOperation(() => {
        if (!this.baseDir.exists) {
          console.log('Creating base directory at:', this.baseDir.uri);
          this.baseDir.create({ intermediates: true, idempotent: true });
        }
        if (!this.customPacksDir.exists) {
          console.log('Creating custom packs directory at:', this.customPacksDir.uri);
          this.customPacksDir.create({ intermediates: true, idempotent: true });
        }
      });

      console.log('Directories initialized:', {
        base: this.baseDir.exists ? 'ready' : 'missing',
        custom: this.customPacksDir.exists ? 'ready' : 'missing',
      });
    } catch (error) {
      console.error('Directory initialization error:', error);
    }
  }

  async retryOperation(operation, maxRetries = this.maxRetries) {
    let lastError;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        console.warn(`Operation failed (attempt ${attempt + 1}/${maxRetries}):`, error);
        lastError = error;

        if (attempt < maxRetries - 1) {
          await new Promise((resolve) => setTimeout(resolve, this.retryDelay));
        }
      }
    }

    throw lastError;
  }

  getCustomFile(packName) {
    const sanitizedName = packName
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/__+/g, '_');

    return new File(this.customPacksDir, `custom_${sanitizedName}.json`);
  }

  async checkCustomFileExists(packName) {
    try {
      return this.getCustomFile(packName).exists;
    } catch (error) {
      console.warn('Error checking if file exists:', error);
      return false;
    }
  }

  async createCustomFile(packName) {
    try {
      if (!this.customPacksDir.exists) {
        await this.initialize();
      }
      await this.retryOperation(() => {
        const file = this.getCustomFile(packName);
        if (!file.exists) {
          file.create({ intermediates: true });
        }
        file.write(JSON.stringify([], null, 2));
      });
      return true;
    } catch (error) {
      console.error('Error creating custom file:', error);
      return false;
    }
  }

  async addCustomDare(packName, dareText) {
    try {
      const file = this.getCustomFile(packName);
      console.log('Attempting to add dare at:', file.uri);

      const exists = file.exists;
      if (!exists) {
        console.log('Creating new custom dare file');
        const success = await this.createCustomFile(packName);
        if (!success) {
          throw new Error('Failed to create custom dare file');
        }
      }

      const fileContent = exists
        ? await this.retryOperation(() => file.text())
        : '[]';

      let dares;
      try {
        dares = JSON.parse(fileContent);
        if (!Array.isArray(dares)) {
          console.warn('File content was not an array, resetting:', fileContent);
          dares = [];
        }
      } catch (parseError) {
        console.warn('Error parsing JSON, resetting file:', parseError);
        dares = [];
      }

      dares.push({
        text: dareText,
        isCustom: true,
        createdAt: new Date().toISOString(),
        id: Date.now().toString(),
      });

      await this.retryOperation(() => {
        file.write(JSON.stringify(dares, null, 2));
      });

      console.log('Successfully saved dare to:', file.uri);
      return true;
    } catch (error) {
      console.error('Error adding custom dare:', error, error.stack);
      return false;
    }
  }

  async getCustomDares(packName) {
    try {
      const file = this.getCustomFile(packName);
      if (!file.exists) return [];

      const content = await this.retryOperation(() => file.text());

      try {
        const dares = JSON.parse(content);
        return Array.isArray(dares) ? dares : [];
      } catch (parseError) {
        console.warn('Error parsing custom dares JSON:', parseError);
        return [];
      }
    } catch (error) {
      console.error('Error getting custom dares:', error);
      return [];
    }
  }

  async getCustomDareCount(packName) {
    const dares = await this.getCustomDares(packName);
    return dares.length;
  }

  async removeCustomDare(packName, dareId) {
    try {
      const file = this.getCustomFile(packName);
      if (!file.exists) return false;

      const content = await this.retryOperation(() => file.text());

      let dares;
      try {
        dares = JSON.parse(content);
        if (!Array.isArray(dares)) {
          return false;
        }
      } catch (parseError) {
        console.warn('Error parsing JSON when removing dare:', parseError);
        return false;
      }

      const updatedDares = dares.filter((dare) => dare.id !== dareId);

      if (updatedDares.length === 0) {
        await this.retryOperation(() => file.delete());
      } else {
        await this.retryOperation(() => {
          file.write(JSON.stringify(updatedDares, null, 2));
        });
      }
      return true;
    } catch (error) {
      console.error('Error removing custom dare:', error);
      return false;
    }
  }

  async listCustomPacks() {
    try {
      if (!this.customPacksDir.exists) {
        await this.initialize();
        return [];
      }

      const entries = await this.retryOperation(() => this.customPacksDir.list());

      return entries
        .filter((entry) => entry instanceof File && entry.name.endsWith('.json'))
        .map((file) => {
          const name = file.name.replace('custom_', '').replace('.json', '');
          return name
            .split('_')
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
        });
    } catch (error) {
      console.error('Error listing custom packs:', error);
      return [];
    }
  }
}

export const CustomDaresProvider = ({ children }) => {
  const managerRef = useRef(new CustomDaresManager());
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const initializeManager = async () => {
      try {
        await managerRef.current.initialize();
      } catch (error) {
        console.error('Failed to initialize CustomDaresManager:', error);
      } finally {
        setIsInitialized(true);
      }
    };

    initializeManager();
  }, []);

  const value = {
    addCustomDare: async (packName, dareText) =>
      await managerRef.current.addCustomDare(packName, dareText),
    getCustomDares: async (packName) =>
      await managerRef.current.getCustomDares(packName),
    removeCustomDare: async (packName, dareId) =>
      await managerRef.current.removeCustomDare(packName, dareId),
    getCustomDareCount: async (packName) =>
      await managerRef.current.getCustomDareCount(packName),
    listCustomPacks: async () =>
      await managerRef.current.listCustomPacks(),
    isInitialized,
  };

  return (
    <CustomDaresContext.Provider value={value}>
      {children}
    </CustomDaresContext.Provider>
  );
};

export const useCustomDares = () => {
  const context = useContext(CustomDaresContext);
  if (context === undefined) {
    throw new Error('useCustomDares must be used within a CustomDaresProvider');
  }
  return context;
};