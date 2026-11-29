// Every page on the site. The first four are capsules in the machine and links in the menu.
// "full" pages fill the screen: no menu bar, label top right, small back link top left.
// "soon" pages just show "coming soon..." for now.
// "making" is hidden: the coin slot on the machine's front opens it.
export const SECTIONS = [
  { id: 'about', label: 'me', cap: 'yellow', acc: '#C8473A', title: "hi! i'm jessie", full: true },
  { id: 'projects', label: 'projects', cap: 'green', acc: '#5C8F3E', title: 'things i made', soon: true },
  { id: 'guestbook', label: 'guest_book', cap: 'blue', acc: '#C8473A', title: 'guest_book', full: true },
  { id: 'letters', label: 'send_letter', cap: 'red', acc: '#C8473A', title: 'write me a letter', soon: true },
  { id: 'making', label: 'how i made this', cap: 'coin', acc: '#C8473A', title: 'how i made this site', hidden: true, soon: true },
];
export const VISIBLE = SECTIONS.filter((s) => !s.hidden);
export const MAKE = SECTIONS.findIndex((s) => s.id === 'making');
