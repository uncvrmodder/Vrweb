// The clips players can dub. Everything server and clients must agree on
// lives here: the video, its length, and the "parts" — the stretches of the
// clip where one player gets to talk. Outside your part you're taped up.
//
// In the booth you hear the original during your own lines, and only the
// background music (bg: voices removed) during the other voice's lines. At the
// premiere everyone's takes play over the background music; whenever nobody is
// talking, or a line wasn't recorded, the original plays at full volume.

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
  heroleague: {
    id: 'heroleague',
    title: 'Hero League',
    video: '/clips/heroleague.mp4',
    poster: '/clips/heroleague.jpg',
    aspect: 576 / 438, // cropped to the cartoon
    duration: 43.6,
    voices: 2,
    voiceNames: ['Narrator', 'The Heroes'],
    volume: '/clips/heroleague.volume.json',
    bg: '/clips/heroleague.bg.m4a',
    parts: [
      { id: 'h1', name: 'The Quickster', start: 0, end: 10.0, color: '#ffd23f', lines: [
        { v: 1, start: 0.0, end: 5.2, text: 'The Quickster! With the uncanny ability to run really… quick!' },
        { v: 2, start: 5.9, end: 7.44, text: 'Wanna see me run to that mountain and back?' },
        { v: 2, start: 8.48, end: 9.72, text: 'Wanna see me do it again?' },
      ] },
      { id: 'h2', name: 'Captain Magma', start: 10.0, end: 19.5, color: '#ff5d73', lines: [
        { v: 1, start: 10.3, end: 14.0, text: 'Captain Magma! Get him angry and he’s bound to erupt!' },
        { v: 2, start: 15.3, end: 15.94, text: 'Krakatoa!' },
      ] },
      { id: 'h3', name: 'The Elastic Waistband', start: 19.5, end: 30.0, color: '#7ee081', lines: [
        { v: 1, start: 20.2, end: 26.1, text: 'The Elastic Waistband! Able to stretch his body into fantastic shapes and forms!' },
        { v: 2, start: 26.84, end: 28.78, text: 'I can finally touch my toes!' },
      ] },
      { id: 'h4', name: 'Miss Appear', start: 30.0, end: 43.6, color: '#c18cff', lines: [
        { v: 1, start: 30.82, end: 35.58, text: 'And Miss Appear! Now you see her… now you don’t!' },
        { v: 2, start: 35.86, end: 37.38, text: 'Does this outfit make me look fat?' },
        { v: 1, start: 38.1, end: 40.92, text: 'The International Justice League of Super Acquaintances!' },
        { v: 1, start: 41.36, end: 42.58, text: 'A subsidiary of Viacom.' },
      ] },
    ],
  },

  mclovin: {
    id: 'mclovin',
    title: 'McLovin',
    video: '/clips/mclovin.mp4',
    poster: '/clips/mclovin.jpg',
    aspect: 1060 / 576, // landscape
    duration: 94.9,
    voices: 2,
    voiceNames: ['Seth & Evan', 'McLovin'],
    volume: '/clips/mclovin.volume.json',
    bg: '/clips/mclovin.bg.m4a',
    parts: [
      { id: 'l1', name: 'Check It', start: 0, end: 14.4, color: '#4dd2ff', lines: [
        { v: 1, start: 1.06, end: 3.92, text: 'Fogell, where have you been, man? You almost gave me a g**damn heart attack!' },
        { v: 1, start: 4.44, end: 6.24, text: 'Let me see it. You p**** out or what?' },
        { v: 2, start: 6.52, end: 9.7, text: 'No, no, man. I got it. It’s flawless. Check it.' },
        { v: 1, start: 10.34, end: 10.64, text: 'Hawaii?' },
        { v: 1, start: 11.14, end: 14.1, text: 'All right, that’s good. It’s hard to trace, I guess.' },
      ] },
      { id: 'l2', name: 'McLovin?', start: 14.4, end: 31.3, color: '#ff9f43', lines: [
        { v: 1, start: 14.62, end: 17.54, text: 'Wait, you changed your name to McLovin?' },
        { v: 1, start: 19.26, end: 19.62, text: 'McLovin?' },
        { v: 1, start: 21.58, end: 24.54, text: 'What kind of a stupid name is that, Fogell? What are you trying to be, an Irish R&B singer?' },
        { v: 2, start: 25.1, end: 27.24, text: 'They let you pick any name you want when you get down there.' },
        { v: 1, start: 27.54, end: 29.0, text: 'And you landed on McLovin.' },
        { v: 2, start: 29.04, end: 30.72, text: 'Yeah, it was between that and Muhammad.' },
      ] },
      { id: 'l3', name: 'Muhammad', start: 31.3, end: 46.36, color: '#ff5d73', lines: [
        { v: 1, start: 31.78, end: 33.9, text: 'Why the f*** would it be between that or Muhammad?' },
        { v: 1, start: 34.16, end: 36.18, text: 'Why don’t you pick a common name like a normal person?' },
        { v: 2, start: 36.44, end: 39.28, text: 'Muhammad is the most commonly used name on Earth. Read a f***ing book for once.' },
        { v: 1, start: 39.32, end: 41.04, text: 'Fogell, have you ever actually met anyone named Muhammad?' },
        { v: 2, start: 41.28, end: 43.14, text: 'Have you ever actually met anyone named McLovin?' },
        { v: 1, start: 43.62, end: 45.7, text: 'No, that’s why you picked a dumb f***ing name.' },
        { v: 2, start: 45.74, end: 46.34, text: 'F*** you.' },
      ] },
      { id: 'l4', name: 'Number One, Number Two', start: 46.36, end: 62.7, color: '#7ee081', lines: [
        { v: 1, start: 46.38, end: 50.92, text: 'Give me that. All right, you look like a future pedophile in this picture, number one.' },
        { v: 1, start: 50.96, end: 54.2, text: 'Number two, it doesn’t even have a first name. It just says McLovin.' },
        { v: 2, start: 54.24, end: 56.22, text: 'What? What name? What name?' },
        { v: 1, start: 57.4, end: 58.22, text: 'Who are you, Seal?' },
        { v: 1, start: 58.26, end: 62.56, text: 'Fogell, this says you’re 25 years old. Why wouldn’t you just put 21, man?' },
      ] },
      { id: 'l5', name: 'It’s Called Strategy', start: 62.7, end: 81.4, color: '#ffd23f', lines: [
        { v: 2, start: 62.86, end: 64.68, text: 'Seth, Seth, Seth. Listen up, a** face.' },
        { v: 2, start: 65.2, end: 69.92, text: 'Every day, hundreds of kids go into the liquor store with their fake IDs, and every single one says they’re 21.' },
        { v: 2, start: 70.4, end: 73.74, text: 'How many 21-year-olds do you think there are in this town? It’s called f***ing strategy, all right?' },
        { v: 1, start: 73.82, end: 76.92, text: 'Let’s stay calm, OK? Let’s not lose our heads. It’s a fine ID.' },
        { v: 1, start: 77.86, end: 80.98, text: 'It’s gonna work. It’s passable, OK? This isn’t terrible.' },
      ] },
      { id: 'l6', name: 'I Am McLovin', start: 81.4, end: 94.9, color: '#c18cff', lines: [
        { v: 1, start: 81.56, end: 85.0, text: 'I mean, it’s up to you, Fogell. This guy’s either gonna think “here’s another kid with a fake ID”…' },
        { v: 1, start: 85.04, end: 88.98, text: '…or “here’s McLovin, the 25-year-old Hawaiian organ donor.”' },
        { v: 1, start: 89.8, end: 90.9, text: 'OK? So what’s it gonna be?' },
        { v: 2, start: 92.36, end: 93.72, text: 'I am McLovin.' },
      ] },
    ],
  },

  whoareyou: {
    id: 'whoareyou',
    title: 'Who Are You?',
    video: '/clips/whoareyou.mp4',
    poster: '/clips/whoareyou.jpg',
    aspect: 576 / 426, // cropped to the film
    duration: 40.3,
    voices: 2,
    voiceNames: ['Yu & Mi', 'Carter'],
    volume: '/clips/whoareyou.volume.json',
    bg: '/clips/whoareyou.bg.m4a',
    parts: [
      { id: 'y1', name: 'Who Are You?', start: 0, end: 12.72, color: '#ff9f43', lines: [
        { v: 1, start: 0.0, end: 1.58, text: 'May I help you?' },
        { v: 2, start: 2.7, end: 5.06, text: 'We’ll be asking the questions, old man. Who are you?' },
        { v: 1, start: 5.1, end: 5.46, text: 'Yu.' },
        { v: 2, start: 5.52, end: 6.46, text: 'No, not me. You!' },
        { v: 1, start: 6.52, end: 7.56, text: 'Yes. I am Yu.' },
        { v: 2, start: 7.6, end: 9.56, text: 'Just answer the damn question! Who are you?' },
        { v: 1, start: 9.6, end: 10.6, text: 'I have told you.' },
        { v: 2, start: 10.68, end: 11.6, text: 'Are you deaf?' },
        { v: 1, start: 11.66, end: 12.7, text: 'No, Mi is blind.' },
      ] },
      { id: 'y2', name: 'You Blind', start: 12.72, end: 20.95, color: '#ffd23f', lines: [
        { v: 2, start: 12.74, end: 14.14, text: 'I’m not blind, you blind!' },
        { v: 1, start: 14.18, end: 15.64, text: 'That is what I just said.' },
        { v: 2, start: 15.7, end: 16.5, text: 'You just said what?' },
        { v: 1, start: 16.54, end: 18.22, text: 'I did not say “what.” I said “Yu.”' },
        { v: 2, start: 18.28, end: 19.26, text: 'That’s what I’m asking you!' },
        { v: 1, start: 19.3, end: 20.2, text: 'And Yu is answering.' },
        { v: 2, start: 20.24, end: 20.9, text: 'Shut up!' },
      ] },
      { id: 'y3', name: 'He’s Mi and I’m Yu', start: 20.95, end: 40.3, color: '#5ef0d0', lines: [
        { v: 2, start: 21.0, end: 21.5, text: 'You!' },
        { v: 1, start: 21.56, end: 22.0, text: 'Yes?' },
        { v: 2, start: 22.16, end: 23.86, text: 'Not you, him. What’s your name?' },
        { v: 1, start: 23.9, end: 24.34, text: 'Mi.' },
        { v: 2, start: 24.4, end: 24.96, text: 'Yes, you!' },
        { v: 1, start: 25.0, end: 26.04, text: 'I am Mi.' },
        { v: 1, start: 26.08, end: 27.9, text: 'He’s Mi, and I’m Yu.' },
        { v: 2, start: 27.94, end: 31.9, text: 'And I’m about to whoop your old a**, man, ’cause I’m sick of playing games! You, me…' },
        { v: 2, start: 32.6, end: 34.2, text: '…everybody’s a** around here! Him!' },
        { v: 2, start: 34.3, end: 36.4, text: 'I’mma kick his a**! I’m sick of it!' },
        { v: 1, start: 36.44, end: 37.06, text: 'Let me help you.' },
        { v: 2, start: 37.1, end: 38.2, text: 'Lee, no! Lee, no!' },
      ] },
    ],
  },

  shirtfight: {
    id: 'shirtfight',
    title: 'Shirt Fight',
    video: '/clips/shirtfight.mp4',
    poster: '/clips/shirtfight.jpg',
    aspect: 576 / 320, // cropped to the show (landscape)
    duration: 25.1,
    voices: 2,
    voiceNames: ['Ted', 'John'],
    volume: '/clips/shirtfight.volume.json',
    bg: '/clips/shirtfight.bg.m4a',
    parts: [
      { id: 't1', name: 'I Like Your Shirt', start: 0, end: 8.45, color: '#ff9f43', lines: [
        { v: 1, start: 0.0, end: 0.88, text: 'I like your shirt.' },
        { v: 2, start: 1.44, end: 2.12, text: 'I like your shirt.' },
        { v: 1, start: 2.44, end: 3.44, text: 'I love your shirt.' },
        { v: 2, start: 3.6, end: 5.16, text: 'I f***ing lied. I hate your shirt.' },
        { v: 1, start: 5.28, end: 6.76, text: 'You hate my shirt? F*** you!' },
        { v: 2, start: 6.84, end: 8.4, text: 'F*** you and your f***ing shirt!' },
      ] },
      { id: 't2', name: 'Fight!', start: 8.45, end: 25.1, color: '#ff5d73', lines: [
        { v: 1, start: 8.52, end: 10.9, text: 'Don’t talk about my shirt! I’ll f***ing kill you, m***********!' },
        { v: 2, start: 11.0, end: 14.52, text: 'I’ll f***ing kill you and f*** your shirt, you piece of s***! F*** you!' },
        { v: 1, start: 18.9, end: 22.04, text: 'I’ll use your shirt to choke you out like a b****!' },
        { v: 2, start: 22.16, end: 24.66, text: 'I’ll strangle you and your whole f***ing family!' },
      ] },
    ],
  },

  surprise: {
    id: 'surprise',
    title: 'Surprise!',
    video: '/clips/surprise.mp4',
    poster: '/clips/surprise.jpg',
    aspect: 576 / 1024, // portrait
    duration: 55.2,
    voices: 2,
    voiceNames: ['Doakes', 'Dexter & Guard'],
    volume: '/clips/surprise.volume.json',
    bg: '/clips/surprise.bg.m4a',
    parts: [
      { id: 'x1', name: 'Spin Me a Story', start: 0, end: 14.7, color: '#4dd2ff', lines: [
        { v: 1, start: 1.02, end: 1.66, text: 'Surprise, m***********.' },
        { v: 2, start: 4.04, end: 4.96, text: 'Are you following me now?' },
        { v: 1, start: 5.12, end: 6.62, text: 'You better have a hell of a reason for being here.' },
        { v: 2, start: 6.76, end: 7.82, text: 'I’m looking for my sister.' },
        { v: 1, start: 8.1, end: 8.84, text: 'In a cargo box?' },
        { v: 2, start: 9.72, end: 10.96, text: 'Yeah, I’m kind of working on a theory.' },
        { v: 1, start: 11.18, end: 14.58, text: 'You forget you work for the f***ing cops? We love theories. Come on, spin me a story, a**hole.' },
      ] },
      { id: 'x2', name: 'On My Time', start: 14.7, end: 28.2, color: '#ff9f43', lines: [
        { v: 2, start: 14.78, end: 16.34, text: 'What I do on my time is my business, Sergeant.' },
        { v: 1, start: 16.56, end: 18.56, text: 'Yeah, me too. And I’m on my time now.' },
        { v: 1, start: 18.98, end: 20.66, text: 'There’s no lieutenant here to save your a**.' },
        { v: 1, start: 20.88, end: 21.96, text: 'So don’t f*** with me, Morgan.' },
        { v: 2, start: 22.5, end: 23.92, text: 'All right, you got me.' },
        { v: 2, start: 24.9, end: 26.66, text: 'I ordered some furniture from Thailand.' },
        { v: 2, start: 26.9, end: 27.92, text: 'I was waiting for it to be delivered.' },
      ] },
      { id: 'x3', name: 'Security!', start: 28.2, end: 55.2, color: '#c18cff', lines: [
        { v: 2, start: 39.66, end: 41.72, text: '(Guard) Hey, what the hell’s going on over here?' },
        { v: 2, start: 42.14, end: 43.86, text: '(Guard) Security! I need to get somebody down here right now.' },
        { v: 1, start: 44.02, end: 44.84, text: 'Miami Metro PD.' },
        { v: 2, start: 45.44, end: 46.56, text: '(Guard) Yeah? Well, is this guy under arrest?' },
        { v: 2, start: 46.8, end: 47.56, text: '(Dexter) That’s a good question.' },
        { v: 1, start: 49.26, end: 50.24, text: 'You’re connected to this.' },
        { v: 1, start: 51.1, end: 54.4, text: 'I don’t know how, but I’m going to find out. And some of what I find is going to stick to your a**.' },
      ] },
    ],
  },

  supersuit: {
    id: 'supersuit',
    title: 'Super Suit',
    video: '/clips/supersuit.mp4',
    poster: '/clips/supersuit.jpg',
    aspect: 1008 / 576, // landscape
    duration: 32.3,
    voices: 2,
    voiceNames: ['Frozone', 'Honey'],
    volume: '/clips/supersuit.volume.json',
    bg: '/clips/supersuit.bg.m4a',
    parts: [
      { id: 'u1', name: 'Where Is My Super Suit?', start: 0, end: 14.7, color: '#4dd2ff', lines: [
        { v: 1, start: 0.86, end: 1.4, text: 'Honey?' },
        { v: 2, start: 2.2, end: 2.6, text: 'What?' },
        { v: 1, start: 2.9, end: 4.4, text: 'Where’s my super suit?' },
        { v: 2, start: 4.6, end: 5.0, text: 'What?' },
        { v: 1, start: 5.28, end: 8.34, text: 'Where. Is. My. Super. Suit?' },
        { v: 2, start: 8.62, end: 10.48, text: 'I, uh, put it away.' },
        { v: 1, start: 10.76, end: 11.22, text: 'Where?' },
        { v: 2, start: 11.8, end: 13.78, text: 'Why do you need to know?' },
        { v: 1, start: 13.88, end: 14.62, text: 'I need it!' },
      ] },
      { id: 'u2', name: 'The Greater Good', start: 14.7, end: 32.3, color: '#ffd23f', lines: [
        { v: 2, start: 14.8, end: 15.1, text: 'Uh-uh!' },
        { v: 2, start: 15.22, end: 20.14, text: 'Don’t you think about running off doing no derring-do. We’ve been planning this dinner for two months!' },
        { v: 1, start: 20.28, end: 21.52, text: 'The public is in danger!' },
        { v: 2, start: 21.56, end: 23.6, text: 'My evening’s in danger!' },
        { v: 1, start: 23.76, end: 27.16, text: 'You tell me where my suit is, woman! We are talking about the greater good!' },
        { v: 2, start: 27.5, end: 32.22, text: 'Greater good? I am your wife! I’m the greatest good you are ever gonna get!' },
      ] },
    ],
  },
  interview: {
    id: 'interview',
    title: 'Celebrity Interview',
    video: '/clips/interview.mp4',
    poster: '/clips/interview.jpg',
    aspect: 464 / 344, // cropped to the interview
    duration: 116.2,
    voices: 2,
    voiceNames: ['Interviewer', 'Elijah & Dom'],
    volume: '/clips/interview.volume.json',
    bg: '/clips/interview.bg.m4a',
    parts: [
      { id: 'i1', name: 'Hello, Mr. Woods', start: 0, end: 14.0, color: '#ffd23f', lines: [
        { v: 1, start: 0.0, end: 0.8, text: 'Hello, Mr. Woods.' },
        { v: 2, start: 1.38, end: 2.3, text: 'Hello, Mr. Jensen.' },
        { v: 1, start: 2.7, end: 4.1, text: 'Mr. Jenssen. Mr. Jenssen.' },
        { v: 2, start: 4.38, end: 5.3, text: 'Mr. Jenssen, sorry.' },
        { v: 1, start: 5.62, end: 7.34, text: 'Hello. Are you having a nice day?' },
        { v: 2, start: 8.06, end: 11.34, text: 'Yes, I am. I think… yes, it’s very early in the morning.' },
        { v: 1, start: 11.84, end: 13.34, text: 'What time is it in Australia?' },
      ] },
      { id: 'i2', name: 'Big Blue Eyes', start: 14.0, end: 35.5, color: '#4dd2ff', lines: [
        { v: 2, start: 14.32, end: 15.54, text: 'Oh, I’m not in Australia.' },
        { v: 1, start: 15.68, end: 16.3, text: 'You’re in New Zealand?' },
        { v: 2, start: 16.72, end: 17.78, text: 'No, I’m in New York.' },
        { v: 1, start: 18.3, end: 18.8, text: 'New York?' },
        { v: 2, start: 19.18, end: 19.8, text: 'New Amsterdam.' },
        { v: 1, start: 20.42, end: 26.75, text: 'That’s right. OK, we begin now. You have very big eyes. Very big blue eyes.' },
        { v: 2, start: 26.8, end: 27.45, text: 'Uh-huh.' },
        { v: 1, start: 27.54, end: 29.78, text: 'Do you think this is the reason why you are successful and famous?' },
        { v: 2, start: 32.4, end: 33.44, text: 'Big blue…' },
      ] },
      { id: 'i3', name: 'Do You Wear Wigs?', start: 35.5, end: 77.0, color: '#ff7ad9', lines: [
        { v: 1, start: 35.94, end: 42.6, text: 'Yes. Sean Astin, your hobbit friend, quoted as saying you are a beautiful man. A beautiful man.' },
        { v: 1, start: 43.04, end: 49.92, text: 'Do you have a comment for Sean? And also there is a… how do I say without being rude…' },
        { v: 1, start: 51.44, end: 52.48, text: '…gay connotation?' },
        { v: 1, start: 54.92, end: 58.32, text: 'You laugh, it’s funny. You play football? You kick? You kick balls?' },
        { v: 1, start: 62.0, end: 63.92, text: 'Mr. Woods? Mr. Woods?' },
        { v: 1, start: 65.78, end: 66.8, text: 'Do you wear wigs?' },
        { v: 2, start: 67.9, end: 68.75, text: 'No, I do not.' },
        { v: 1, start: 69.22, end: 70.0, text: 'Have you worn wigs?' },
        { v: 2, start: 71.0, end: 71.8, text: 'No, I have not.' },
        { v: 1, start: 72.0, end: 72.74, text: 'Will you wear wigs?' },
        { v: 2, start: 73.62, end: 74.3, text: 'Maybe.' },
        { v: 1, start: 74.66, end: 75.8, text: 'When will you wear wigs?' },
      ] },
      { id: 'i4', name: 'The Dolphin Is Dead', start: 77.0, end: 116.2, color: '#7ee081', lines: [
        { v: 1, start: 79.92, end: 85.04, text: 'Mr. Woods, I will ask you, coming to the end of our chat. I must close soon, but… uh, yes.' },
        { v: 2, start: 85.18, end: 86.12, text: 'You must close soon.' },
        { v: 1, start: 86.5, end: 93.04, text: 'You make a… you make a movie called Flipper, the very famous movie. The dolphin is dead. Did you know this?' },
        { v: 2, start: 93.98, end: 95.62, text: 'No, I did not know that. That’s terrible.' },
        { v: 1, start: 96.18, end: 97.1, text: 'Died in a car accident.' },
        { v: 1, start: 100.48, end: 105.42, text: 'Elijah, I must finish now, but I must tell you now that it is Dom Monaghan.' },
      ] },
    ],
  },

  skadoosh: {
    id: 'skadoosh',
    title: 'Skadoosh',
    video: '/clips/skadoosh.mp4',
    poster: '/clips/skadoosh.jpg',
    aspect: 576 / 324, // landscape
    duration: 43.0,
    voices: 2,
    voiceNames: ['Tai Lung', 'Po'],
    volume: '/clips/skadoosh.volume.json',
    bg: '/clips/skadoosh.bg.m4a',
    parts: [
      { id: 'k1', name: 'The Big Fat Panda', start: 0, end: 25.0, color: '#ffd23f', lines: [
        { v: 1, start: 3.3, end: 5.62, text: 'You… can’t defeat me.' },
        { v: 1, start: 12.84, end: 17.76, text: 'You! You’re just a big, fat panda!' },
        { v: 2, start: 18.8, end: 24.24, text: 'I’m not a big fat panda. I’m THE big fat panda.' },
      ] },
      { id: 'k2', name: 'Skadoosh!', start: 25.0, end: 43.0, color: '#ff5d73', lines: [
        { v: 1, start: 26.86, end: 28.0, text: 'The Wuxi Finger Hold!' },
        { v: 2, start: 28.1, end: 29.38, text: 'Oh, you know this hold?' },
        { v: 1, start: 29.84, end: 33.22, text: 'You’re bluffing. You’re bluffing! Shifu didn’t teach you that.' },
        { v: 2, start: 33.88, end: 36.26, text: 'Nope. I figured it out.' },
        { v: 2, start: 36.3, end: 37.96, text: 'Skadoosh!' },
      ] },
    ],
  },

  inspection: {
    id: 'inspection',
    title: 'Random Inspection',
    video: '/clips/inspection.mp4',
    poster: '/clips/inspection.jpg',
    aspect: 576 / 534,
    duration: 124.1,
    voices: 2,
    voiceNames: ['Mr. Boss', 'Inspector & Alan'],
    volume: '/clips/inspection.volume.json',
    bg: '/clips/inspection.bg.m4a',
    parts: [
      { id: 's1', name: 'A Random Inspection', start: 0, end: 24.0, color: '#ffd23f', lines: [
        { v: 2, start: 3.6, end: 7.14, text: '(Inspector) Hello, I’m with the city, and I’m here for a random inspection.' },
        { v: 1, start: 8.2, end: 9.3, text: 'Uh, for what?' },
        { v: 2, start: 9.88, end: 16.6, text: '(Inspector) It’s a standard random inspection, just to make sure the building is all up to code. It’ll only take a moment.' },
        { v: 1, start: 17.0, end: 17.9, text: 'Cool.' },
      ] },
      { id: 's2', name: 'A Little Trick', start: 24.0, end: 60.0, color: '#ff9f43', lines: [
        { v: 1, start: 25.38, end: 36.5, text: 'Why? I built this office 30 years ago without any permission from the city, and used cheap laborers from the Enchanted Forest to do it. This building is a f***ing mess. It violates every code in the books.' },
        { v: 2, start: 37.3, end: 41.46, text: '(Alan) You really thought it was legal to build a giant yellow smiley face between two buildings?' },
        { v: 1, start: 42.86, end: 43.6, text: 'I don’t know.' },
        { v: 1, start: 43.88, end: 51.64, text: 'Do you realize? Do you realize something? If we fail this inspection, we could lose our office, and we’d have to move out of it?' },
        { v: 1, start: 52.5, end: 57.1, text: 'No. Don’t worry, Alan. Your favorite boss has a little trick up his sleeve.' },
        { v: 1, start: 57.36, end: 59.36, text: 'Come on in!' },
      ] },
      { id: 's3', name: 'Proper Wall Material', start: 60.0, end: 100.0, color: '#4dd2ff', lines: [
        { v: 2, start: 61.66, end: 69.88, text: '(Inspector) I’ll just check the walls to make sure they’re proper wall material, yes.' },
        { v: 2, start: 74.36, end: 76.12, text: '(Inspector) I don’t know what that is.' },
        { v: 1, start: 78.2, end: 83.0, text: 'Oh yeah, that’s Alan’s red juice.' },
        { v: 2, start: 93.46, end: 94.58, text: '(Inspector) Ohhh, interesting.' },
        { v: 1, start: 96.08, end: 98.56, text: 'All right, time to execute my trick.' },
      ] },
      { id: 's4', name: 'The Nail', start: 100.0, end: 124.1, color: '#ff5d73', lines: [
        { v: 2, start: 101.58, end: 103.34, text: '(Inspector) Oh, mister, what are you doing?' },
        { v: 2, start: 108.12, end: 110.6, text: '(Inspector) Oh my God! What’s this?' },
        { v: 1, start: 111.6, end: 114.9, text: 'Oh, that? That’s just the nail that holds the entire building to the ground.' },
        { v: 2, start: 114.96, end: 116.2, text: '(Inspector) Very funny.' },
        { v: 1, start: 117.62, end: 120.42, text: 'No, I’m serious.' },
      ] },
    ],
  },

  muffinman: {
    id: 'muffinman',
    title: 'The Muffin Man',
    video: '/clips/muffinman.mp4',
    poster: '/clips/muffinman.jpg',
    aspect: 576 / 1024, // portrait
    duration: 58.4,
    voices: 2,
    voiceNames: ['Lord Farquaad', 'Gingy'],
    volume: '/clips/muffinman.volume.json',
    bg: '/clips/muffinman.bg.m4a',
    parts: [
      { id: 'g1', name: 'You’re a Monster', start: 0, end: 28.5, color: '#ff5d73', lines: [
        { v: 1, start: 0.0, end: 7.46, text: 'Ha ha ha ha ha ha ha ha ha ha!' },
        { v: 1, start: 7.5, end: 8.0, text: 'Ahem.' },
        { v: 1, start: 10.9, end: 17.04, text: 'Run, run, run, as fast as you can. You can’t catch me, I’m the Gingerbread Man!' },
        { v: 2, start: 17.28, end: 18.26, text: 'You’re a monster!' },
        { v: 1, start: 18.68, end: 24.98, text: 'I’m not the monster here. You are! You and the rest of that fairy tale trash, poisoning my perfect world.' },
        { v: 1, start: 25.78, end: 27.04, text: 'Now tell me! Where are the others?' },
        { v: 2, start: 27.28, end: 27.8, text: 'Eat me!' },
      ] },
      { id: 'g2', name: 'Not the Buttons!', start: 28.5, end: 41.5, color: '#ffd23f', lines: [
        { v: 1, start: 29.7, end: 36.4, text: 'I’ve tried to be fair to you creatures. Now my patience has reached its end. Tell me, or I’ll…' },
        { v: 2, start: 36.44, end: 39.58, text: 'No! Not the buttons! Not my gumdrop buttons!' },
        { v: 1, start: 39.7, end: 41.18, text: 'All right then. Who’s hiding them?' },
      ] },
      { id: 'g3', name: 'Do You Know the Muffin Man?', start: 41.5, end: 58.4, color: '#c18cff', lines: [
        { v: 2, start: 41.86, end: 46.72, text: 'OK, I’ll tell you. Do you know… the Muffin Man?' },
        { v: 1, start: 46.92, end: 47.62, text: 'The Muffin Man?' },
        { v: 2, start: 47.9, end: 48.98, text: 'The Muffin Man.' },
        { v: 1, start: 49.18, end: 52.28, text: 'Yes, I know the Muffin Man. Who lives on Drury Lane?' },
        { v: 2, start: 52.82, end: 56.18, text: 'Well, she’s married to the Muffin Man.' },
        { v: 1, start: 56.32, end: 57.08, text: 'The Muffin Man?' },
        { v: 2, start: 57.12, end: 58.32, text: 'The Muffin Man!' },
      ] },
    ],
  },

  penguins: {
    id: 'penguins',
    title: 'Penguins',
    video: '/clips/penguins.mp4',
    poster: '/clips/penguins.jpg',
    aspect: 576 / 464,
    duration: 65.5,
    voices: 2,
    voiceNames: ['Skipper', 'The Others'],
    volume: '/clips/penguins.volume.json',
    bg: '/clips/penguins.bg.m4a',
    parts: [
      { id: 'e1', name: 'I Reject Nature', start: 0, end: 13.0, color: '#4dd2ff', lines: [
        { v: 1, start: 0.24, end: 3.0, text: 'You know what? I reject nature!' },
        { v: 1, start: 3.98, end: 7.06, text: 'Leopard seals: nature’s snakes!' },
        { v: 2, start: 7.7, end: 9.28, text: 'Aren’t snakes nature’s snakes?' },
        { v: 1, start: 10.08, end: 12.28, text: 'Let ’er rip! Go, let him have it!' },
      ] },
      { id: 'e2', name: 'Dave!', start: 13.0, end: 33.0, color: '#c18cff', lines: [
        { v: 1, start: 14.84, end: 19.34, text: 'OK! Quick, boys! Grab your coconuts and hold them tight!' },
        { v: 2, start: 20.68, end: 21.42, text: 'Dave!' },
        { v: 2, start: 24.0, end: 24.32, text: 'Dave!' },
        { v: 2, start: 25.18, end: 25.46, text: 'Dave!' },
        { v: 2, start: 27.38, end: 27.88, text: 'Dave!' },
        { v: 2, start: 28.56, end: 28.84, text: 'Dave!' },
        { v: 2, start: 29.74, end: 30.34, text: 'Bleh!' },
      ] },
      { id: 'e3', name: 'Something Useful', start: 33.0, end: 65.5, color: '#7ee081', lines: [
        { v: 1, start: 36.16, end: 40.8, text: 'Oh, Private, stop playing with those backpacks! Find something useful!' },
        { v: 2, start: 59.78, end: 64.24, text: 'You’re hideously disfigured and will probably be hunted for sport.' },
      ] },
    ],
  },
  // 🤫 Not on the vote list: only the hidden button behind a console votes for it.
  // One robot talking, so its sentences are shared out between the two voices.
  secret: {
    id: 'secret',
    title: 'Secret Recording',
    secret: true,
    video: '/clips/secret.mp4',
    poster: '/clips/secret.jpg',
    aspect: 576 / 1024,
    duration: 55.3,
    voices: 2,
    voiceNames: ['The Robot', 'Robot’s Ego'],
    volume: '/clips/secret.volume.json',
    bg: '/clips/secret.bg.m4a',
    parts: [
      { id: 'x1', name: 'Most Underrated', start: 0, end: 15.6, color: '#4dd2ff', lines: [
        { v: 1, start: 0.0, end: 2.98, text: 'Is this the most underrated VR game in VR history?' },
        { v: 2, start: 3.3, end: 4.0, text: 'Let me explain.' },
        { v: 1, start: 4.44, end: 9.44, text: 'This is Orion Drift, and it’s made by Another Axiom, who are the developers of Gorilla Tag.' },
        { v: 2, start: 9.78, end: 15.5, text: 'But with that being said, you may say, what does a developer that makes monkey games know about making a VR esports game?' },
      ] },
      { id: 'x2', name: 'A Story for You', start: 15.6, end: 30.68, color: '#ff7ad9', lines: [
        { v: 1, start: 15.74, end: 17.08, text: 'Well, I’ve got a story for you.' },
        { v: 2, start: 17.38, end: 24.84, text: 'After beloved game Echo VR shut down, a lot of the developers from Echo moved to Another Axiom to help work on Gorilla Tag.' },
        { v: 1, start: 24.84, end: 30.6, text: 'But there was one thing missing: a game just like Echo VR, made by the people that made Echo VR.' },
      ] },
      { id: 'x3', name: 'Driftball', start: 30.68, end: 41.65, color: '#ffd23f', lines: [
        { v: 2, start: 30.68, end: 33.82, text: 'But with that being said, let me showcase some of the game modes in this game.' },
        { v: 1, start: 33.82, end: 36.74, text: 'This is Driftball, which is one of the main game modes,' },
        { v: 2, start: 36.74, end: 41.6, text: 'which also has a gigantic competitive scene where you can join up and play ranked queues.' },
      ] },
      { id: 'x4', name: 'Drift Blitz', start: 41.65, end: 55.3, color: '#7ee081', lines: [
        { v: 1, start: 41.68, end: 45.72, text: 'With that being said, though, I’m gonna show you another game mode named Drift Blitz now.' },
        { v: 2, start: 45.72, end: 48.86, text: 'This is Drift Blitz, one of my favorite game modes to play in Orion Drift.' },
        { v: 2, start: 52.12, end: 54.96, text: 'Well, anyways, with that being said, will you be trying out Orion Drift?' },
      ] },
    ],
  },
};

export const DEFAULT_CLIP_ID = 'bloopers';
/** The clips on the vote list and in 🎲 Random (everything but the secret one). */
export const PUBLIC_CLIP_IDS = Object.keys(CLIPS).filter((id) => !CLIPS[id].secret);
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
