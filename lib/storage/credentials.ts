// Local storage management for merchant credentials

import { MerchantCredentials } from '@/types';

const CREDENTIALS_KEY = 'invoice_merchant_credentials';
const ENCRYPTION_KEY = 'invoice_system_v3'; // In production, use a more secure approach

// Simple XOR encryption (for basic obfuscation - not cryptographically secure)
// In production, consider using Web Crypto API for stronger encryption
function simpleEncrypt(text: string, key: string): string {
  let result = '';
  for (let i = 0; i < text.length; i++) {
    result += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  }
  return btoa(result); // Base64 encode
}

function simpleDecrypt(encrypted: string, key: string): string {
  try {
    const decoded = atob(encrypted); // Base64 decode
    let result = '';
    for (let i = 0; i < decoded.length; i++) {
      result += String.fromCharCode(decoded.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return result;
  } catch (error) {
    console.error('Decryption failed:', error);
    return '';
  }
}

export function saveCredentials(credentials: MerchantCredentials): void {
  try {
    const json = JSON.stringify(credentials);
    const encrypted = simpleEncrypt(json, ENCRYPTION_KEY);
    localStorage.setItem(CREDENTIALS_KEY, encrypted);
  } catch (error) {
    console.error('Failed to save credentials:', error);
    throw new Error('Failed to save credentials');
  }
}

export function loadCredentials(): MerchantCredentials | null {
  try {
    const encrypted = localStorage.getItem(CREDENTIALS_KEY);
    if (!encrypted) return null;

    const decrypted = simpleDecrypt(encrypted, ENCRYPTION_KEY);
    if (!decrypted) return null;

    return JSON.parse(decrypted);
  } catch (error) {
    console.error('Failed to load credentials:', error);
    return null;
  }
}

export function clearCredentials(): void {
  localStorage.removeItem(CREDENTIALS_KEY);
}

export function hasCredentials(): boolean {
  return !!localStorage.getItem(CREDENTIALS_KEY);
}

// Validate Ethereum address format
export function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

// Validate private key format (with or without 0x prefix)
export function isValidPrivateKey(key: string): boolean {
  const cleanKey = key.startsWith('0x') ? key.slice(2) : key;
  return /^[a-fA-F0-9]{64}$/.test(cleanKey);
}
