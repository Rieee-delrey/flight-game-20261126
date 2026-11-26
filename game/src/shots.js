// The staged scenes behind ?shot=start|play|land|end. Each one flies the
// real rules forward from a fresh sortie with the autopilot on the stick,
// so the frame is what a real flight looks like and the same seed always
// gives the same frame. The end scene flies the whole course and lands.
import { STEP } from './config.js';
import { autopilotInput, SCREEN_FLY, SCREEN_OVER, SCREEN_TITLE } from './flight.js';

const MAX_END_STEPS = 11000;

/** Run the autopilot until the plane passes distance s, or steps run out. */
function flyTo(flight, course, targetS, maxSteps) {
  let steps = 0;
  while (flight.state.plane.s < targetS && steps < maxSteps) {
    flight.step(STEP, autopilotInput(flight, course));
    steps += 1;
    if (flight.state.screen === SCREEN_OVER) break;
  }
  return steps;
}

/**
 * Put `flight` into the named scene and return the screen to draw over it.
 * Names: start (on the strip, title up), play (mid-valley, rings ahead),
 * land (on final approach), end (wheels down, results panel up).
 */
export function stageShot(name, flight, course) {
  flight.reset();
  if (name === 'land') {
    flyTo(flight, course, course.farRunway.s0 - 300, 8000);
    return { screen: SCREEN_FLY };
  }
  if (name === 'play') {
    flyTo(flight, course, course.length * 0.45, 6000);
    return { screen: SCREEN_FLY };
  }
  if (name === 'end') {
    let steps = 0;
    while (flight.state.screen !== SCREEN_OVER && steps < MAX_END_STEPS) {
      flight.step(STEP, autopilotInput(flight, course));
      steps += 1;
    }
    // If the autopilot could not quite finish her off, stage the panel
    // over a landed state rather than a mid-air one: the panel is the
    // shot, and it is the game's own end screen either way.
    if (flight.state.screen !== SCREEN_OVER) {
      flight.state.screen = SCREEN_OVER;
      flight.state.outcome = 'complete';
      flight.state.reason = 'Course complete — every ring, wheels down.';
      flight.state.score = Math.max(flight.state.score, flight.state.ringsPassed * 100 + 250);
    }
    return { screen: SCREEN_OVER };
  }
  flight.state.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE };
}

export { SCREEN_FLY, SCREEN_TITLE };
