// Local OFL fonts with cyrillic-ext, so Kazakh letters (Қ, Ә, Ң, Ө, Ұ, Ү, І) render.
import '@fontsource/pt-serif/400.css';
import '@fontsource/pt-serif/400-italic.css';
import '@fontsource/pt-serif/700.css';
import '@fontsource-variable/geologica/wght.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import { continueRender, delayRender } from 'remotion';

const SAMPLE = 'АаБбЯяҚқӘәҢңӨөҰұҮүІіҺһAaZz0123456789₸%«»—';
const FACES = [
  '400 40px "PT Serif"',
  'italic 400 40px "PT Serif"',
  '700 40px "PT Serif"',
  '300 40px "Geologica Variable"',
  '500 40px "Geologica Variable"',
  '800 40px "Geologica Variable"',
  '600 40px "Nunito"',
  '800 40px "Nunito"',
  '900 40px "Nunito"',
];

const handle = delayRender('Loading fonts');
Promise.all(FACES.map((f) => document.fonts.load(f, SAMPLE)))
  .then(() => continueRender(handle))
  .catch((e) => {
    console.error('Font loading failed', e);
    continueRender(handle);
  });
