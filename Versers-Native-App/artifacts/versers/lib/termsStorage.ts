import AsyncStorage from "@react-native-async-storage/async-storage";
import { TERMS_VERSION } from "./termsText";

export const TERMS_ACCEPTED_KEY = "@versers_terms_accepted";
export const TERMS_ACCEPTED_VERSION_KEY = "@versers_terms_version";

export async function hasAcceptedTerms(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(TERMS_ACCEPTED_KEY);
    return val === "true";
  } catch {
    return false;
  }
}

export async function markTermsAccepted(): Promise<void> {
  await AsyncStorage.multiSet([
    [TERMS_ACCEPTED_KEY, "true"],
    [TERMS_ACCEPTED_VERSION_KEY, TERMS_VERSION],
    ["@versers_terms_accepted_at", new Date().toISOString()],
  ]);
}

export async function revokeTermsAcceptance(): Promise<void> {
  await AsyncStorage.multiRemove([
    TERMS_ACCEPTED_KEY,
    TERMS_ACCEPTED_VERSION_KEY,
    "@versers_terms_accepted_at",
  ]);
}
