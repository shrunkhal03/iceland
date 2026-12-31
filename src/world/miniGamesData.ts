import type { MiniGameType } from '../types';

export const MINI_GAME_META: Array<{
  type: MiniGameType;
  title: string;
  emoji: string;
  description: string;
  color: string;
}> = [
  { type: 'truth_or_dare', title: 'Truth or Dare', emoji: '🔥', description: 'Sweet, playful & romantic prompts for two', color: '#ff4d6d' },
  { type: 'couple_quiz', title: 'Couple Quiz', emoji: '💘', description: 'Match answers to prove your spark!', color: '#ff6fa5' },
  { type: 'know_me', title: 'How Well Do You Know Me?', emoji: '🥰', description: 'Test how deeply you know your partner', color: '#c084fc' },
  { type: 'never_have_i_ever', title: 'Never Have I Ever', emoji: '🙈', description: 'Confess cute secrets together', color: '#38bdf8' },
  { type: 'would_you_rather', title: 'Would You Rather?', emoji: '✨', description: 'Dreamy romantic choices for 2027', color: '#ffd166' },
  { type: 'guess_favourite', title: 'Guess My Favourite', emoji: '🎁', description: 'Guess each other’s favourite little things', color: '#2dd4bf' },
  { type: 'love_wheel', title: 'Spin the Love Wheel', emoji: '🎡', description: 'Spin for a spontaneous romantic surprise!', color: '#f472b6' },
  { type: 'heart_hunt', title: 'Hidden Heart Hunt', emoji: '💎', description: 'Find all 10 glowing crystal hearts on the island!', color: '#fb7185' },
];

export const TRUTH_PROMPTS = [
  'What was the exact moment you realized you liked me?',
  'What is one little habit of mine that secretly makes you smile?',
  'If we could teleport anywhere together right now, where would we go?',
  'What is your favourite memory of us from 2026?',
  'What is one dream you want us to achieve together in 2027?',
  'What song instantly reminds you of me?',
  'What compliment from me meant the most to you?',
  'What outfit of mine do you think looks best on me?',
];

export const DARE_PROMPTS = [
  'Walk over and give your partner a Hug 🤗 on the island right now!',
  'Blow a kiss 😘 toward your partner and say 3 cute words in chat.',
  'Take a selfie together at the 2027 Photo Booth 📸!',
  'Dance together on the Dance Floor for the next 15 seconds 💃!',
  'Send 3 romantic quick messages in a row in the chat ❤️',
  'Meet on top of the Love Bridge 🌈 and share a Kiss 💋!',
  'Do a Spin Together 💫 right next to the Bonfire!',
  'Trigger "Celebrate Together ❤️" and watch the fireworks together!',
];

export const COUPLE_QUIZ_PROMPTS = [
  { q: 'Ideal New Year’s Eve date night?', options: ['Stargazing on a beach', 'Dancing all night', 'Cozy movie & blankets', 'Rooftop fireworks'] },
  { q: 'Who takes longer to get ready?', options: ['Me 😅', 'My partner 😇', 'Equal tie!'] },
  { q: 'Most romantic time of day?', options: ['Golden sunset', 'Midnight under stars', 'Sleepy Sunday morning', 'Rainy afternoon'] },
  { q: 'Who fell first?', options: ['Me!', 'My partner!', 'Both at once 💞'] },
  { q: 'Dream 2027 vacation together?', options: ['Paris lights', 'Tokyo neon nights', 'Maldives beach villa', 'Swiss snowy cabin'] },
];

export const KNOW_ME_PROMPTS = [
  'What is my ultimate late-night comfort food?',
  'If I won a surprise weekend trip, mountains or beach?',
  'What is the first thing I check when I wake up?',
  'What is my biggest comfort movie or show?',
  'Which superpower would I secretly pick?',
  'What always cheers me up instantly when I’m stressed?',
];

export const NEVER_HAVE_I_EVER_PROMPTS = [
  'Never have I ever reread our old chat messages just to smile.',
  'Never have I ever practiced saying something cute before saying it.',
  'Never have I ever dreamed about our future home together.',
  'Never have I ever smiled at my phone in public because of you.',
  'Never have I ever stayed up way too late just talking to you.',
  'Never have I ever secretly saved a photo of you as my wallpaper.',
];

export const WOULD_YOU_RATHER_PROMPTS = [
  { q: 'Pick our 2027 magical night:', options: ['Private island fireworks', 'Hot air balloon at sunrise'] },
  { q: 'For our next weekend:', options: ['Cook dinner together at home', 'Try a fancy new restaurant'] },
  { q: 'Sweetest gesture:', options: ['Handwritten love letter', 'Surprise road trip'] },
  { q: 'Cozy mood:', options: ['Slow dance in the kitchen', 'Watch shooting stars on a blanket'] },
  { q: 'Memory keeper:', options: ['Polaroid scrapbook', 'Shared yearly video reel'] },
];

export const GUESS_FAVOURITE_PROMPTS = [
  'My all-time favourite dessert',
  'My favourite colour to wear',
  'My dream pet',
  'My go-to drink order',
  'My favourite season of the year',
  'My favourite thing we do together',
];

export const LOVE_WHEEL_SLICES = [
  'Warm Hug 🤗',
  'Midnight Kiss 💋',
  'Slow Dance 💃',
  'Star Hill Selfie 📸',
  'Piggyback Ride 🥰',
  'Write a 2027 Wish ✨',
  'Cuddle by Bonfire 🔥',
  'Fireworks Storm 🎆',
];
