# Round 1: the robot learner

> Not a person. `scripts/playtest-learner.mjs` tapped through all 114 steps with a new profile, once as a sideways tablet (1024 x 640, seed 11) and once as a phone (390 x 844, seed 23). It got answers wrong, tapped twice, paused and turned the screen.
> A third run held the tablet upright (640 x 1024, seed 31). All 114 steps finished and everything fitted.
> One question was also played in AR in the emulator.

On a sideways tablet the new-word screen does not fit: the word and the Next button are up to 299 px below the screen.
On a sideways tablet the writing sheet is cut off and its button is up to 204 px below the screen.
On a sideways tablet the lower answers in Sound Hunt, Character Smash and the market are partly below the screen.
On a phone the Next button for a new word is 33 to 173 px below the screen, so every word needs a scroll.
After opening one step by itself, the main button is Play Again and nothing leads to the next step.
In the market on a phone, the things in the basket are 33 to 41 px, which is small for taking one out again.
In AR the controllers are missing when the site that hosts their models cannot be reached. Only the pointer lines show.
All 114 steps could be finished at both sizes, with no errors, dead ends, broken pictures or English inside an activity.
