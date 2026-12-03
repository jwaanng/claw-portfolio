// Every page on the site. The first four are capsules in the machine and links in the menu.
// "full" pages fill the screen: no menu bar, label top right, small back link top left.
// "soon" pages just show "coming soon..." for now.
// "making" is hidden: the coin slot on the machine's front opens it.
// path = the page's own address (jessiewang.me/about ...).
export const SECTIONS = [
  { id: 'about', path: '/about', label: 'me', cap: 'yellow', acc: '#C8473A', title: "hi! i'm jessie", full: true },
  { id: 'projects', path: '/projects', label: 'projects', cap: 'green', acc: '#5C8F3E', title: 'things i made', full: true },
  { id: 'guestbook', path: '/guestbook', label: 'guest_book', cap: 'blue', acc: '#C8473A', title: 'guest_book', full: true },
  { id: 'letters', path: '/letters', label: 'send_letter', cap: 'red', acc: '#C8473A', title: 'write me a letter', soon: true },
  { id: 'making', path: '/making', label: 'how i made this', cap: 'coin', acc: '#C8473A', title: 'how i made this site', hidden: true, soon: true },
];
export const VISIBLE = SECTIONS.filter((s) => !s.hidden);
export const MAKE = SECTIONS.findIndex((s) => s.id === 'making');
// which page an address belongs to (-1 = the claw machine)
// (the old /projects/map prototype address now just opens projects)
export const pathIndex = (path) => {
  const p = path.replace(/\/+$/, '') || '/';
  return SECTIONS.findIndex((s) => s.path === (p === '/projects/map' ? '/projects' : p));
};
