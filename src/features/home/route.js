// A link can open a screen: the reminders use #ten, #coach...
import { openShared } from '../share/share.js';
import { goHome, startActivity } from '../../ui/navigation.js';

export function openLink() {
  const link = location.hash.slice(1);
  if (link === 'shared') return openShared();
  if (
    /^(today|ten|new|weak|listen|check|write|lab|test|ielts|fresh|coach|exam|practise|words|progress|session|full|sounds|mistakes|feedback|better|plan|story|learn|numbers|hear|desk|listening|speaking|writing|weekly|talk-[a-z0-9]+)$/.test(
      link,
    )
  ) {
    startActivity(link);
  } else if (link.startsWith('topic-')) startActivity('topic', link.slice(6));
  else goHome();
}
