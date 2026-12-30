import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const CustomDaresContext = createContext();

class CustomDaresManager {
  constructor() {
    this.baseDir = new Directory(Paths.document, 'DaresOnly');
    this.customPacksDir = new Directory(this.baseDir, 'customDarePacks');

    this.maxRetries = Platform.OS === 'android' ? 3 : 1;
    this.retryDelay = 300; // ms
    this._initPromise = null;
    this._hasLoggedPaths = false;
  }

  logPathsOnce() {
    if (!__DEV__ || this._hasLoggedPaths) return;
    this._hasLoggedPaths = true;
    console.log('Storage paths:', {
      base: this.baseDir.uri,
      custom: this.customPacksDir.uri,
      platform: Platform.OS,
    });
  }

  async initialize() {
    this.logPathsOnce();

    if (this._initPromise) {
      return this._initPromise;
    }

    this._initPromise = (async () => {
      try {
        await this.retryOperation(() => {
          if (!this.baseDir.exists) {
            if (__DEV__) {
              console.log('Creating base directory at:', this.baseDir.uri);
            }
            this.baseDir.create({ intermediates: true, idempotent: true });
          }
          if (!this.customPacksDir.exists) {
            if (__DEV__) {
              console.log('Creating custom packs directory at:', this.customPacksDir.uri);
            }
            this.customPacksDir.create({ intermediates: true, idempotent: true });
          }
        });

        if (__DEV__) {
          console.log('Directories initialized:', {
            base: this.baseDir.exists ? 'ready' : 'missing',
            custom: this.customPacksDir.exists ? 'ready' : 'missing',
          });
        }
      } catch (error) {
        this._initPromise = null;
        console.error('Directory initialization error:', error);
      }
    })();

    return this._initPromise;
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

  sanitizePackKey(packName) {
    return String(packName || 'general')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/__+/g, '_');
  }

  getCustomFile(packName) {
    const sanitizedName = this.sanitizePackKey(packName);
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
      if (__DEV__) {
        console.log('Attempting to add dare at:', file.uri);
      }

      const exists = file.exists;
      if (!exists) {
        if (__DEV__) {
          console.log('Creating new custom dare file');
        }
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
        packKey: this.sanitizePackKey(packName),
        createdAt: new Date().toISOString(),
        id: Date.now().toString(),
      });

      await this.retryOperation(() => {
        file.write(JSON.stringify(dares, null, 2));
      });

      if (__DEV__) {
        console.log('Successfully saved dare to:', file.uri);
      }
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

  async getAllCustomDaresByPack() {
    try {
      if (!this.customPacksDir.exists) {
        await this.initialize();
        return {};
      }

      const entries = await this.retryOperation(() => this.customPacksDir.list());
      const jsonFiles = entries.filter(
        (entry) => entry instanceof File && entry.name.endsWith('.json')
      );

      const grouped = {};
      for (const file of jsonFiles) {
        const packKey = file.name.replace(/^custom_/, '').replace(/\.json$/, '');
        const packLabel = packKey
          .split('_')
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');

        const content = await this.retryOperation(() => file.text());
        let dares = [];
        try {
          const parsed = JSON.parse(content);
          dares = Array.isArray(parsed) ? parsed : [];
        } catch {
          dares = [];
        }

        grouped[packKey] = {
          packKey,
          packName: packLabel,
          count: dares.length,
          dares,
        };
      }

      return grouped;
    } catch (error) {
      console.error('Error grouping custom dares by pack:', error);
      return {};
    }
  }

  async exportCustomDaresForReview(database, userOrUid, packName = null, usernameOverride = null) {
    const uid = typeof userOrUid === 'string' ? userOrUid : userOrUid?.uid;
    const userObj = typeof userOrUid === 'object' && userOrUid !== null ? userOrUid : null;
    if (!database || !uid) return { submitted: 0, skippedDuplicates: 0 };

    const submittedByUsername =
      usernameOverride ||
      userObj?.username ||
      userObj?.displayName ||
      (userObj?.email ? userObj.email.split('@')[0] : null) ||
      uid.slice(0, 8);

    const { ref, push, set, get } = await import('firebase/database');
    const grouped = await this.getAllCustomDaresByPack();
    const targetKey = packName ? this.sanitizePackKey(packName) : null;

    let submitted = 0;
    let skippedDuplicates = 0;

    for (const [packKey, bucket] of Object.entries(grouped)) {
      if (targetKey && packKey !== targetKey) continue;

      const existingTexts = new Set();
      try {
        const snap = await get(ref(database, `customDareSubmissions/${packKey}`));
        if (snap.exists()) {
          Object.values(snap.val() || {}).forEach((entry) => {
            if (entry?.submittedBy === uid && typeof entry?.text === 'string') {
              existingTexts.add(entry.text.trim().toLowerCase());
            }
          });
        }
      } catch {
        // Ignore read errors if client isn't allowed to read the queue
      }

      for (const dare of bucket.dares) {
        const rawText = typeof dare === 'string' ? dare : dare?.text;
        const text = String(rawText || '').trim().slice(0, 280);
        if (!text) continue;

        if (existingTexts.has(text.toLowerCase())) {
          skippedDuplicates += 1;
          continue;
        }

        const entryRef = push(ref(database, `customDareSubmissions/${packKey}`));
        await set(entryRef, {
          packKey,
          packName: bucket.packName,
          text,
          createdAt: dare?.createdAt || new Date().toISOString(),
          submittedAt: new Date().toISOString(),
          submittedBy: uid,
          submittedByUsername: String(submittedByUsername).replace(/^@+/, ''),
          platform: Platform.OS,
          status: 'pending',
        });
        existingTexts.add(text.toLowerCase());
        submitted += 1;
      }
    }

    return { submitted, skippedDuplicates };
  }
}

const customDaresManager = new CustomDaresManager();

export const CustomDaresProvider = ({ children }) => {
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        await customDaresManager.initialize();
      } catch (error) {
        console.error('Failed to initialize CustomDaresManager:', error);
      } finally {
        if (active) {
          setIsInitialized(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const addCustomDare = useCallback(
    (packName, dareText) => customDaresManager.addCustomDare(packName, dareText),
    []
  );
  const getCustomDares = useCallback(
    (packName) => customDaresManager.getCustomDares(packName),
    []
  );
  const removeCustomDare = useCallback(
    (packName, dareId) => customDaresManager.removeCustomDare(packName, dareId),
    []
  );
  const getCustomDareCount = useCallback(
    (packName) => customDaresManager.getCustomDareCount(packName),
    []
  );
  const listCustomPacks = useCallback(
    () => customDaresManager.listCustomPacks(),
    []
  );
  const getAllCustomDaresByPack = useCallback(
    () => customDaresManager.getAllCustomDaresByPack(),
    []
  );
  const exportCustomDaresForReview = useCallback(
    (database, userOrUid, packName = null, usernameOverride = null) =>
      customDaresManager.exportCustomDaresForReview(database, userOrUid, packName, usernameOverride),
    []
  );

  const value = useMemo(
    () => ({
      addCustomDare,
      getCustomDares,
      removeCustomDare,
      getCustomDareCount,
      listCustomPacks,
      getAllCustomDaresByPack,
      exportCustomDaresForReview,
      isInitialized,
    }),
    [
      addCustomDare,
      getCustomDares,
      removeCustomDare,
      getCustomDareCount,
      listCustomPacks,
      getAllCustomDaresByPack,
      exportCustomDaresForReview,
      isInitialized,
    ]
  );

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
