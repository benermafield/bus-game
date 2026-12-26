// Every number that affects how the game plays lives here. Times are in seconds,
// distances in map units (a map is about 400 units wide).
export const CONFIG = {
  shiftLength: 180,

  waitPatience: 30, // how long someone waits at a stop
  ridePatience: 40, // how long someone will sit on the bus

  pointsDelivered: 10,
  pointsMissedStop: -5, // gave up waiting at the stop
  pointsMissedRide: -5, // gave up on the bus

  startingPeople: 3,
  spawnEveryStart: 4, // gap between new people at the start of the shift...
  spawnEveryEnd: 1.5, // ...shrinking to this by the end
  maxWaitingPerStop: 4,

  busMaxSpeed: 165,
  busAcceleration: 480,
  busBraking: 1000,
  stopRadius: 36, // how close to a stop the bus must be to load and unload
  transferEvery: 0.22, // gap between each person getting on or off

  tiltDeadZone: 3, // degrees of tilt that are ignored
  tiltFull: 17, // degrees of tilt for full speed
};
