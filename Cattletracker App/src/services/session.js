import AsyncStorage from "@react-native-async-storage/async-storage";

const SESSION_KEY = "csts.session.user";
const ONBOARDING_KEY = "csts.onboarding.completed";

export async function saveSession(user) {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export async function getSession() {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const user = JSON.parse(raw);
    if (user && user.avatar_uri && !user.avatarUri) {
      user.avatarUri = user.avatar_uri;
    }
    return user;
  } catch {
    return null;
  }
}

export async function clearSession() {
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function setOnboardingComplete() {
  await AsyncStorage.setItem(ONBOARDING_KEY, "true");
}

export async function isOnboardingComplete() {
  const value = await AsyncStorage.getItem(ONBOARDING_KEY);
  return value === "true";
}

export { SESSION_KEY, ONBOARDING_KEY };

