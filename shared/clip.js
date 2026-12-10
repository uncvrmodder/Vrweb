// The clips players can dub. Everything server and clients must agree on
// lives here: the video, its length, and the "parts" — the stretches of the
// clip where one player gets to talk. Outside your part you're taped up.
//
// When you press Play (and while you record) the clip plays with its original
// sound so you can talk along with it. At the premiere it plays muted, with
// everyone's takes instead.

export const CLIPS = {
  bloopers: {
    id: 'bloopers',
    title: 'Bloopers Countdown',
    video: '/clips/bloopers.mp4',
    poster: '/clips/bloopers.jpg',
    aspect: 576 / 1024, // width / height (portrait)
    duration: 68.0, // seconds
    voices: 2, // every scene is two people talking: two roles per part
    volume: '/clips/bloopers.volume.json', // loudness of the original audio, for the meter under the video
    bg: '/clips/bloopers.bg.m4a', // the background music with the voices taken out
    // Captions were auto-transcribed and tidied by hand: who says what (v: 1 or 2)
    // is a best guess. Edit freely; times are in seconds of the whole clip.
    parts: [
      { id: 'p7', name: '#7 I’ll Take It', start: 0.0, end: 7.4, color: '#ff9f43', lines: [
        { v: 1, start: 0.0, end: 3.0, text: 'I will skewer you with my d***, yeah?' },
        { v: 2, start: 3.3, end: 3.8, text: 'Oh, yeah.' },
        { v: 1, start: 3.9, end: 4.7, text: 'I’ll take it.' },
        { v: 2, start: 5.0, end: 6.2, text: 'What else do you want?' },
        { v: 1, start: 6.8, end: 7.4, text: '(laughs)' },
      ] },
      { id: 'p6', name: '#6 The Magazine', start: 7.4, end: 19.0, color: '#ff5d73', lines: [
        { v: 1, start: 7.6, end: 12.9, text: 'You would try to even think about just dropping straight… and I can’t.' },
        { v: 2, start: 13.5, end: 16.6, text: '(cracks up laughing)' },
        { v: 1, start: 16.9, end: 18.6, text: 'I’m going to stay in this zone now.' },
      ] },
      { id: 'p5', name: '#5 Belching', start: 19.0, end: 30.6, color: '#7ee081', lines: [
        { v: 1, start: 19.1, end: 20.6, text: 'Oh… (laughs)' },
        { v: 2, start: 20.7, end: 21.4, text: 'Hold on one second.' },
        { v: 1, start: 21.9, end: 22.6, text: 'I’m going to wait here.' },
        { v: 2, start: 23.0, end: 23.6, text: 'Wait a second.' },
        { v: 1, start: 24.0, end: 25.5, text: 'I got caught up. I’m caught up.' },
        { v: 2, start: 25.6, end: 25.9, text: 'Hold up.' },
        { v: 1, start: 26.5, end: 27.5, text: '(belches) …about to break.' },
      ] },
      { id: 'p4', name: '#4 No Papi', start: 30.6, end: 36.0, color: '#4dd2ff', lines: [
        { v: 1, start: 30.6, end: 32.8, text: 'No Papi, no Papi, no Papi, no!' },
        { v: 2, start: 33.3, end: 34.5, text: 'He’s talking about “no Papi.”' },
      ] },
      { id: 'p3', name: '#3 Mark with a K', start: 36.0, end: 46.5, color: '#c18cff', lines: [
        { v: 1, start: 36.0, end: 37.8, text: 'That’s what I’m going to do.' },
        { v: 2, start: 40.4, end: 41.7, text: 'Mark… with a K.' },
      ] },
      { id: 'p2', name: '#2 Aaaalright', start: 46.5, end: 54.6, color: '#ffd23f', lines: [
        { v: 1, start: 46.5, end: 49.4, text: 'Destination wedding in Acapulco, June 27th.' },
        { v: 2, start: 50.6, end: 51.5, text: 'Aaaalright.' },
      ] },
      { id: 'p1', name: '#1 Toilet Incident', start: 54.6, end: 68.0, color: '#5ef0d0', lines: [
        { v: 1, start: 57.8, end: 59.5, text: 'F***in’…' },
        { v: 2, start: 60.1, end: 61.5, text: 'F***in’…' },
        { v: 1, start: 65.9, end: 68.0, text: 'F***in’… (loses it)' },
      ] },
    ],
  },

  minecon: {
    id: 'minecon',
    title: 'Favourite Block Q&A',
    video: '/clips/minecon.mp4',
    poster: '/clips/minecon.jpg',
    aspect: 576 / 1022,
    duration: 50.2,
    voices: 2,
    voiceNames: ['Fan', 'Speaker'],
    volume: '/clips/minecon.volume.json',
    bg: '/clips/minecon.bg.m4a', // the background music with the voices taken out
    parts: [
      { id: 'm1', name: 'Favourite Block', start: 0, end: 17.2, color: '#7ee081', lines: [
        { v: 1, start: 1.56, end: 4.92, text: 'What is your favourite block in Minecraft?' },
        { v: 2, start: 6.02, end: 12.86, text: 'Favourite block. I’ve got to say, I like the slime blocks because you can bounce around and do interesting stuff with that.' },
        { v: 2, start: 13.38, end: 16.76, text: 'But a diamond block, I guess. Of course.' },
      ] },
      { id: 'm2', name: 'Take It Away', start: 17.2, end: 31.5, color: '#4dd2ff', lines: [
        { v: 1, start: 17.38, end: 26.02, text: 'I’ve got one more question. If you had the power to, what block would you take away from Minecraft?' },
        { v: 2, start: 26.5, end: 28.74, text: 'Take away… that’s a really good question.' },
      ] },
      { id: 'm3', name: 'Soul Sand', start: 31.5, end: 50.2, color: '#ff9f43', lines: [
        { v: 2, start: 32.22, end: 33.64, text: 'Soul sand I find pretty annoying.' },
        { v: 2, start: 34.12, end: 38.96, text: 'The Nether is really… I always die in the Nether multiple times, I’m sure you know.' },
        { v: 2, start: 39.48, end: 40.96, text: 'But soul sand just makes it so much worse.' },
        { v: 2, start: 41.08, end: 44.58, text: 'Say you’re running away from a ghast, you get stuck on soul sand, it’s not going to end well.' },
        { v: 2, start: 44.92, end: 46.68, text: 'So maybe soul sand. I’m not too sure.' },
        { v: 1, start: 47.8, end: 48.3, text: 'Thank you.' },
        { v: 2, start: 48.68, end: 49.3, text: 'No worries.' },
      ] },
    ],
  },

  fightpromo: {
    id: 'fightpromo',
    title: 'Fight Night Promo',
    video: '/clips/fightpromo.mp4',
    poster: '/clips/fightpromo.jpg',
    aspect: 576 / 634,
    duration: 100.5,
    voices: 2,
    voiceNames: ['Trash Talker', 'Preacher'],
    volume: '/clips/fightpromo.volume.json',
    bg: '/clips/fightpromo.bg.m4a', // the background music with the voices taken out
    parts: [
      { id: 'f1', name: 'This Old Man', start: 0, end: 16.9, color: '#ff5d73', lines: [
        { v: 1, start: 0, end: 3.12, text: 'As far as I’m concerned, this Saturday night…' },
        { v: 1, start: 3.42, end: 4.7, text: '…there’s not even going to be a fight.' },
        { v: 1, start: 5.32, end: 7.06, text: 'I’m going to mercy kill this old man.' },
        { v: 2, start: 7.8, end: 11.42, text: 'Derek is a very rude person, but soon he will learn manners.' },
        { v: 2, start: 12.8, end: 16.62, text: 'I will torture his body so that his soul learns to be humble.' },
      ] },
      { id: 'f2', name: 'God’s Instrument', start: 16.9, end: 39.5, color: '#ffd23f', lines: [
        { v: 1, start: 17.2, end: 21.8, text: 'I’m going to dance around him while he’s trying to hit me with his cane, old man.' },
        { v: 2, start: 23.06, end: 24.64, text: 'God chose me for this fight.' },
        { v: 2, start: 25.48, end: 30.18, text: 'God is the teacher. Derek is the student, and I am God’s instrument.' },
        { v: 2, start: 31.94, end: 35.84, text: 'When I squeeze your lungs, Derek, and you beg me for life…' },
        { v: 2, start: 36.66, end: 39.0, text: '…then your heart will open up to the Lord.' },
      ] },
      { id: 'f3', name: 'Round One', start: 39.5, end: 67.5, color: '#c18cff', lines: [
        { v: 1, start: 39.9, end: 42.1, text: 'I’m going to knock him out round one, b****.' },
        { v: 1, start: 43.06, end: 45.56, text: 'Wait. What did he say there?' },
        { v: 1, start: 46.44, end: 47.6, text: 'Look, God chose him?' },
        { v: 1, start: 49.18, end: 51.6, text: 'That doesn’t even make sense, really.' },
        { v: 2, start: 52.62, end: 66.1, text: 'When you are paralyzed from the neck down, then your family will gather around your hospital bed to see the new day.' },
      ] },
      { id: 'f4', name: 'Is This Crazy?', start: 67.5, end: 86.0, color: '#5ef0d0', lines: [
        { v: 1, start: 68.96, end: 75.68, text: 'Okay, he know we just talking here, right? I mean, we just getting people interested in the fight.' },
        { v: 1, start: 76.0, end: 78.06, text: 'Because I’m sorry, is this ***** crazy?' },
        { v: 2, start: 79.44, end: 83.36, text: 'God’s lessons are so beautiful.' },
      ] },
      { id: 'f5', name: 'Not Fair', start: 86.0, end: 100.5, color: '#ff7ad9', lines: [
        { v: 2, start: 87.66, end: 89.16, text: 'God’s lessons are beautiful.' },
        { v: 1, start: 89.56, end: 91.16, text: 'I was like, who put this fight together?' },
        { v: 1, start: 92.06, end: 98.68, text: 'If y’all got an actual crazy person for me to fight, well, that’s not fair to me.' },
        { v: 1, start: 99.22, end: 99.84, text: 'Or him.' },
      ] },
    ],
  },

  morerecords: {
    id: 'morerecords',
    title: 'More Records',
    video: '/clips/morerecords.mp4',
    poster: '/clips/morerecords.jpg',
    aspect: 576 / 1024,
    duration: 24.4,
    voices: 2,
    voiceNames: ['Guest', 'Coach'],
    volume: '/clips/morerecords.volume.json',
    bg: '/clips/morerecords.bg.m4a', // the background music with the voices taken out
    parts: [
      { id: 'r1', name: 'More Successful', start: 0, end: 8.95, color: '#4dd2ff', lines: [
        { v: 1, start: 0, end: 0.78, text: 'What do you want from me?' },
        { v: 1, start: 2.12, end: 3.8, text: 'How much more successful do you want me to be?' },
        { v: 2, start: 4.36, end: 4.98, text: 'More successful.' },
        { v: 1, start: 5.58, end: 7.3, text: 'How many records can my records break?' },
        { v: 2, start: 8.0, end: 8.88, text: 'More records.' },
      ] },
      { id: 'r2', name: 'Same Beast', start: 8.95, end: 24.4, color: '#ffd23f', lines: [
        { v: 1, start: 9.5, end: 10.82, text: 'But I’m the best.' },
        { v: 2, start: 11.44, end: 14.74, text: 'But are you a different animal and the same beast?' },
        { v: 1, start: 16.4, end: 18.24, text: 'What the f*** does that mean?!' },
        { v: 2, start: 20.32, end: 20.96, text: 'You’re welcome.' },
        { v: 1, start: 22.56, end: 24.12, text: 'What the f*** is he talking about?' },
      ] },
    ],
  },
  pringles: {
    id: 'pringles',
    title: 'Pringles Commercial',
    video: '/clips/pringles.mp4',
    poster: '/clips/pringles.jpg',
    aspect: 1036 / 576, // landscape
    duration: 37.0,
    voices: 2,
    voiceNames: ['Grandpa', 'The Kids'],
    volume: '/clips/pringles.volume.json',
    bg: '/clips/pringles.bg.m4a', // the background music with the voices taken out
    parts: [
      { id: 'q1', name: 'Stack Flavors', start: 0, end: 13.2, color: '#ff5d73', lines: [
        { v: 1, start: 0, end: 2.02, text: 'Stack Pringles flavors. Make new ones.' },
        { v: 2, start: 2.18, end: 3.68, text: 'How much do you think Pringles paid these people?' },
        { v: 1, start: 4.12, end: 4.74, text: 'Hardly anything.' },
        { v: 2, start: 5.06, end: 7.66, text: 'Hey, you guys wanna stack different Pringles flavors to create new flavor combos?' },
        { v: 1, start: 7.84, end: 8.68, text: 'Here, I’ll go first.' },
        { v: 1, start: 9.1, end: 12.58, text: 'Pizza, barbecue, and jalapeño. The Spicy Barbecue Pizza Stack.' },
      ] },
      { id: 'q2', name: 'Trapped', start: 13.2, end: 22.9, color: '#ffd23f', lines: [
        { v: 2, start: 13.5, end: 13.74, text: 'Get him!' },
        { v: 2, start: 15.36, end: 16.42, text: 'Grandpa, what’s going on?' },
        { v: 1, start: 16.48, end: 19.44, text: 'We’re trapped in a Pringles commercial. They must have taken us in our sleep.' },
        { v: 2, start: 19.54, end: 20.36, text: 'Now how can we get out?' },
        { v: 1, start: 20.38, end: 22.72, text: 'We can’t. They warned me this would happen and I didn’t listen.' },
      ] },
      { id: 'q3', name: 'Endless Flavors', start: 22.9, end: 37.0, color: '#7ee081', lines: [
        { v: 2, start: 23.0, end: 26.68, text: 'Stack Pringles, make endless new flavors. Stack Pringles to make new flavors. Make endless new flavors.' },
        { v: 1, start: 26.98, end: 29.78, text: 'Barbecue, wavy, and sour cream… equals a three-layer dip stack.' },
        { v: 2, start: 30.98, end: 33.9, text: 'Cheddar and barbecue wavy and sour cream and onion equals a three-layer dip stack.' },
        { v: 1, start: 34.1, end: 36.88, text: 'Cheddar and barbecue wavy and sour cream and onion equals a three-layer dip stack.' },
      ] },
    ],
  },

  goofygoober: {
    id: 'goofygoober',
    title: 'Bubble-Blowing Baby',
    video: '/clips/goofygoober.mp4',
    poster: '/clips/goofygoober.jpg',
    aspect: 576 / 1024,
    duration: 168.5,
    voices: 2,
    volume: '/clips/goofygoober.volume.json',
    bg: '/clips/goofygoober.bg.m4a', // the background music with the voices taken out
    parts: [
      { id: 'b1', name: 'Bubble Party', start: 0, end: 16.6, color: '#ff7ad9', lines: [
        { v: 1, start: 0, end: 2.5, text: 'Patrick, you call that a distraction?' },
        { v: 2, start: 3.46, end: 4.82, text: 'I had to go to the bathroom.' },
        { v: 1, start: 5.36, end: 6.88, text: 'Well, I got my hands dirty for nothing.' },
        { v: 1, start: 8.0, end: 11.06, text: 'Huh? Patrick, check it out.' },
        { v: 2, start: 11.92, end: 12.52, text: 'Whoa!' },
        { v: 1, start: 13.84, end: 14.44, text: 'Hooray!' },
        { v: 2, start: 14.9, end: 16.04, text: 'Bubble party!' },
      ] },
      { id: 'b2', name: 'Bubble Dance', start: 16.6, end: 37.5, color: '#4dd2ff', lines: [
        { v: 1, start: 17.04, end: 21.62, text: 'Ha ha ha ha ha ha ha!' },
        { v: 2, start: 22.44, end: 25.08, text: 'Na na na na na na na na na!' },
        { v: 1, start: 25.72, end: 29.0, text: 'Ha ha ha ha ha ha ha!' },
        { v: 2, start: 29.0, end: 33.52, text: 'Buh-buh-buh-buh-buh-buh-buh-buh!' },
        { v: 2, start: 33.58, end: 36.66, text: 'Hey! Who blew this bubble?' },
      ] },
      { id: 'b3', name: 'The Rules', start: 37.5, end: 59.0, color: '#ff9f43', lines: [
        { v: 2, start: 39.72, end: 41.72, text: 'You all know the rules.' },
        { v: 2, start: 42.0, end: 48.4, text: 'All bubble-blowing babies will be beaten senseless by every able-bodied man in the bar.' },
        { v: 1, start: 48.56, end: 48.9, text: 'Bar?' },
        { v: 2, start: 49.28, end: 51.78, text: 'That’s right! So who blew it?' },
        { v: 2, start: 55.52, end: 56.82, text: 'So… nobody knows.' },
        { v: 1, start: 57.5, end: 58.08, text: 'Maybe it was—' },
        { v: 2, start: 58.08, end: 58.44, text: 'Shut up!' },
      ] },
      { id: 'b4', name: 'Baby Hunt', start: 59.0, end: 89.5, color: '#c18cff', lines: [
        { v: 2, start: 59.44, end: 62.54, text: 'Somebody in here ain’t a real man.' },
        { v: 2, start: 63.14, end: 65.42, text: 'We’re on a baby hunt.' },
        { v: 2, start: 65.8, end: 69.14, text: 'And don’t think we don’t know how to weed him out.' },
        { v: 2, start: 69.72, end: 71.58, text: 'Now everybody line up.' },
        { v: 2, start: 72.62, end: 75.9, text: 'DJ, time for the test.' },
        { v: 2, start: 80.18, end: 84.14, text: 'No baby can resist singing along to this.' },
        { v: 1, start: 85.02, end: 88.02, text: 'SpongeBob, it’s the Goofy Goober theme song.' },
        { v: 2, start: 88.02, end: 89.3, text: 'I know.' },
      ] },
      { id: 'b5', name: 'Who’s the Baby?', start: 89.5, end: 118.5, color: '#5ef0d0', lines: [
        { v: 2, start: 99.52, end: 101.5, text: 'It was you! You’re the baby!' },
        { v: 1, start: 101.56, end: 103.62, text: 'No, no, I only clapped, I swear!' },
      ] },
      { id: 'b6', name: 'Goofy Goober', start: 118.5, end: 141.5, color: '#ffd23f', lines: [
        { v: 1, start: 119.9, end: 122.3, text: 'I’m a Goofy Goober!' },
        { v: 2, start: 132.26, end: 133.1, text: 'Yeah!' },
      ] },
      { id: 'b7', name: 'Double Baby', start: 141.5, end: 168.5, color: '#ff5d73', lines: [
        { v: 2, start: 142.24, end: 145.0, text: 'Which one of you babies was it?' },
        { v: 1, start: 145.16, end: 145.8, text: 'It was him!' },
        { v: 1, start: 148.02, end: 151.52, text: 'I’ve never even eaten at Goofy Goober’s!' },
        { v: 2, start: 152.86, end: 156.62, text: 'Well, looks like we got ourselves a double baby!' },
        { v: 1, start: 161.04, end: 163.58, text: 'And that was a close call.' },
        { v: 2, start: 164.18, end: 165.52, text: 'Guess what I got?' },
        { v: 1, start: 166.0, end: 166.6, text: 'The cheese!' },
        { v: 2, start: 167.76, end: 168.2, text: 'Shh!' },
      ] },
    ],
  },

  doodlebob: {
    id: 'doodlebob',
    title: 'DoodleBob',
    video: '/clips/doodlebob.mp4',
    poster: '/clips/doodlebob.jpg',
    aspect: 576 / 1024,
    duration: 121.15,
    voices: 2,
    volume: '/clips/doodlebob.volume.json',
    bg: '/clips/doodlebob.bg.m4a', // the background music with the voices taken out
    parts: [
      { id: 'd1', name: 'Ain’t He a Doll', start: 0, end: 21.5, color: '#7ee081', lines: [
        { v: 1, start: 1.36, end: 5.24, text: 'Aww, look at him. Ain’t he a doll? All he needs is a tie.' },
        { v: 1, start: 6.2, end: 7.8, text: 'Ready for action!' },
        { v: 2, start: 15.32, end: 16.86, text: 'He’s going through the door.' },
        { v: 1, start: 19.0, end: 20.66, text: 'He’s knocking on the door.' },
      ] },
      { id: 'd2', name: 'Squidward’s Door', start: 21.5, end: 45.0, color: '#4dd2ff', lines: [
        { v: 1, start: 22.22, end: 25.0, text: 'Squidward’s answering the door and…' },
        { v: 2, start: 25.0, end: 28.4, text: 'Oh! Agh! Ow! Ow, ow, ow, ow, ow!' },
        { v: 1, start: 28.4, end: 30.08, text: 'He’s beating up Squidward!' },
        { v: 2, start: 30.36, end: 34.56, text: 'Ha ha ha! Ow, ow, ow, ow, ow! Oof!' },
        { v: 2, start: 35.16, end: 43.26, text: 'Oof! Ow, ow, ow, ow, ow, ow, ow, ow, ow!' },
      ] },
      { id: 'd3', name: 'Me Hoy Minoy', start: 45.0, end: 57.4, color: '#ffd23f', lines: [
        { v: 2, start: 48.22, end: 48.76, text: 'Aaaaaaah!' },
        { v: 2, start: 49.64, end: 50.6, text: 'Me hoy minoy?' },
        { v: 1, start: 50.72, end: 51.62, text: 'What just happened?' },
        { v: 2, start: 51.62, end: 57.08, text: 'Me hoy minoy! Me hoy minoy! Me hoy minoy!' },
      ] },
      { id: 'd4', name: 'I Created This Monster', start: 57.4, end: 86.0, color: '#ff9f43', lines: [
        { v: 1, start: 57.6, end: 59.4, text: 'Come on, Patrick. Give me a boost up.' },
        { v: 2, start: 59.64, end: 61.92, text: 'Can’t we just stay down here where it’s safe?' },
        { v: 1, start: 62.24, end: 65.5, text: 'No way. I created this monster, and I’ve got to stop him.' },
        { v: 2, start: 66.62, end: 67.8, text: 'Me hoy minoy!' },
        { v: 1, start: 67.98, end: 69.3, text: 'See what I mean, Patrick?' },
        { v: 2, start: 70.18, end: 72.14, text: 'Where’s the leak, ma’am?' },
      ] },
      { id: 'd5', name: 'Destroyer of Evil', start: 86.0, end: 121.15, color: '#ff5d73', lines: [
        { v: 1, start: 87.58, end: 89.0, text: 'I’m sorry, what was that?' },
        { v: 1, start: 96.92, end: 101.5, text: 'Hold still, Doodle. This is for your own good!' },
        { v: 1, start: 101.56, end: 109.82, text: 'Take that! And this! And this! And that! And this! And this!' },
        { v: 1, start: 109.82, end: 117.62, text: 'I am SpongeBob, destroyer of evil!' },
        { v: 2, start: 119.2, end: 121.02, text: 'Take it easy, it’s just a drawing.' },
      ] },
    ],
  },

  maniac: {
    id: 'maniac',
    title: 'The Maniac',
    video: '/clips/maniac.mp4',
    poster: '/clips/maniac.jpg',
    aspect: 576 / 1024,
    duration: 115.8,
    voices: 2,
    volume: '/clips/maniac.volume.json',
    bg: '/clips/maniac.bg.m4a', // the background music with the voices taken out
    parts: [
      { id: 'n1', name: 'Have You Seen This Man?', start: 0, end: 12.8, color: '#4dd2ff', lines: [
        { v: 2, start: 1.06, end: 1.82, text: 'Afternoon, son.' },
        { v: 1, start: 2.38, end: 3.16, text: 'Hello, brothers.' },
        { v: 2, start: 7.14, end: 11.92, text: 'Son, we’re looking for the maniac. Have you seen this man?' },
      ] },
      { id: 'n2', name: 'Just a Drawing', start: 12.8, end: 28.4, color: '#ff5d73', lines: [
        { v: 1, start: 13.72, end: 16.78, text: 'It’s the maniac! Take him away! Take him away!' },
        { v: 2, start: 17.34, end: 20.24, text: 'Calm down, son. It’s just a drawing, not the real thing.' },
        { v: 2, start: 20.88, end: 25.56, text: 'Now, we’re going to show you this picture again. And you tell us if you’ve seen this guy, understand?' },
        { v: 1, start: 26.42, end: 26.98, text: 'Yeah, uh-huh.' },
        { v: 2, start: 27.48, end: 27.86, text: 'Okay.' },
      ] },
      { id: 'n3', name: 'That Cone', start: 28.4, end: 56.0, color: '#ffd23f', lines: [
        { v: 1, start: 29.08, end: 31.04, text: 'Oh! Horrible!' },
        { v: 1, start: 33.64, end: 34.6, text: 'Ah! Ah!' },
        { v: 1, start: 38.88, end: 43.6, text: 'Ah! Ah! Ah! Ah! Ah! Ah! Ah!' },
        { v: 2, start: 44.54, end: 48.6, text: 'Stay indoors, son. And, uh, take that cone off your head.' },
        { v: 2, start: 49.38, end: 50.98, text: 'Ha ha ha ha ha ha!' },
        { v: 1, start: 51.36, end: 52.56, text: 'What was that?' },
      ] },
      { id: 'n4', name: 'Right on Top of Me', start: 56.0, end: 76.5, color: '#c18cff', lines: [
        { v: 2, start: 65.26, end: 68.34, text: 'He’s right on top of me, but I can’t see him! What’s he doing?' },
        { v: 1, start: 69.52, end: 72.56, text: 'He’s just standing there… menacingly!' },
        { v: 1, start: 73.62, end: 75.4, text: 'Get out of there, SpongeBob!' },
      ] },
      { id: 'n5', name: 'Maniac Shriek', start: 76.5, end: 98.5, color: '#7ee081', lines: [
        { v: 1, start: 77.14, end: 80.24, text: 'That’s his maniac shriek! He’s going to attack!' },
        { v: 2, start: 81.94, end: 83.7, text: 'Aaaaah!' },
        { v: 2, start: 91.66, end: 93.5, text: 'Say again, deputy?' },
        { v: 1, start: 94.4, end: 97.42, text: 'The maniac’s in the mailbox!' },
      ] },
      { id: 'n6', name: 'Six Months From Now', start: 98.5, end: 115.8, color: '#ff9f43', lines: [
        { v: 2, start: 99.78, end: 104.88, text: 'And in conclusion, students, red means stop, green means go.' },
        { v: 2, start: 107.08, end: 108.6, text: 'And SpongeBob?' },
        { v: 1, start: 108.6, end: 110.48, text: 'Yes, Mrs. Puff?' },
        { v: 2, start: 110.92, end: 115.38, text: 'I’d like to see you after class. Six months from now.' },
      ] },
    ],
  },
};

export const DEFAULT_CLIP_ID = 'bloopers';
export const MAX_PLAYERS = 8;
export const PLAYER_COLORS = ['#ff5d73', '#4dd2ff', '#ffd23f', '#7ee081', '#c18cff', '#ff9f43', '#5ef0d0', '#ff7ad9'];

// Seconds of countdown before a take / the premiere starts.
export const LEAD_SECONDS = 5;

export function getClip(id) {
  return CLIPS[id] || null;
}

/** Every role in a clip: one per voice per part. key = 'partId:n' (n from 1). */
export function rolesOf(clip) {
  if (!clip) return [];
  const n = clip.voices || 1;
  return clip.parts.flatMap((part) => Array.from({ length: n }, (_, i) => ({ key: `${part.id}:${i + 1}`, part, n: i + 1 })));
}

/** What a voice is called in this clip: a character name if the clip has one, else 'Voice n'. */
export function voiceLabel(clip, n) {
  return clip?.voiceNames?.[n - 1] || `Voice ${n}`;
}

/** Role keys of one part. */
export function roleKeys(clip, partId) {
  return Array.from({ length: clip.voices || 1 }, (_, i) => `${partId}:${i + 1}`);
}

/** The caption line playing at clip time t within a part, or null. */
export function lineAt(part, t) {
  return part?.lines?.find((l) => t >= l.start && t < l.end) || null;
}

/** The part playing at clip time t, or null. */
export function partAt(clip, t) {
  return clip?.parts.find((p) => t >= p.start && t < p.end) || null;
}
