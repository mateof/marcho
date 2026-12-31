import type { Messages } from '../i18n/messages';
import type { UseMeaning } from '../shell/neighbourhood';
import type { IconName } from './dom';

export const MEANINGS: Record<UseMeaning, { icon: IconName; label: keyof Messages }> = {
  shout: { icon: 'shout', label: 'shout' },
  greet: { icon: 'use', label: 'greet' },
  playIt: { icon: 'note', label: 'playIt' },
  throw: { icon: 'throw', label: 'throwIt' },
  gesture: { icon: 'stars', label: 'use' },
};
