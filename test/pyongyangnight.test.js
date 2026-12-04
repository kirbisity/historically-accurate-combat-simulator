import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PY_CITY } from '../src/places/pyongyang-city.js';
import { PY_NIGHT, PY_NIGHT_FIRES, PYONGYANG_WEATHER } from '../src/places/pyongyang.js';
import { STORY_PLACES, storyPlaceWeather } from '../src/places/storyplaces.js';

test('the night of Pyongyang: a weather of the place by name, its lamps out and its ruins smouldering, never drawn by the day\'s roll', () => {
  const night = STORY_PLACES.pyongyang.weathers.night;
  assert.equal(night, PYONGYANG_WEATHER.night);
  assert.equal(night.lit, 0);
  assert.equal(night.smoulder, 1);
  assert.equal(night.snow, PYONGYANG_WEATHER.snow.snow, 'the same snow lies');
  for (const roll of [0, 0.5, 0.999]) assert.equal(storyPlaceWeather('pyongyang', roll).name, 'snow');
  // A weak low moon in the west, a short sight, and the camera well under the day's.
  assert.ok(PY_NIGHT.sun > 0 && PY_NIGHT.sun < 0.6);
  assert.ok(PY_NIGHT.moon.elevation > 5 && PY_NIGHT.moon.elevation < 30 && PY_NIGHT.moon.bearing > 45 && PY_NIGHT.moon.bearing < 90, 'low in the west-south-west');
  assert.ok(PY_NIGHT.visibility <= 20 && PY_NIGHT.grade.ev < -2);
});

test('the night\'s fires: few, apart from one another, on the town\'s ground', () => {
  const { ruins, palls } = PY_NIGHT_FIRES;
  assert.ok(ruins.length <= 12, 'few: each is a handful of sheets, none a lamp');
  for (const [index, ruin] of ruins.entries()) {
    assert.ok(ruin.at[0] > PY_CITY.avenue.x[0] && ruin.at[0] < PY_CITY.avenue.x[1] + 10, `ruin ${index} is in the town`);
    for (const other of ruins.slice(index + 1)) assert.ok(Math.hypot(ruin.at[0] - other.at[0], ruin.at[1] - other.at[1]) > 15, `ruin ${index} stands apart`);
  }
  assert.ok(palls.length > 0);
});
