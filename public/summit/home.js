import { createSurface } from './surface.js';
import { createSession } from './session.js';
import { initGround } from './ground.js';
import { initFive } from './five.js';
import { initChapters } from './chapters.js';
import { initOptics } from './optics.js';
import { initField } from './field.js';
import { initCampusMap } from './campus-map.js';
import { initMain } from './main.js';
import { initReflection } from './reflection.js';
import { initAuditorium } from './auditorium.js';
import { initStories } from './stories.js';
import { initScroll } from './scroll.js';
import { initDissolve } from './dissolve.js';

export function startHome() {
  const session = createSession();
  session.createSurface = createSurface;
  try {
    initGround(session);
    initFive(session);
    initChapters(session);
    initOptics(session);
    initField(session);
    initCampusMap(session);
    initMain(session);
    initReflection(session);
    initAuditorium(session);
    initStories(session);
    initScroll(session);
    initDissolve(session);
    return session.dispose;
  } catch (error) {
    session.dispose();
    throw error;
  }
}
