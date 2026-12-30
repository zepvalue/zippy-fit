import { Share } from 'react-native';

export function shareInvite(code: string | null) {
  Share.share({ message: `Train with me on ZippyFit! Join my duo with the code ${code}.` }).catch((e) =>
    console.warn('Share failed', e),
  );
}
