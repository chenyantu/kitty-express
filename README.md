# Kitty Express: No Overtime!

Open index.html in a modern browser, keeping the assets folder beside it. The standalone Kitty-Express.html includes all art and code. Both editions work offline.

## Clock in

Choose a shift with the green button. Click Clock In and wait for the front parcel to enter the gold zone. Tap a bin, press an arrow key or use WASD. A Perfect hit on the center line doubles the parcel score. Miss a parcel or send it to the wrong bin and you lose a heart and your combo.

| Destination | Keys | Symbol |
| --- | --- | --- |
| Regular | Left or A | Box |
| Chilled | Right or D | Snowflake |
| Fragile | Down or S | Glass |
| Special | Up or W | Warning sign or cat |

- A Perfect hit sorts a three-box bundle in one move. Heart stickers restore one heart or give 50 bonus points at full health.
- Press Space or tap Paw Storm at full charge to clear the belt for base points. Outside Sprint, the belt also slows for five seconds.
- Press P or Esc to pause or resume. Sound preferences and high scores are stored locally when available. Each shift has its own record.
- Tap Ginger for a purr or poke the supervisor for a reaction. The characters follow the game clock and respect reduced motion settings.

## Shifts

Story lasts 90 seconds. Five different events start at 11, 24, 38, 53 and 72 seconds. At 82 seconds the last delivery rolls out and Paw Storm closes. At 85 seconds, follow the four arrows in order to open the final parcel.

Sprint has 30 boxes in a fixed order over 30 seconds. Boss Check begins at 7 seconds and Gold Rush at 19. Endless runs until you lose your last heart. An event starts at 11 seconds and every 13 seconds after that. Speed increases after the first minute and caps at 1.65 times normal speed.

## Boss Mail

Mr. Whiskers sends a message in Story at about 8, 34 and 64 seconds. Each shift opens with a shipping mishap, followed by two different requests. Messages wait for a gap between parcels and timed events. Endless gets the first one at about 8 seconds, then one every 39 seconds. Sprint has no interruptions.

The belt and clock freeze while you read. Tap a reply or press 1 or 2. Close with Esc or the × to skip without a penalty. A marked parcel still needs to be sorted by hand in the gold zone. Watch its arrow and sort the other parcels in front first. Paw Storm is unavailable while a marked parcel is on the belt or a three-box job is active.

- I shipped myself. Rescue the boss for 120 bonus points, or send him to Hawaii to earn a shield. A shield blocks a sorting mistake without breaking your combo.
- My lunch is in transit. Chill the sandwich for a heart (80 points at full health), or deliver it to the accountant for 110 bonus points.
- The red dot is back. Cover the shift while the boss chases the dot to earn 40 points for each correct sort in the next three boxes. Or slow the belt for five seconds.
- One tiny favor. Score two Perfect hits in three attempts for 180 points or take a guaranteed 60 points now.

## Events

- Catnap. The supervisor dozes off and the belt runs at half speed for five seconds.
- Boss Check. Sort five parcels in a row by hand within nine seconds to earn 100 bonus points.
- Kibble Rush. Send five marked kibble boxes to the left. Clear any parcels already in front of them first.
- Snack Break. Make three correct manual sorts in eight seconds to earn one heart or 60 points at full health.
- Gold Rush. Each Perfect hit earns 30 extra points for seven seconds.
- Power Paws. Earn double charge for seven seconds, or 15 extra points per correct manual sort at full charge.

## Development

The game runs without dependencies. shift.js contains the simulation, art.js draws parcels, crew.js animates the two SVG characters, and app.js connects input, sound and rendering. The cover and depot illustrations were created with generative AI. Run node checks.cjs to check the rules and node pack.js to rebuild the standalone file.
