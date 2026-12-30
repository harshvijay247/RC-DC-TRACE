// WhatsApp group name -> name used on the page. Other chats are ignored.
export function groupFor(subject = '') {
  const s = subject.toLowerCase();
  if (!/rc[\s_-]*dc/.test(s)) return null;
  const zone = s.includes('zone');
  if (s.includes('chandra')) return zone ? 'Chandrapur zone group' : 'Chandrapur field activity';
  if (s.includes('bhandara')) return 'Bhandara field activity';
  if (s.includes('gondia')) return zone ? 'Gondia zone group' : 'Gondia field activity';
  if (/wardha|warda/.test(s)) return 'Wardha field activity';
  if (s.includes('rural')) return 'Nagpur Rural field activity';
  if (s.includes('urban')) return 'Nagpur Urban field activity';
  if (s.includes('nagpur') && zone) return 'Nagpur zone group';
  return null;
}
