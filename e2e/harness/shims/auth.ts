export const AuthenticationType = { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 };
const bio = () => window.__singilTest.biometry;
export const hasHardwareAsync = async () => bio().available;
export const isEnrolledAsync = hasHardwareAsync;
export const supportedAuthenticationTypesAsync = async () => bio().types;
export async function authenticateAsync({ promptMessage }: { promptMessage: string }) {
  const config = bio();
  config.prompts.push(promptMessage);
  return { success: config.available && config.nextScanResult };
}
