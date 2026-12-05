import Share from 'react-native-share';

export async function shareFiles(uris: string[]): Promise<void> {
  if (uris.length === 0) return;
  await Share.open({ urls: uris, failOnCancel: false });
}
