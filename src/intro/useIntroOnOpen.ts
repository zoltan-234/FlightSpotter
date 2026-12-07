import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Az indító videó minden megnyitáskor fut: induláskor, és ha az app a háttérből jön vissza. */
export function useIntroOnOpen() {
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    let wasBackground = false;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') wasBackground = true;
      else if (s === 'active' && wasBackground) {
        wasBackground = false;
        setIntro(true);
      }
    });
    return () => sub.remove();
  }, []);
  const done = useCallback(() => setIntro(false), []);
  return { intro, done };
}
