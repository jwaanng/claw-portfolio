// Every project on the projects map (src/pages/Projects.jsx) and in its scrapbook popup.
// Each project:
//   title, line (the blurb in the hover bubble), kind ('technical' | 'design' | 'case' | 'play', tints the tile)
//   icon: the drawing standing on its map tile (leave out for a stand-in critter)
//   photo: '/assets/projects/your-photo.jpg'  (or doodle + bg for a placeholder; cropped to a square)
//   widget: 'sun' = a live design piece (see WIDGETS in src/components/DesignShowcase.jsx). Hovering shows it playing in
//     the bubble, clicking opens it big over a blurred page with just `blurb` under it (no scrapbook popup)
//   where: the hackathon / class / job it came from, win: a prize (optional), tagline: under the big photo
//   why / what / fun: the three short paragraphs in the spread
//   tech: tool stickers in the spread
//   critter: which stand-in creature (1-8) a project without an icon uses
//   greet: what its creature says (top line of its bubble) when the red cat walks up, not on hover or tap
//   soon: true = not ready yet (shows as ??? / coming soon!, no popup)
//   link: { href, label }  (leave out and the spread says "write-up coming soon")
export const A = '/assets/about_me_assets/';
export const P = '/assets/projects/';

export const KIND_LABEL = { technical: 'technical', design: 'design', case: 'case study', play: 'play' };

export const PROJECTS = [
  { title: 'nailong battle', line: 'pvp game using your phone as a sword!', kind: 'technical', photo: P + 'nailong-battle.jpg', icon: P + 'icon-nailong.png',
    greet: '我是奶龙', where: 'cal hacks 13.0', tagline: 'settle it with nailong!',
    why: 'we love nailong + some of our best memories are swinging wii remotes around. now everyone has a motion controller in their pocket: their phone! beefing with your friend is more accessible than ever now...',
    what: 'scan a qr code and calibrate your phone to be used as a sword. its gyroscope and accelerometer stream every swing over websockets to a node.js game server running at 60 fps, and three.js draws the whole fight.',
    fun: 'swing harder for more knockback, use combos from the 4 characters we designed, and feel every hit with haptics. (it saved our team from a few real fights.) p.s. we did all the voiceovers ourselves!',
    tech: ['Cloudflare', 'Node.js', 'WebSockets', 'Three.js', 'React Native', 'TypeScript'],
    link: { href: 'https://devpost.com/software/saber-fight', label: 'see it on devpost' } },
  { title: 'iron;heart', line: 'a service robot for emergencies.', kind: 'technical', photo: P + 'ironheart.jpg', icon: P + 'icon-ironheart.png',
    greet: 'beep. i will find help', where: 'toronto', tagline: 'to my fellow man a heart of love; to myself a heart of steel.',
    why: 'when someone falls and can’t get up, they need help asap.',
    what: 'iron;heart is a robot that follows you around and is synced to your \'heart\', a wearable chest piece. the \'heart\' can notice changes in your health (g-force, heart rate, breathing) and pings iron;heart over bluetooth to take action. iron;heart can contact emergency services, find the nearest person with yolov8 and leads them back to help, or even take action like stabbing an epipen.',
    fun: 'my first ever time working with hardware :)',
    tech: ['Arduino', 'Python', 'Flask', 'OpenCV', 'YOLOv8', 'React'],
    link: { href: 'https://devpost.com/software/ironheart-f3saed', label: 'see it on devpost' } },
  { title: 'wyd.', line: 'a journal that calls you every night to ask about your day.', kind: 'technical', photo: P + 'wyd.png', greet: 'wyd?', icon: P + 'icon-wyd.png',
    where: 'hack the valley', tagline: 'the end of empty pages.',
    why: 'we all want to journal and remember our days, but the habit never sticks. and sometimes you just want someone to “dear diary” to.',
    what: 'an app that calls you at the end of the day so you can journal out loud guided by prompts adhereing to your goals. elevenlabs handles the call, gemini turns it into a weekly summary, and a fastapi + postgres backend keeps every entry.',
    fun: 'every week you get a “life: wrapped” of your days! also, getting audio from react native to elevenlabs right at the end of the hackathon almost ended us LOL',
    tech: ['React Native', 'FastAPI', 'ElevenLabs', 'Gemini', 'NeonDB', 'SQLAlchemy'],
    link: { href: 'https://devpost.com/software/wyd-s6it58', label: 'see it on devpost' } },
  { title: 'buybye', line: 'try clothes on with ai before you buy them.', kind: 'technical', photo: P + 'buybye.jpg', icon: P + 'icon-buybye.png',
    greet: 'save money live better', where: 'hack the valley', win: 'won mlh’s track!', tagline: 'fast fashion’s worst nightmare.',
    why: 'confession: i have a (small) online shopping addiction, so my team built me an intervention to save my wallet and the planet.',
    what: 'paste a link to any piece of clothing and snap a selfie. puppeteer and cheerio scrape the item, and a stable diffusion model uses inpainting to show you wearing it.',
    fun: 'we planned live ar try-on, then learned 3d clothing models are a whole weekend on their own.',
    tech: ['Next.js', 'React', 'Puppeteer', 'Cheerio', 'MediaPipe', 'Stable Diffusion'],
    link: { href: 'https://devpost.com/software/buybye', label: 'see it on devpost' } },
  // projects still to come: they show as "???" on the map and their creature just chats when visited
  { title: 'weather', line: 'a weather card where the sun is really where the sun is.', kind: 'design', widget: 'sun',
    blurb: 'a redesign of the weather app widget to track daylight',
    critter: 6, greet: 'is it still sunny out?',
    tech: ['Figma', 'HTML', 'SVG', 'Canvas', 'JavaScript'] },
  { soon: true, kind: 'play', critter: 7, doodle: 'star.png', bg: '#D6E6F0' },
  { soon: true, kind: 'case', critter: 8, doodle: 'price-tag.png', bg: '#F3E6D3' },
  { soon: true, kind: 'design', critter: 1, doodle: 'apple-roll.png', bg: '#DDE8C6' },
  { soon: true, kind: 'play', critter: 2, doodle: 'cactus.png', bg: '#F8D3CC' },
  // design pieces go after the map's projects, so the map's tile spots (CELLS in Projects.jsx) don't shift
  { title: 'post studio', line: 'cut a perforated postage stamp out of any photo.', kind: 'design', widget: 'stamp',
    blurb: 'a stamp punch: cut a postage stamp out of any photo, then copy it anywhere',
    tech: ['Figma', 'HTML', 'Canvas', 'SVG', 'JavaScript'] },
];

// a little tilt per project, for the photo in the popup
export const TILT = [-3, 2.5, -1.5, 3, -2, 1.5, -2.5, 2, -1, 2.8];

// what a "???" project's creature says when you visit it (a new line each time you poke it)
export const SOON_LINES = [
  "i'm still working on this!", "shh... it's a secret (for now)", 'still cooking, come back soon!',
  "jessie's on it, i promise", 'no peeking yet :)', 'this one needs a few more naps', "it's in the oven!",
];
// the projects with a story, for the scrapbook popup's ‹ › flipping (design pieces open on their own instead)
export const READY = PROJECTS.map((p, k) => (p.soon || p.widget ? -1 : k)).filter((k) => k >= 0);
